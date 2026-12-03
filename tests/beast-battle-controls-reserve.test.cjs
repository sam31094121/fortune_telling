'use strict';
const assert = require('assert');
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../components/battlefield/useBattleControlsReserve.ts'), 'utf8');
assert(src.includes('Math.max(prev, h)'), 'reserve never shrinks while viewport unchanged');
assert(src.includes('--battle-controls-reserve'), 'sets CSS variable');
assert(src.includes('本回合指令'), 'measures the three-command bar');
const css = fs.readFileSync(path.join(__dirname, '../components/battlefield/BattleScreen.module.css'), 'utf8');
const rule = ".split[data-dock='true']:not([data-finished='true']) > [data-battle-controls] { min-height: var(--battle-controls-reserve, 0px); }";
const at = css.indexOf(rule);
assert(at > 0, 'reserve css present');
const before = css.slice(0, at);
assert.strictEqual((before.match(/\{/g) || []).length - (before.match(/\}/g) || []).length, 0, 'rule is top-level');
const page = fs.readFileSync(path.join(__dirname, '../app/beast-game/battlefield/page.tsx'), 'utf8');
assert(page.includes("useBattleControlsReserve(match?.status === 'PLAYING' || match?.status === 'FINISHED')"), 'battlefield page keeps reserve through settlement');

function nextControlsReserve(prev, measured, hasCommandBar, vw, vh, prevVw, prevVh) {
  if (prev != null && (prevVw !== vw || prevVh !== vh)) prev = null;
  if (!hasCommandBar || !(measured > 0) || !Number.isFinite(measured)) return prev;
  const h = Math.round(measured * 100) / 100;
  return prev == null ? h : Math.max(prev, h);
}
assert.strictEqual(nextControlsReserve(null, 141.5, true, 390, 844), 141.5);
assert.strictEqual(nextControlsReserve(141.5, 70.5, false, 390, 844, 390, 844), 141.5);
assert.strictEqual(nextControlsReserve(141.5, 63, false, 390, 844, 390, 844), 141.5);
assert.strictEqual(nextControlsReserve(141.5, 160, true, 390, 844, 390, 844), 160);
assert.strictEqual(nextControlsReserve(141.5, 200, true, 768, 1024, 390, 844), 200);
assert.strictEqual(nextControlsReserve(141.5, 0, true, 390, 844, 390, 844), 141.5);
console.log('beast-battle-controls-reserve PASS');
