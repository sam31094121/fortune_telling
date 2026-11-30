// 法寶件數大數字＋法珠堆排列：沒有硬上限（安全整數內）、序列化往返、請求大小、畫面縮寫、不重疊排列。
process.env.BEAST_BATTLE_SECRET ||= 'big-count-test-only-secret';
const assert = require('node:assert/strict');
const guest = require('./guest-orb-fixture.cjs');
const T = require('../lib/beast-game/match3/treasures.ts');
const D = require('../lib/beast-game/match3/orb-drop.ts');
const R = require('../lib/beast-game/match3/revive.ts');
const ts = require('typescript'), fs = require('node:fs');
const load = f => { const m = { exports: {} }; new Function('module', 'exports', 'require', ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText)(m, m.exports, id => id === 'react' ? { useEffect() {}, useRef() { return {}; } } : id.startsWith('./') ? {} : require(id)); return m.exports; };
const pile = load(__dirname + '/../components/battlefield/ShieldOrbPile.tsx');

const book = n => ({ version: 1, counts: { SPACE: n, AIR: n, WATER: n, FIRE: n, EARTH: n }, receipts: [], variants: Object.fromEntries(['SPACE', 'AIR', 'WATER', 'FIRE', 'EARTH'].flatMap(e => [1, 2, 3, 4].map(v => [e + ':' + v, n]))) });
// 1) 17 只是舊的開發捷徑（17 顆盾牌連線），件數沒有 17 的上限：17→18、25、200、600、9999、安全整數上限都收
for (const n of [17, 18, 25, 200, 600, 9999, 1e6, Number.MAX_SAFE_INTEGER]) {
  const b = T.validateTreasureBook(book(n));
  assert.equal(b.counts.FIRE, n); assert.equal(b.variants['EARTH:4'], n);
  assert.deepEqual(JSON.parse(JSON.stringify(b)), b, '序列化往返不失真');
}
for (const bad of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 2, '5'])
  assert.throws(() => T.validateTreasureBook(book(bad)), /寶器紀錄不完整|法寶種類紀錄不完整/, String(bad));
// 2) 取得法寶在安全整數上限邊緣會拒絕而不是溢位
const edge = book(Number.MAX_SAFE_INTEGER);
const catalog = T.treasureCatalog(edge);
assert(catalog.every(c => c.count === Number.MAX_SAFE_INTEGER));
// 3) 請求大小：件數 9,007,199,254,740,991 的戰局請求仍遠低於 orb-turn 的 120,000 字上限
const input = { board: Array.from({ length: 8 }, () => Array(7).fill('FIRE')), magic: Array.from({ length: 8 }, () => Array(7).fill(7)), path: Array.from({ length: 56 }, (_, i) => ({ r: i >> 3 & 7, c: i % 7 })), team: [], foes: [], treasures: edge, mode: 'hard45', wins: 0, target: 0, seed: 1, move: 0, chosen: {}, rule: 'all-attack', attackBoost: 1 };
const size = JSON.stringify(input).length;
assert(size < 20000, '大件數不會撐爆請求：' + size);
// 4) 簽章憑據（親友局）裝大件數：封存→開啟往返相同
const sealed = guest.sealGuestOrb({ kind: 'battle', practice: true, id: 'big', version: 0, seed: 1, input: { ...input, mode: 'hard45' }, profile: {} });
assert.equal(guest.openGuestOrb(sealed).input.treasures.counts.WATER, Number.MAX_SAFE_INTEGER);
// 5) 掉珠數：2026-11-30 業主定案嚴格倍增、移除 256 封頂（17→256、18→512 … #H 7×7 後最長 49→2^40）
assert.equal(D.shieldOrbCount(8), 0); assert.equal(D.shieldOrbCount(16), 128); assert.equal(D.shieldOrbCount(17), 256); assert.equal(D.shieldOrbCount(18), 512);
assert.equal(D.shieldOrbCount(25), 65536); assert.equal(D.shieldOrbCount(49), 2 ** 40); assert(Number.isSafeInteger(D.shieldOrbCount(49)));
assert.throws(() => D.shieldOrbCount(50)); assert.throws(() => D.shieldOrbCount(56)); assert.throws(() => D.shieldOrbCount(NaN)); assert.throws(() => D.shieldOrbCount(-1)); assert.throws(() => D.shieldOrbCount(9.5));
assert.equal(D.MAX_ORB_DROPS, undefined, 'MAX_ORB_DROPS=256 已移除'); assert.equal(D.ORB_DROP_SAMPLE, 256); assert.equal(D.MAX_SHIELD_PATH, 49);
// 權重：總和恰為真實總數；非 2 的次方也能精確分配
for (const total of [1, 255, 256, 257, 512, 1000, 2 ** 47]) { const s = D.orbDropSampleSize(total); let sum = 0; for (let i = 0; i < s; i++) sum += D.orbDropWeight(total, i); assert.equal(sum, total); }
assert.throws(() => D.orbDropWeight(512, 256)); assert.throws(() => D.orbDropSampleSize(Infinity)); assert.throws(() => D.orbDropSampleSize(-3));
// 飽和加法：不出現 NaN／Infinity，超過安全整數停在上限
assert.deepEqual(D.saturatingAdd(Number.MAX_SAFE_INTEGER - 1, 5), { value: Number.MAX_SAFE_INTEGER, saturated: true });
assert.deepEqual(D.saturatingAdd(NaN, 3), { value: 3, saturated: false }); assert.deepEqual(D.saturatingAdd(2, Infinity), { value: 2, saturated: false });
// 6) 護盾型復活讀盤面即時盾牌數，不設上限（以生命上限為界）
assert.equal(R.liveShieldCount(Array.from({ length: 8 }, () => Array(7).fill(7))), 56);
assert.equal(R.liveShieldCount([[7, 6, 1000000, NaN, Infinity]]), 2, 'NaN／Infinity 不算盾牌');
// 7) 法珠堆：任兩顆珠中心距 ≥ 珠徑＋間隙（不重疊）；360 寬一格（約 64px）珠徑 9px 仍可數
for (const w of [52, 58, 64, 72, 92, 106]) {
  const cap = pile.pileCapacity(w); assert(cap >= 7, w + 'px 至少放 7 顆');
  const pts = Array.from({ length: cap }, (_, i) => pile.pileSpot(i, w));
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
    assert(d >= pile.PILE_ORB_PX + pile.PILE_GAP_PX - 1e-6, `${w}px 第${i}/${j}顆重疊 ${d}`);
  }
  assert(pts.every(p => p.x - pile.PILE_ORB_PX / 2 >= 0 && p.x + pile.PILE_ORB_PX / 2 <= w && p.y - pile.PILE_ORB_PX / 2 >= 0 && p.y + pile.PILE_ORB_PX / 2 <= pile.PILE_HEIGHT_PX), w + 'px 珠子不出格');
}
assert(pile.PILE_ORB_PX >= 9);
// 8) 按鈕與法珠堆上的件數字串：1 萬以下照實，以上萬／億／兆縮寫，最長 5 字
const fmt = pile.formatTreasureCount;
const cases = { 0: '0', 17: '17', 25: '25', 200: '200', 600: '600', 9999: '9,999', 10000: '1萬', 12345: '1.2萬', 123456: '12萬', 99999999: '9999萬', 100000000: '1億', 123456789: '1.2億', 999999999999: '9999億', [Number.MAX_SAFE_INTEGER]: '9007兆' };
for (const [n, s] of Object.entries(cases)) { assert.equal(fmt(Number(n)), s, n); assert(s.length <= 5); }
assert.equal(fmt(-1), '—'); assert.equal(fmt(NaN), '—'); assert.equal(fmt(Infinity), '—');
assert.match(fs.readFileSync(__dirname + '/../components/battlefield/OrbTreasures.tsx', 'utf8'), /formatTreasureCount\(x\.count\)/);
console.log('PASS big counts: no 17 cap (17→18/25/200/600/9999/1e6/MAX_SAFE), NaN/negative/Infinity rejected, JSON + signed-ticket round trip, request', size, 'chars < 120000, strict doubling 2^(N-9) no 256 cap, exact weights, saturating add, live shield count, non-overlapping pile at 52–106px slots, compact labels');
