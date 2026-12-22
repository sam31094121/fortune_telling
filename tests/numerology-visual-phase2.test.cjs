// 易經八卦頁第二階段視覺：銅錢翻轉、六爻由下而上、動爻對齊既有引擎、太極過場與減少動態。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
const load = require('./helpers/load-iching-shensha-ui.cjs');
const { calculateDaishi } = load('lib/iching-daishi.ts');

const card = fs.readFileSync('components/iching/DaishiCard.tsx', 'utf8');
const visual = fs.readFileSync('components/iching/DaishiCastVisual.tsx', 'utf8');
const visualCss = fs.readFileSync('components/iching/DaishiCastVisual.module.css', 'utf8');
const helperSrc = fs.readFileSync('components/iching/daishi-cast-visual.ts', 'utf8');
const coinCss = fs.readFileSync('components/iching/DaishiCoin.module.css', 'utf8');
const page = fs.readFileSync('app/numerology/page.tsx', 'utf8');

assert.match(page, /export \{ default \} from '@\/components\/iching\/DaishiCard'/);
assert.match(card, /DaishiCoinSpin/);
assert.match(card, /DaishiHexagramProgress/);
assert.match(card, /DaishiTaijiReveal/);
assert.match(card, /確認第\$\{ordinal\[step\]\}次/);
assert.match(card, /查看本卦與變卦/);
assert.match(card, /字面／背面|字面/);
assert.doesNotMatch(card, /calculateDaishi|\/api\/number-fortune|Math\.random/);
assert.match(card, /flipCoin\(index\); change\(/);
assert.doesNotMatch(card, /disabled=\{[^}]*coinFlip/);

assert.match(visualCss, /coinFlipY 420ms/);
assert.match(visualCss, /rotateY\(360deg\)/);
assert.match(visualCss, /prefers-reduced-motion:\s*reduce/);
assert.match(visualCss, /flex-direction:\s*column-reverse/);
assert.match(visualCss, /height:\s*78px/);
assert.match(visualCss, /overlayFade 800ms/);
assert.match(visualCss, /taijiConverge 800ms/);
assert.doesNotMatch(visualCss.replace(/\/\*[\s\S]*?\*\//g, ''), /backdrop-filter|filter:\s*blur|animation:[^;]*infinite/);
assert.match(coinCss, /perspective\(600px\)/);
assert.match(visual, /data-cast-progress="hexagram"/);
assert.match(visual, /data-moving-mark/);
assert.match(visual, /data-cast-taiji-overlay/);
assert.match(visual, /prefers-reduced-motion:\s*reduce/);
assert.match(visual, /revealShow/);
assert.match(helperSrc, /字＝2、背＝3|字＝2/);

const compiled = ts.transpileModule(helperSrc, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const helperModule = { exports: {} };
vm.runInNewContext(compiled, { module: helperModule, exports: helperModule.exports });
const { lineFromCoinFaces, COIN_FLIP_MS, TAIJI_REVEAL_MS } = helperModule.exports;
assert.equal(COIN_FLIP_MS >= 380 && COIN_FLIP_MS <= 480, true);
assert.equal(TAIJI_REVEAL_MS, 800);

const faces = ['字', '背'];
const combos = [];
for (const a of faces) for (const b of faces) for (const c of faces) combos.push([a, b, c]);

for (const combo of combos) {
  const visualLine = lineFromCoinFaces(combo);
  const engine = calculateDaishi(Array(6).fill(combo), '動爻對照');
  assert.equal(visualLine.yang, engine.lines[0].yang, combo.join(''));
  assert.equal(visualLine.moving, engine.lines[0].moving, combo.join(''));
  assert.equal(visualLine.total, engine.lines[0].total, combo.join(''));
}

assert.equal(lineFromCoinFaces(['背', '背', '背']).moving, true);
assert.equal(lineFromCoinFaces(['背', '背', '背']).yang, 1);
assert.equal(lineFromCoinFaces(['字', '字', '字']).moving, true);
assert.equal(lineFromCoinFaces(['字', '字', '字']).yang, 0);
assert.equal(lineFromCoinFaces(['字', '背', '字']).moving, false);
assert.equal(lineFromCoinFaces(['', '字', '背']), null);

const movingExample = calculateDaishi(['333', '223', '223', '223', '223', '222'], '夬');
assert.deepEqual(movingExample.lines.map((line) => line.moving), [true, false, false, false, false, true]);
assert.equal(lineFromCoinFaces(['背', '背', '背']).moving, movingExample.lines[0].moving);
assert.equal(lineFromCoinFaces(['字', '字', '字']).moving, movingExample.lines[5].moving);

assert.match(card, /setConfirmed\(previous => previous.map\(\(old,index\) => index === step \? true : old\)\)/);
assert.match(card, /values\[step\]\.some\(face => !face\) \|\| confirmed\[step\]/);
assert.match(visual, /confirmed\[index\] \? lineFromCoinFaces\(values\[index\]\) : null/);

console.log('PASS: 第二階段銅錢翻轉、六爻由下而上、動爻對齊既有引擎、過場與減少動態，且未改確認流程');
