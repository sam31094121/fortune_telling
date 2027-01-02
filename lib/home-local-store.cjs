'use strict';
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');

function localEnabled() {
  const mode = process.env.HOME_TRUST_STORAGE;
  if (mode === undefined || mode === 'cloud') return false;
  if (mode !== 'local' || process.env.VERCEL) throw new Error('Invalid storage configuration');
  return true;
}

function databasePath() {
  const root = process.env.HOME_TRUST_DIRECTORY || path.join(process.env.LOCALAPPDATA, 'HomeTrustVault-20261229');
  if (!path.isAbsolute(root)) throw new Error('Absolute directory required');
  const file = fs.realpathSync(path.join(root, 'home.sqlite'));
  const rel = path.relative(fs.realpathSync(process.cwd()), file);
  if (!rel.startsWith('..' + path.sep) && !path.isAbsolute(rel)) throw new Error('Database inside application');
  return file;
}

function run(write, operation) {
  if (!localEnabled()) throw new Error('Local storage disabled');
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
  const db = new DatabaseSync(databasePath(), { readOnly: !write });
  try {
    db.exec('PRAGMA busy_timeout=750; PRAGMA trusted_schema=OFF;');
    if (write) db.exec('PRAGMA synchronous=FULL; BEGIN IMMEDIATE');
    if (!db.prepare('SELECT 1 FROM totals WHERE revision>0 AND epoch=?').get('home-20261108-v2')) throw new Error('Unverified database');
    const result = operation(db);
    if (write) db.exec('COMMIT');
    return result;
  } finally {
    // Closing a connection rolls back an unfinished transaction.
    db.close();
  }
}

function counters(kind, id) {
  return run(kind !== undefined, db => {
    let applied = false;
    if (kind !== undefined) {
      if (!['view','agree','disagree'].includes(kind)) throw new Error('Invalid event');
      const key = id.toLowerCase();
      const prior = db.prepare('SELECT kind FROM events WHERE event_id=?').get(key);
      if (prior && prior.kind !== kind) throw new Error('Conflicting event');
      if (!prior) {
        const now = new Date().toISOString();
        db.prepare('INSERT INTO events VALUES (?,?,?,?)').run('home-20261108-v2',key,kind,now);
        db.prepare('UPDATE totals SET '+kind+'_count='+kind+'_count+1, revision=revision+1, updated_at=?').run(now);
        applied = true;
      }
    }
    return { ...db.prepare('SELECT * FROM totals').get(), applied };
  });
}

function messages(admin) {
  return run(false, db => db.prepare(admin
    ? 'SELECT * FROM messages ORDER BY created_at DESC LIMIT 200'
    : "SELECT * FROM messages WHERE status='visible' ORDER BY created_at DESC LIMIT 50").all());
}

function add(body, author, limit, requestId) {
  return run(true, db => {
    const id = requestId || randomUUID();
    const prior = db.prepare('SELECT author_key,body FROM messages WHERE id=?').get(id);
    if (prior) {
      if (prior.author_key !== author || prior.body !== body) throw new Error('Conflicting message');
      return true;
    }
    const since = new Date(Date.now()-3600000).toISOString();
    const { n } = db.prepare('SELECT count(*) n FROM messages WHERE author_key=? AND created_at>=?').get(author,since);
    if (n >= limit) return false;
    db.prepare("INSERT INTO messages VALUES (?,?,?,'visible',?,NULL)").run(id,body,author,new Date().toISOString());
    return true;
  });
}

function moderate(id, status) {
  return run(true, db => db.prepare('UPDATE messages SET status=?,removed_at=? WHERE id=?')
    .run(status,status === 'removed' ? new Date().toISOString() : null,id).changes === 1);
}
module.exports = { localEnabled, counters, messages, add, moderate };
