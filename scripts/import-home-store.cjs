'use strict';
// Feed the verified, decrypted snapshot in memory only. Never replace a live database.
const { createHash } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

module.exports = function restore(text, expected, directory) {
  assert.equal(createHash('sha256').update(text).digest('hex'), expected);
  const relative = path.relative(fs.realpathSync(process.cwd()), fs.realpathSync(directory));
  assert(relative.startsWith('..'+path.sep) || path.isAbsolute(relative));
  const [c,...rows] = text.split('\n').map(line=>JSON.parse(line));
  assert(c.id==='home' && c.epoch==='home-20261108-v2' && c.revision>0);
  const file = path.join(directory,'home.sqlite');
  fs.closeSync(fs.openSync(file,'wx',0o600));
  const db = new DatabaseSync(file);
  try {
    db.exec(`PRAGMA synchronous=FULL; BEGIN IMMEDIATE;
      CREATE TABLE totals(id TEXT PRIMARY KEY CHECK(id='home'),epoch TEXT NOT NULL,agree_count INTEGER NOT NULL,disagree_count INTEGER NOT NULL,view_count INTEGER NOT NULL,revision INTEGER NOT NULL CHECK(revision=agree_count+disagree_count+view_count),updated_at TEXT NOT NULL) STRICT;
      CREATE TABLE events(epoch TEXT NOT NULL,event_id TEXT PRIMARY KEY,kind TEXT NOT NULL CHECK(kind IN ('view','agree','disagree')),created_at TEXT NOT NULL) STRICT;
      CREATE TABLE messages(id TEXT PRIMARY KEY,body TEXT NOT NULL,author_key TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('visible','removed')),created_at TEXT NOT NULL,removed_at TEXT) STRICT;
      CREATE INDEX author_time ON messages(author_key,created_at);
      CREATE INDEX public_time ON messages(status,created_at DESC);
      CREATE INDEX all_time ON messages(created_at DESC);`);
    db.prepare('INSERT INTO totals VALUES (?,?,?,?,?,?,?)').run(c.id,c.epoch,c.agree_count,c.disagree_count,c.view_count,c.revision,c.updated_at);
    const event=db.prepare('INSERT INTO events VALUES (?,?,?,?)');
    const message=db.prepare('INSERT INTO messages VALUES (?,?,?,?,?,?)');
    for (const r of rows) {
      if (r.event_id) {
        assert(r.epoch===c.epoch);
        event.run(r.epoch,r.event_id,r.kind,r.created_at);
      } else message.run(r.id,r.body,r.author_key,r.status,r.created_at,r.removed_at);
    }
    for (const k of ['agree','disagree','view']) assert.equal(db.prepare('SELECT count(*) n FROM events WHERE kind=?').get(k).n,c[k+'_count']);
    const restored = [db.prepare('SELECT * FROM totals').get(),...db.prepare('SELECT * FROM events ORDER BY event_id').all(),...db.prepare('SELECT * FROM messages ORDER BY id').all()];
    assert(restored.length===rows.length+1);
    const originals=[c,...rows];
    assert(restored.every((r,i)=>Object.keys(r).length===Object.keys(originals[i]).length && Object.keys(r).every(k=>r[k]===originals[i][k])));
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    db.exec('COMMIT');
  } finally { db.close(); }
};
