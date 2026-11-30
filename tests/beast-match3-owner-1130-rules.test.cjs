/** 2026-11-30 業主追加 H／I／J／K／P：純規則守門（伺服器權威）。 */
process.env.BEAST_BATTLE_SECRET ||= 'owner-1130-test-only';
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./guest-orb-fixture.cjs');
const cfg = require('../lib/beast-game/match3/config.ts');
const D = require('../lib/beast-game/match3/orb-drop.ts');
const L = require('../lib/beast-game/match3/line-clear.ts');
const R = require('../lib/beast-game/match3/revive.ts');
const W = require('../lib/beast-game/match3/weapon-signature.ts');
const P = require('../lib/beast-game/match3/progression.ts');
const B = require('../lib/beast-game/match3/boss-revive.ts');
const pool = require('../lib/beast-game/registry.ts').playableCards();
const all = require('../lib/beast-game/registry.ts');

// H：困難兩種盤面 7×7＝49，伺服器路徑上限 49；舊 7×8 進行中戰局仍可接續但最長 49
assert.equal(cfg.MATCH3_MODES.hard45.rows, 7); assert.equal(cfg.MATCH3_MODES.hard45.cols, 7);
assert.equal(cfg.MATCH3_MODES.hard45b.rows, 7); assert.equal(D.MAX_SHIELD_PATH, 49);
assert.equal(D.shieldOrbCount(49), 2 ** 40); assert.throws(() => D.shieldOrbCount(50));
const route = fs.readFileSync('app/api/beast-game/orb-turn/route.ts', 'utf8');
assert(route.includes('p.path.length > Math.min(MAX_SHIELD_PATH, maxPathLengthForRows(rows))'), '路徑上限＝min(49, 列×7)');
// 列數判定改沿用 main 5ca0da37 的 boardRowsForTurn（舊 8 列中途局可打完、新局 7 列），細節由 beast-match3-board-rows 測試。
assert(route.includes('const rows = boardRowsForTurn(p.mode, p.board, p.magic);'), '舊 8 列戰局接受、其餘 7 列');
const board = fs.readFileSync('components/battlefield/Match3Board.tsx', 'utf8');
// main 305860b8：直向敵方改兩排後，珠徑改依實際列數計算（仍受寬度上限約束），不再以 8 列為基準。
assert(board.includes('const layoutRows = liveRows;'), '珠徑依實際列數計算（main 305860b8）');
console.log('PASS H：7×7＝49、路徑 49、舊盤相容、珠徑依實際列數');

// I：一線清
const g = (fill) => Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => fill(r, c)));
const mixed = g((r, c) => ['FIRE', 'WATER', 'AIR', 'EARTH', 'SPACE'][(r + c) % 5]);
const rowB = mixed.map((row, r) => r === 3 ? row.map(() => 'FIRE') : row.slice());
const rowPath = Array.from({ length: 7 }, (_, c) => ({ r: 3, c }));
assert.deepEqual(L.detectLineClear(rowB, rowPath, false), { axis: 'row', index: 3, length: 7 });
assert.deepEqual(L.detectLineClear(rowB, rowPath.slice().reverse(), false), { axis: 'row', index: 3, length: 7 });
assert.equal(L.detectLineClear(rowB, rowPath.slice(0, 6), false), null, '不滿 7 顆不算');
assert.equal(L.detectLineClear(rowB, rowPath, true), null, '盾牌連線不算');
assert.equal(L.detectLineClear(mixed, rowPath, false), null, '混色不算');
const colB = mixed.map(row => row.slice()); for (let r = 0; r < 7; r++) colB[r][5] = 'WATER';
assert.deepEqual(L.detectLineClear(colB, Array.from({ length: 7 }, (_, r) => ({ r, c: 5 })), false), { axis: 'col', index: 5, length: 7 });
const zig = [0, 1, 2, 3, 4, 5, 6].map(c => ({ r: 3, c })); [zig[2], zig[3]] = [zig[3], zig[2]];
assert.equal(L.detectLineClear(rowB, zig, false), null, '跳格不算');
const diag = g(() => 'FIRE');
assert.equal(L.detectLineClear(diag, Array.from({ length: 7 }, (_, i) => ({ r: i, c: i })), false), null, '斜線不算');
console.log('PASS I：整排／整欄 7 顆同色直線才算；不滿、混色、盾牌、跳格、斜線不算');

// J：瀕死 1%、至少 1；次數上限 2 不變
assert.equal(R.REVIVE_CRITICAL_PERCENT, 1); assert.equal(R.criticalHp(1000), 10); assert.equal(R.criticalHp(50), 1); assert.equal(R.criticalHp(0), 1); assert.equal(R.criticalHp(1001), 11);
assert.equal(R.REVIVE_CAP, 2);
{
  const ev = { members: [{ id: 'a', hpBefore: 10 }] };
  const resp = { counter: { team: [{ id: 'a', hp: 0 }, { id: 'b', hp: 5 }], hits: [{ targetId: 'a', hpBefore: 40, hpAfter: 0, actualDamage: 40 }] } };
  const out = R.nearDeathResponse(resp, ev);
  assert.equal(out.counter.team[0].hp, 10); assert.equal(out.counter.team[1].hp, 5);
  assert.equal(out.counter.hits[0].hpAfter, 10); assert.equal(out.counter.hits[0].actualDamage, 30);
  assert.equal(resp.counter.team[0].hp, 0, '輸入不被改動');
}
console.log('PASS J：瀕死生命＝上限 1%（至少 1）、回應改寫不改輸入、上限 2');

// K：五元素破壞邏輯
const foe = (id, hp, shield = 0) => ({ id, name: id, thumbnail: '', element: 'FIRE', hp, maxHp: 1000, attack: 0, cd: 1, ...(shield ? { skillRuntime: { shield } } : {}) });
const five = () => [foe('f0', 1000), foe('f1', 1000), foe('f2', 1000), foe('f3', 1000), foe('f4', 1000)];
let r = W.applyWeaponSignature(five(), 2, 'SPACE', 100); assert.deepEqual(r.signature.hits.map(h => [h.index, h.damage]), [[3, 30]]);
r = W.applyWeaponSignature(five(), 4, 'SPACE', 100); assert.deepEqual(r.signature.hits.map(h => [h.index, h.damage]), [[3, 30]], '最右邊改穿左側');
r = W.applyWeaponSignature(five(), 2, 'AIR', 100); assert.deepEqual(r.signature.hits.map(h => [h.index, h.damage]), [[1, 20], [3, 20]]);
r = W.applyWeaponSignature(five(), 0, 'WATER', 100); assert.deepEqual(r.signature.hits.map(h => [h.index, h.damage]), [[1, 35], [2, 15]]);
r = W.applyWeaponSignature(five(), 2, 'FIRE', 100); assert.deepEqual(r.signature.hits.map(h => [h.index, h.damage]), [[2, 25]]);
const sh = five(); sh[2] = foe('f2', 1000, 300);
r = W.applyWeaponSignature(sh, 2, 'EARTH', 100); assert.equal(r.foes[2].skillRuntime.shield, 0); assert.equal(r.signature.hits[0].shieldShattered, 300); assert.equal(r.foes[2].hp, 980);
r = W.applyWeaponSignature(sh, 2, 'EARTH', 0); assert.equal(r.foes[2].skillRuntime.shield, 0, '主擊全被護盾吃掉也會碎盾'); assert.equal(r.foes[2].hp, 1000);
r = W.applyWeaponSignature(five(), 2, 'EARTH', 100); assert.equal(r.signature.hits.length, 0, '沒有護盾就不追擊');
r = W.applyWeaponSignature(five(), 2, 'FIRE', 0); assert.equal(r.signature.hits.length, 0, '基準 0 不追擊');
r = W.applyWeaponSignature(five(), 2, 'FIRE', NaN); assert.equal(r.signature.hits.length, 0, 'NaN 不追擊');
const dead = five(); dead[3] = foe('f3', 0);
r = W.applyWeaponSignature(dead, 2, 'SPACE', 100); assert.deepEqual(r.signature.hits.map(h => h.index), [1], '後一位已倒就穿前一位');
assert.deepEqual(Object.fromEntries(Object.entries(W.WEAPON_SIGNATURE).map(([k, v]) => [k, v.key + ':' + v.ratios.join('/')])), { SPACE: 'pierce:0.3', AIR: 'spread:0.2/0.2', WATER: 'chain:0.35/0.15', FIRE: 'burn:0.25', EARTH: 'shatter:0.2' });
console.log('PASS K：空穿透 30%／風擴散 20%×2／水連鎖 35%→15%／火灼燒 25%／地碎盾＋20%；基準 0／NaN 不追擊');

// P：最終關雙魔王＋邏輯復活
assert.equal(P.isFinalStage(27), true); assert.equal(P.isFinalStage(55), true); assert.equal(P.isFinalStage(26), false); assert.equal(P.isFinalStage(7), false); assert.equal(P.isFinalStage(0), false);
assert.equal(P.progressionStage(27).guardianCount, 2); assert.equal(P.progressionStage(26).guardianCount, 1); assert.equal(P.progressionStage(7).guardianCount, 1); assert.equal(P.progressionStage(3).guardianCount, 0);
const guards = all.allCards ? all.allCards().filter(c => c.form === 'GUARDIAN') : pool.filter(c => c.form === 'GUARDIAN');
assert(guards.length >= 2, 'need two guardian cards');
const gf = (c, hp) => ({ id: c.id, name: c.name, thumbnail: '', element: c.element, hp, maxHp: 1000, attack: 0, cd: 1 });
const adults = pool.filter(c => c.form === 'ADULT').slice(0, 3).map(c => gf(c, 0));
const mk = (wins, h0, h1, used = []) => ({ mode: 'hard45', wins, foes: [...adults, gf(guards[0], h0), gf(guards[1], h1)], bossRevive: { version: 1, used } });
const before = [...adults, gf(guards[0], 500), gf(guards[1], 500)];
let b = B.applyBossRevive(mk(27, 0, 400), before);
assert.equal(b.event.revived.length, 1); assert.equal(b.next.foes[3].hp, 300); assert.deepEqual(b.next.bossRevive.used, [guards[0].id]);
b = B.applyBossRevive(mk(27, 0, 400, [guards[0].id]), before); assert.equal(b.event, null, '每隻最多 1 次');
b = B.applyBossRevive(mk(27, 0, 0), before); assert.equal(b.event, null, '同一手雙雙倒下＝不復活');
b = B.applyBossRevive(mk(26, 0, 400), before); assert.equal(b.event, null, '非最終關不復活');
b = B.applyBossRevive({ ...mk(27, 0, 400), mode: 'hard45b' }, before); assert.equal(b.event, null, '只限 hard45');
b = B.applyBossRevive(mk(27, 0, 400), [...adults, gf(guards[0], 0), gf(guards[1], 500)]); assert.equal(b.event, null, '本手前就倒下的不算');
let s = mk(27, 0, 400); s = B.applyBossRevive(s, before).next; s = { ...s, foes: s.foes.map((f, i) => i === 4 ? { ...f, hp: 0 } : f) };
b = B.applyBossRevive(s, s.foes.map((f, i) => i === 4 ? { ...f, hp: 400 } : f)); assert.equal(b.event.revived[0].id, guards[1].id); assert.equal(b.next.bossRevive.used.length, 2, '總共最多 2 次');
assert.equal(B.BOSS_REVIVE.hpPercent, 30); assert.equal(B.BOSS_REVIVE.maxPerBoss, 1);
console.log('PASS P：第 28 關起每 28 關最終關雙魔王；一隻倒下另一隻仍在→30% 復活、每隻 1 次、同倒不復活、非最終關不變');
