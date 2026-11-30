/** 2026-11-30 業主定案：掉珠嚴格倍增（無 256 封頂）＋樣本權重＋各格精確計數＋落空定義＋拖曳預覽＋搖晃彈簧（純畫面）。 */
const assert = require('node:assert/strict');
require('./guest-orb-fixture.cjs');
const M = require('../lib/beast-game/match3/index.ts');
const D = require('../lib/beast-game/match3/orb-drop.ts');
const T = require('../lib/beast-game/match3/treasures.ts');
const { resolveOrbTurn } = require('../lib/beast-game/match3/resolve-turn.ts');
const { previewShieldDrops } = require('../lib/beast-game/match3/shield-chain-preview.ts');
const { plausibleTreasureBook } = require('../lib/beast-game/cultivation-legacy.ts');
const S = require('../lib/beast-game/match3/shake-sway.ts');
const pool = require('../lib/beast-game/registry.ts').playableCards();
const els = ['SPACE', 'AIR', 'WATER', 'FIRE', 'EARTH'];
const team = els.map(e => { const c = pool.find(c => c.element === e && c.form === 'ADULT'); return { id: c.id, name: c.name, thumbnail: '', element: e, hp: 25, maxHp: 100, attack: 1, energy: 0, cd: 1 }; });
const snake = n => Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, i) => ({ r, c: r % 2 ? 6 - i : i }))).flat().slice(0, n);
function fixture(n, extra = {}) {
  const board = M.generateBoard(M.seededRng(15), 7, 7, true), magic = M.emptyMagic(board), path = snake(n);
  path.forEach(p => { board[p.r][p.c] = 'SPACE'; magic[p.r][p.c] = 7; });
  return { board, magic, path, team, foes: team.map(u => ({ ...u, hp: 10000, maxHp: 10000, attack: 0, attackEnergy: 0 })), mode: 'hard45', wins: 0, target: 0, seed: 1004, move: 0, chosen: {}, rule: 'all-attack', attackBoost: 1, actionId: 'tally-' + n, treasures: T.emptyTreasureBook(), ...extra };
}
// A. 嚴格倍增 + 樣本
const R17 = resolveOrbTurn(fixture(17)), R18 = resolveOrbTurn(fixture(18, { actionId: 'tally-17' }));
assert.equal(R17.treasure.tally.total, 256); assert.equal(R18.treasure.tally.total, 512);
assert.equal(R18.treasure.drops.length, 256, '18 盾仍只模擬 256 顆樣本珠');
assert(R17.treasure.drops.every(d => d.weight === undefined), '≤256 時不帶權重（與舊回應相同）');
assert(R18.treasure.drops.every(d => d.weight === 2), '18 盾每顆樣本珠代表 2 顆');
assert.deepEqual(R18.treasure.tally.perSlot.map(r => r.count), R17.treasure.tally.perSlot.map(r => r.count * 2), '同一種子：18 盾各格恰為 17 盾的兩倍（決定性）');
for (const n of [9, 12, 16, 17, 18, 20, 25, 30, 40, 49]) {
  const r = resolveOrbTurn(fixture(n)), t = r.treasure.tally, total = 2 ** (n - 9);
  assert.equal(t.total, total); assert.equal(t.sampled, Math.min(256, total));
  assert.equal(t.perSlot.reduce((s, x) => s + x.count, t.missed), total, n + '：各格＋落空＝總數');
  const credited = r.treasure.catalog.reduce((s, c) => s + c.count, 0);
  assert.equal(credited, t.perSlot.reduce((s, x) => s + x.count, 0), n + '：入庫＝各格精確顆數（落空不入庫）');
  for (const row of t.perSlot) {
    assert.equal(row.count, r.treasure.drops.filter(d => d.slot === row.slot && d.ownerId === row.ownerId).reduce((s, d) => s + (d.weight ?? 1), 0));
    const u = r.beforeCounter.team.find(u => u.id === row.ownerId);
    assert.equal(u.orbDropCharges ?? 0, row.count, n + '：能量蓄珠＝接到顆數');
  }
  // C. 落空定義：ownerId=null ⇔ 落點不在任何存活卡口 [left+半徑, right−半徑]，或物理逾時
  for (const d of r.treasure.drops) {
    const last = d.points.at(-1), mouth = r.treasure.catches.find(c => last.y >= 650 && last.x >= c.left + D.DROP_FIELD.radius && last.x <= c.right - D.DROP_FIELD.radius);
    assert.equal(d.ownerId, mouth?.ownerId ?? null, '落空判定與卡口一致');
    assert.equal(d.reward === undefined, d.ownerId === null, '落空沒有入庫紀錄');
  }
  assert(r.treasure.book.receipts.length <= 257, '每次連線收據 ≤ 257 筆');
  assert(plausibleTreasureBook(r.treasure.book), n + '：加權收據通過寶器合理性檢查');
  const tampered = { ...r.treasure.book, counts: { ...r.treasure.book.counts, SPACE: r.treasure.book.counts.SPACE + 2 } };
  // grant:<actionId> 收據本身算 1（舊設計的 1 件寬容），所以多 2 件一定超過收據總權重。
  assert.equal(plausibleTreasureBook(tampered), null, n + '：超出收據總權重就被擋');
  const again = T.grantTreasure({ ...fixture(n), treasures: r.treasure.book }, r.res);
  assert.equal(again.drops.length, 0, n + '：重送不重發');
}
// 單卡存活／死亡格：死亡格的珠全算落空
const dead = resolveOrbTurn(fixture(20, { team: team.map((u, i) => ({ ...u, hp: i === 2 ? 25 : 0 })) }));
assert.deepEqual(dead.treasure.tally.perSlot.map(r => r.slot), [2]);
assert.equal(dead.treasure.tally.perSlot[0].count + dead.treasure.tally.missed, 2048);
// 溢位：已有接近上限的件數，再接 2^40 顆（#H 最長 49） → 停在 MAX_SAFE_INTEGER，不丟例外、不出現 NaN
const near = T.emptyTreasureBook(); for (const e of els) near.counts[e] = Number.MAX_SAFE_INTEGER - 5;
const big = resolveOrbTurn(fixture(49, { treasures: near }));
assert.equal(big.treasure.saturated, true);
for (const c of big.treasure.catalog) assert(Number.isSafeInteger(c.count) && c.count <= Number.MAX_SAFE_INTEGER);
assert(big.treasure.catalog.some(c => c.count === Number.MAX_SAFE_INTEGER));
const charged = resolveOrbTurn(fixture(49, { team: team.map(u => ({ ...u, orbDropCharges: Number.MAX_SAFE_INTEGER - 1 })), actionId: 'charges' }));
for (const u of charged.beforeCounter.team) assert(Number.isSafeInteger(u.orbDropCharges) && u.orbDropCharges <= Number.MAX_SAFE_INTEGER);
assert.throws(() => D.planOrbDrops({ total: NaN, element: 'FIRE', seed: 1, launchX: 500, catches: [] }));
assert.throws(() => D.planOrbDrops({ total: Infinity, element: 'FIRE', seed: 1, launchX: 500, catches: [] }));
assert.throws(() => D.tallyOrbDrops(512, R17.treasure.drops.slice(0, 10), R17.treasure.catches), '樣本數不符要擋');
console.log('PASS A/C：嚴格倍增 9–49、樣本 256＋整數權重、各格＋落空＝總數、入庫＝伺服器各格、落空定義、加權收據、飽和不溢位');
// B. 拖曳預覽與伺服器同源
for (const n of [9, 13, 17, 30, 49]) { const f = fixture(n); assert.deepEqual(previewShieldDrops(f.board, f.magic, f.path, 'hard45'), { shields: n, drops: resolveOrbTurn(f).treasure.tally.total }); }
{ const f = fixture(12);
  assert.equal(previewShieldDrops(f.board, f.magic, f.path.slice(0, 8), 'hard45'), null, '不足 9 顆不顯示');
  assert.equal(previewShieldDrops(f.board, f.magic, f.path, 'hard45b'), null, '只限寶石捷連線');
  const mixed = f.board.map(r => [...r]); mixed[0][3] = 'FIRE'; assert.equal(previewShieldDrops(mixed, f.magic, f.path, 'hard45'), null, '混色不顯示');
  const plain = f.magic.map(r => [...r]); plain[0][2] = 0; assert.equal(previewShieldDrops(f.board, plain, f.path, 'hard45'), null, '有普通珠不顯示');
  assert.equal(previewShieldDrops(f.board, f.magic, [...f.path.slice(0, 9), { r: 5, c: 5 }], 'hard45'), null, '跳格不顯示'); }
console.log('PASS B：拖曳預覽顆數＝伺服器總數；不足 9、混色、非盾牌、跳格、非 hard45 都不顯示');
// F. 搖晃彈簧：有界、會回到 0、忽略 NaN
let s = S.SWAY_IDLE, maxX = 0, maxY = 0;
for (let i = 0; i < 40; i++) { s = S.swayImpulse(s, i % 2 ? 60 : -60, i % 3 ? 45 : -45); for (let k = 0; k < 3; k++) { s = S.swayStep(s, 1 / 60); maxX = Math.max(maxX, Math.abs(s.x)); maxY = Math.max(maxY, Math.abs(s.y)); } }
assert(maxX <= S.SWAY_MAX_X && maxY <= S.SWAY_MAX_Y, '位移永遠在範圍內');
let t = 0; while (!S.swayResting(s) && t < 2) { s = S.swayStep(s, 1 / 60); t += 1 / 60; }
assert(t < 0.8, '停止搖晃後 0.8 秒內回到靜止（實測 ' + t.toFixed(2) + 's）');
assert.deepEqual(S.swayImpulse(S.SWAY_IDLE, NaN, Infinity), { x: 0, y: 0, vx: 0, vy: 0 });
assert.deepEqual(S.swayStep({ x: NaN, y: 1, vx: Infinity, vy: 0 }, 1 / 60).x, 0);
console.log('PASS F：搖晃位移 ≤', S.SWAY_MAX_X, '/', S.SWAY_MAX_Y, 'px，回到靜止', t.toFixed(2), 's，NaN/Infinity 忽略');
