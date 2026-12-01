#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, f);
const { boxFromRect, intersectArea, minGap, asuraBoardJoin, pairwiseOverlaps, artHitsForeignHp } = require('../lib/beast-game/match3/formation-geometry.ts');

const a = boxFromRect({ left: 0, top: 0, right: 10, bottom: 10, width: 10, height: 10 });
const b = boxFromRect({ left: 10, top: 0, right: 20, bottom: 10, width: 10, height: 10 });
assert.equal(intersectArea(a, b), 0);
assert.equal(minGap(a, b), 0);

const c = boxFromRect({ left: 8, top: 0, right: 18, bottom: 10, width: 10, height: 10 });
assert.equal(intersectArea(a, c), 20);
assert.ok(minGap(a, c) < 0);

const asura = boxFromRect({ left: 200, top: 20, right: 320, bottom: 200, width: 120, height: 180 });
const board = boxFromRect({ left: 0, top: 200.4, right: 360, bottom: 500, width: 360, height: 300 });
const v = asuraBoardJoin(asura, board, 'vertical', 1.5);
assert.equal(v.ok, true, `vertical join should pass, gap=${v.gap} area=${v.area}`);

const overlapBoard = boxFromRect({ left: 0, top: 195, right: 360, bottom: 500, width: 360, height: 305 });
assert.equal(asuraBoardJoin(asura, overlapBoard, 'vertical', 1.5).ok, false);

const far = boxFromRect({ left: 0, top: 220, right: 360, bottom: 500, width: 360, height: 280 });
assert.equal(asuraBoardJoin(asura, far, 'vertical', 1.5).ok, false);

const asuraL = boxFromRect({ left: 10, top: 20, right: 200, bottom: 200, width: 190, height: 180 });
const boardL = boxFromRect({ left: 200.8, top: 10, right: 800, bottom: 380, width: 599.2, height: 370 });
assert.equal(asuraBoardJoin(asuraL, boardL, 'horizontal', 1.5).ok, true);

const arts = [
  boxFromRect({ left: 0, top: 0, right: 40, bottom: 40 }),
  boxFromRect({ left: 50, top: 0, right: 90, bottom: 40 }),
];
assert.deepEqual(pairwiseOverlaps(arts), []);
arts[1] = boxFromRect({ left: 30, top: 0, right: 70, bottom: 40 });
assert.equal(pairwiseOverlaps(arts).length, 1);

const hps = [
  boxFromRect({ left: 0, top: 39, right: 40, bottom: 42 }), // own 1px join
  boxFromRect({ left: 50, top: 40, right: 90, bottom: 42 }),
];
arts[1] = boxFromRect({ left: 50, top: 0, right: 90, bottom: 40 });
assert.deepEqual(artHitsForeignHp(arts, hps), []);
hps[1] = boxFromRect({ left: 20, top: 20, right: 60, bottom: 24 });
assert.equal(artHitsForeignHp(arts, hps).length, 1);

console.log('formation-geometry unit ok');
