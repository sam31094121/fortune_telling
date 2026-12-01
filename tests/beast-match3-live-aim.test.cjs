#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, f);
const { rectCenterInHost, quadPoint, arcControl, createTapQueue } = require('../lib/beast-game/match3/live-aim.ts');

const host = { left: 10, top: 20, width: 300, height: 400, right: 310, bottom: 420 };
const el = { left: 110, top: 120, width: 40, height: 60, right: 150, bottom: 180 };
const c = rectCenterInHost(host, el);
assert.equal(c.x, 120);
assert.equal(c.y, 130);
assert.equal(c.width, 40);
assert.equal(c.height, 60);

const p0 = quadPoint(0, 0, 50, 50, 100, 0, 0);
const p1 = quadPoint(0, 0, 50, 50, 100, 0, 1);
assert.equal(p0.x, 0); assert.equal(p0.y, 0);
assert.equal(p1.x, 100); assert.equal(p1.y, 0);
const mid = quadPoint(0, 0, 50, 50, 100, 0, 0.5);
assert.ok(Math.abs(mid.x - 50) < 1e-9);
assert.ok(mid.y > 0);
assert.ok(arcControl(0, 100, 100, 0).cx);

(async () => {
  const seen = [];
  let proceed;
  const gate = new Promise((r) => { proceed = r; });
  const q = createTapQueue(async (id) => {
    if (seen.length === 0) await gate;
    seen.push(id);
  });
  q.enqueue('a');
  q.enqueue('b');
  q.enqueue('a');
  q.enqueue('c');
  assert.deepEqual(q.pending(), ['b', 'c']);
  proceed();
  await new Promise((r) => setTimeout(r, 40));
  assert.deepEqual(seen, ['a', 'b', 'c']);
  q.enqueue('d');
  q.enqueue('d');
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(seen, ['a', 'b', 'c', 'd']);
  console.log('beast-match3-live-aim.test.cjs ok');
})().catch((e) => { console.error(e); process.exit(1); });
