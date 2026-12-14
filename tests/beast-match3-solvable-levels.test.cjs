// 寶石捷連線（寶珠困難 hard45）關關過自測：每一關、每一個種子、每一回合都至少有一步能達當關攻擊門檻，且沒有死盤。
// 2026-12-15 建立。只驗盤面可解性；不改任何傷害、血量、門檻數字。
const assert = require('node:assert/strict');
const M = require('../.beast-game-build/lib/beast-game/match3');
const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };
const N8 = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];

// 1) 相容性：正常情況（亂數已經找得到路線）盤面與回合結果逐位元不變，舊存檔、重播與裁判比對不受影響。
{
  let acc = '';
  for (const min of [3,4,5,6,7]) for (let seed = 1; seed <= 200; seed++) acc += JSON.stringify(M.generateDragBoard(M.seededRng(seed), 7, 7, true, min));
  assert.equal(fnv(acc), 'dc4e1eda', '開局盤面與改版前不同');
  let acc2 = '';
  for (let seed = 1; seed <= 100; seed++) {
    const min = M.progressionStage(seed % 8).minChain, b = M.generateDragBoard(M.seededRng(seed), 7, 7, true, min);
    let p = null;
    for (let r = 0; r < 7 && !p; r++) for (let c = 0; c < 7 && !p; c++) { const st = [[{r,c}]]; while (st.length && !p) { const q = st.pop(); if (q.length >= 3) { p = q; break; } const l = q[q.length-1]; for (const [dr,dc] of [[1,0],[0,1],[1,1],[1,-1],[-1,0],[0,-1],[-1,-1],[-1,1]]) { const n = {r:l.r+dr,c:l.c+dc}; if (M.canExtend(b,q,n,true)) st.push([...q,n]); } } }
    const res = M.resolveDrag(b, p, M.seededRng(seed + 5), M.emptyMagic(b), 50, true, true, min);
    acc2 += JSON.stringify([res.board, res.magic, res.reshuffled]);
  }
  assert.equal(fnv(acc2), 'a692df01', '回合結算與改版前不同');
}

// 2) 保底種路線：完全沒有任何一步的死盤，也能種出達門檻的隱藏路線；特殊珠不動、不產生現成直線。
let planted = 0;
for (const rows of [7, 8]) for (const min of [3,4,5,6,7,8]) for (let seed = 1; seed <= 40; seed++) {
  const dead = Array.from({length: rows}, (_, r) => Array.from({length: 7}, (_, c) => M.MATCH3_ORB_ELEMENTS[(r * 2 + c) % 5]));
  assert.equal(M.hasDragMove(dead, true, 3), false, '測試盤必須是死盤');
  const magic = M.emptyMagic(dead); magic[0][0] = 5; magic[rows-1][3] = 7; magic[2][5] = 9;
  const out = M.plantAttackRoute(dead, magic, M.seededRng(seed * 31 + min), true, min);
  assert.ok(out, 'rows ' + rows + ' min ' + min + ' seed ' + seed + ' 種不出路線');
  assert.equal(M.findGroups(out, true).length, 0);
  assert.ok(M.hasDragMove(out, true, min, magic));
  for (const [r, c] of [[0,0],[rows-1,3],[2,5]]) assert.equal(out[r][c], dead[r][c], '特殊珠顏色被改');
  planted++;
}
assert.equal(M.plantAttackRoute(M.generateDragBoard(M.seededRng(1), 7, 7, true), undefined, M.seededRng(2), true, 50), null, '超過一半格數不種，交回原保底');

// 3) 高門檻也成立：亂數幾乎洗不出的長路線（12 珠），開局與洗盤都保證有一步達門檻（改版前會退回只能三珠消除的盤）。
for (let seed = 1; seed <= 30; seed++) {
  const g = M.generateDragBoard(M.seededRng(seed), 7, 7, true, 12);
  assert.ok(M.hasDragMove(g, true, 12)); assert.equal(M.findGroups(g, true).length, 0);
  const dead = Array.from({length: 7}, (_, r) => Array.from({length: 7}, (_, c) => M.MATCH3_ORB_ELEMENTS[(r * 2 + c) % 5]));
  const magic = M.emptyMagic(dead); magic[3][3] = 7;
  const rs = M.reshuffleKeepMagic(dead, magic, M.seededRng(seed + 900), true, 12);
  assert.ok(M.hasDragMove(rs.board, true, 12, rs.magic)); assert.equal(M.findGroups(rs.board, true).length, 0);
  assert.equal(rs.board[3][3], dead[3][3]); assert.equal(rs.magic[3][3], 7);
}

// 4) 逐關模擬：第 1～28 關（含第 28 關雙魔王），每關多個種子、每局 25 回合；
//    獨立搜尋器（不呼叫 hasDragMove）每回合都要真的找到一條達門檻的攻擊路線，並照路線結算。
function solve(b, m, min) {
  let best = null, budget = 400000;
  const walk = path => {
    if (--budget < 0) return true;
    const eff = M.effectiveDragCount(path, m), fusion = M.isShieldFusionPath(path, m);
    const attack = path.length >= 3 && eff >= min && (!fusion || M.isShieldConversionPath(b, path, m));
    if (attack && (!best || eff > best.eff)) best = { path, eff };
    if (best && best.eff >= min + 2) return true;
    const last = path[path.length - 1];
    for (const [dr, dc] of N8) { const q = {r: last.r + dr, c: last.c + dc}; if (M.canExtend(b, path, q, true, m, true) && walk([...path, q])) return true; }
    return false;
  };
  for (let r = 0; r < b.length; r++) for (let c = 0; c < b[0].length; c++) if (walk([{r, c}])) return best;
  return best;
}
const LEVELS = 28, SEEDS = Number(process.env.SOLVABLE_SEEDS || 100), TURNS = 25;
let games = 0, turns = 0, solved = 0, dead = 0, reshuffles = 0;
for (let wins = 0; wins < LEVELS; wins++) {
  const min = M.progressionStage(wins).minChain;
  for (let seed = 1; seed <= SEEDS; seed++) for (const rows of seed <= 5 ? [7, 8] : [7]) {
    let b = M.generateDragBoard(M.seededRng(seed * 7919 + wins), rows, 7, true, min), m = M.emptyMagic(b);
    games++;
    assert.equal(M.findGroups(b, true).length, 0);
    for (let t = 0; t < TURNS; t++) {
      if (!M.hasDragMove(b, true, 3, m)) { dead++; break; }
      const move = solve(b, m, min);
      assert.ok(move, '第 ' + (wins + 1) + ' 關 seed ' + seed + ' 第 ' + t + ' 回合找不到攻擊路線');
      const res = M.resolveDrag(b, move.path, M.seededRng(seed * 1000 + t), m, 50, true, true, min);
      assert.equal(res.valid, true); assert.equal(res.attackAllowed, true, '路線達門檻但後端不給攻擊');
      turns++; solved++; if (res.reshuffled) reshuffles++;
      b = res.board; m = res.magic;
      assert.ok(M.hasAttackMove(b, true, min, m), '結算後沒有達門檻的路線');
    }
  }
}
assert.equal(dead, 0);
console.log('beast-match3-solvable-levels ok: levels=' + LEVELS + ' seeds=' + SEEDS + ' games=' + games + ' turns=' + turns + ' attackTurns=' + solved + ' dead=' + dead + ' reshuffles=' + reshuffles + ' planted=' + planted);
