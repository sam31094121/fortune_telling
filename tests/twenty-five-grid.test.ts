/** 天地人二十五宮格 V1 守門測試（公式封存、獨立驗算器、批次、日期、異常、隱私、老師分類） */
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { ELEMENTS, GRID_LINES, TWENTY_FIVE_GRID_VERIFICATION_FAILED, TWENTY_FIVE_GRID_VERSION, assertVerifiedTwentyFiveGrid, generateTwentyFiveGrid, recomputeTwentyFiveGridVerified, pad2, parseGridBirthDate, type TwentyFiveGridResult } from '../lib/twenty-five-grid/engine';
import { verifyTwentyFiveGrid } from '../lib/twenty-five-grid/verifier';
import { computeTwentyFiveGridStatistics, relationOf } from '../lib/twenty-five-grid/statistics';
import { buildTwentyFiveGridTeacher, RULE_PENDING } from '../lib/twenty-five-grid/teacher';
import { buildTwentyFiveGridAsura } from '../lib/twenty-five-grid/asura';
import { FIVE_ELEMENT_LIFE_CYCLE, LIFE_CYCLE_LABEL } from '../lib/twenty-five-grid/life-cycle';
import { buildGridView } from '../lib/twenty-five-grid/view';
import { buildSharedBirthProfile, pickSharedBirthDate, willReplaceSharedProfile } from '../lib/twenty-five-grid/shared-profile';
import { GRID_NAV_LINKS } from '../lib/twenty-five-grid/nav';
import { APPROVAL_PENDING_LABEL, TWENTY_FIVE_GRID_INTERPRETATION_ENABLED } from '../lib/twenty-five-grid/config';
import { ELEMENT_TONES, INK_RAMP, PORCELAIN_RAMP } from '../lib/twenty-five-grid/palette';

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed += 1; console.log('  ✓ ' + name); };
console.log('天地人二十五宮格 V1 守門');

const FIXED_ELEMENTS = [['木', '火', '土', '金', '水'], ['土', '金', '水', '木', '火'], ['水', '木', '火', '土', '金'], ['火', '土', '金', '水', '木'], ['金', '水', '木', '火', '土']];
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const ver = (g: TwentyFiveGridResult) => verifyTwentyFiveGrid({ birthDate: g.birthDate, matrix: g.matrix, elements: g.elements, commonSum: g.commonSum });

test('範例 1974/06/28：19|74|06|28|10、總和 137、完整 5×5', () => {
  const g = generateTwentyFiveGrid('1974/06/28');
  assert.equal(g.version, TWENTY_FIVE_GRID_VERSION);
  assert.equal(g.birthDate, '1974-06-28');
  assert.deepEqual(g.firstRow, [19, 74, 6, 28, 10]);
  assert.equal(g.partsSum, 127); assert.equal(g.fifth, 10); assert.equal(g.commonSum, 137);
  assert.deepEqual(g.matrix, [[19, 74, 6, 28, 10], [6, 28, 10, 19, 74], [10, 19, 74, 6, 28], [74, 6, 28, 10, 19], [28, 10, 19, 74, 6]]);
  assert.equal(g.firstRow.map(pad2).join('|'), '19|74|06|28|10');
  assert.equal(g.verified, true); assert.equal(g.verification.ok, true); assert.deepEqual(g.verification.reasons, []);
  assert.ok(g.lineSums.length === 12 && g.lineSums.every((l) => l.total === 137));
});

test('規格範例 1974/09/02：104→05（一次位數相加）、19|74|09|02|05、總和 109', () => {
  const g = generateTwentyFiveGrid('1974/09/02');
  assert.equal(g.partsSum, 104); assert.equal(g.fifth, 5); assert.equal(g.commonSum, 109);
  assert.equal(g.firstRow.map(pad2).join('|'), '19|74|09|02|05');
  assert.deepEqual(g.matrix[1], [9, 2, 5, 19, 74]);
  assert.ok(g.lineSums.every((l) => l.total === 109));
});

test('第五格只做一次位數相加，不反覆縮減到個位（146 → 11，不是 2）', () => {
  // 1999-09-09：19+99+9+9=136 → 10（不是 1）；2099-12-31：20+99+12+31=162 → 9；1099-12-30 外；找總和位數和仍兩位者
  assert.equal(generateTwentyFiveGrid('1999-09-09').fifth, 10);
  const big = generateTwentyFiveGrid('1989-09-29'); // 19+89+9+29=146 → 11
  assert.equal(big.partsSum, 146); assert.equal(big.fifth, 11);
});

const GOLDEN: [string, number[][]][] = [
  ['1974-06-28', [[19,74,6,28,10],[6,28,10,19,74],[10,19,74,6,28],[74,6,28,10,19],[28,10,19,74,6]]],
  ['1974-09-02', [[19,74,9,2,5],[9,2,5,19,74],[5,19,74,9,2],[74,9,2,5,19],[2,5,19,74,9]]],
  ['2000-02-29', [[20,0,2,29,6],[2,29,6,20,0],[6,20,0,2,29],[0,2,29,6,20],[29,6,20,0,2]]],
  ['1900-01-01', [[19,0,1,1,3],[1,1,3,19,0],[3,19,0,1,1],[0,1,1,3,19],[1,3,19,0,1]]],
  ['1900-12-31', [[19,0,12,31,8],[12,31,8,19,0],[8,19,0,12,31],[0,12,31,8,19],[31,8,19,0,12]]],
  ['1999-12-31', [[19,99,12,31,8],[12,31,8,19,99],[8,19,99,12,31],[99,12,31,8,19],[31,8,19,99,12]]],
  ['2000-01-01', [[20,0,1,1,4],[1,1,4,20,0],[4,20,0,1,1],[0,1,1,4,20],[1,4,20,0,1]]],
  ['2024-02-29', [[20,24,2,29,12],[2,29,12,20,24],[12,20,24,2,29],[24,2,29,12,20],[29,12,20,24,2]]],
  ['2099-12-31', [[20,99,12,31,9],[12,31,9,20,99],[9,20,99,12,31],[99,12,31,9,20],[31,9,20,99,12]]],
  ['1984-11-11', [[19,84,11,11,8],[11,11,8,19,84],[8,19,84,11,11],[84,11,11,8,19],[11,8,19,84,11]]],
  ['1988-08-08', [[19,88,8,8,6],[8,8,6,19,88],[6,19,88,8,8],[88,8,8,6,19],[8,6,19,88,8]]],
  ['1960-01-01', [[19,60,1,1,9],[1,1,9,19,60],[9,19,60,1,1],[60,1,1,9,19],[1,9,19,60,1]]],
  ['1970-01-01', [[19,70,1,1,10],[1,1,10,19,70],[10,19,70,1,1],[70,1,1,10,19],[1,10,19,70,1]]],
  ['1985-05-20', [[19,85,5,20,12],[5,20,12,19,85],[12,19,85,5,20],[85,5,20,12,19],[20,12,19,85,5]]],
  ['1991-10-10', [[19,91,10,10,4],[10,10,4,19,91],[4,19,91,10,10],[91,10,10,4,19],[10,4,19,91,10]]],
  ['2001-09-09', [[20,1,9,9,12],[9,9,12,20,1],[12,20,1,9,9],[1,9,9,12,20],[9,12,20,1,9]]],
  ['2010-10-10', [[20,10,10,10,5],[10,10,5,20,10],[5,20,10,10,10],[10,10,10,5,20],[10,5,20,10,10]]],
  ['1950-07-15', [[19,50,7,15,10],[7,15,10,19,50],[10,19,50,7,15],[50,7,15,10,19],[15,10,19,50,7]]],
  ['1966-03-03', [[19,66,3,3,10],[3,3,10,19,66],[10,19,66,3,3],[66,3,3,10,19],[3,10,19,66,3]]],
  ['2023-12-31', [[20,23,12,31,14],[12,31,14,20,23],[14,20,23,12,31],[23,12,31,14,20],[31,14,20,23,12]]],
  ['2012-12-12', [[20,12,12,12,11],[12,12,11,20,12],[11,20,12,12,12],[12,12,12,11,20],[12,11,20,12,12]]],
  ['1923-04-05', [[19,23,4,5,6],[4,5,6,19,23],[6,19,23,4,5],[23,4,5,6,19],[5,6,19,23,4]]],
  ['2099-01-01', [[20,99,1,1,4],[1,1,4,20,99],[4,20,99,1,1],[99,1,1,4,20],[1,4,20,99,1]]],
  ['1900-02-28', [[19,0,2,28,13],[2,28,13,19,0],[13,19,0,2,28],[0,2,28,13,19],[28,13,19,0,2]]],
  ['1977-07-07', [[19,77,7,7,2],[7,7,2,19,77],[2,19,77,7,7],[77,7,7,2,19],[7,2,19,77,7]]],
];
test('V1 凍結：' + GOLDEN.length + ' 組固定日期的完整矩陣不得改變', () => {
  assert.ok(GOLDEN.length >= 20);
  for (const [date, matrix] of GOLDEN) {
    const g = generateTwentyFiveGrid(date);
    assert.deepEqual(g.matrix, matrix, date);
    assert.equal(g.version, 'TWENTY_FIVE_GRID_V1');
    assert.equal(g.verified, true, date);
    assert.deepEqual(g.elements.map((r) => r.join('')), FIXED_ELEMENTS.map((r) => r.join('')));
  }
});

function seededDates(){var out:string[]=[];var seen:Record<string,number>={};var sp:string[]=['1900-01-01','1900-02-28','1900-03-01','1900-12-31','1999-12-31','2000-01-01','2000-02-29','2000-12-31','2004-02-29','2024-02-29','2023-02-28','2099-12-31','2099-01-01','2099-02-28','1970-01-01','1999-09-09','2012-12-12','2001-01-01','1960-02-29','2096-02-29','1904-02-29','2023-12-31'];
function add(d:string){if(!seen[d]){seen[d]=1;out.push(d);}}
sp.forEach(add);var seed=12122026;var n=0;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
while(n<100){var y=1900+Math.floor(rnd()*200);var m=1+Math.floor(rnd()*12);var dim=new Date(Date.UTC(y,m,0)).getUTCDate();var d=1+Math.floor(rnd()*dim);var s=y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');if(!seen[s]){add(s);n++;}}
return out;}

test('批次 ' + seededDates().length + ' 組：固定清單＋固定種子日期全數通過，且與已提交的紀錄檔一致', () => {
  const list = seededDates();
  assert.ok(list.length >= 100);
  const file = 'reports/twenty-five-grid/v1-batch-100.json';
  assert.ok(existsSync(file), '缺紀錄檔');
  const rec = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(rec.count, list.length); assert.equal(rec.passed, list.length);
  assert.deepEqual(rec.entries.map((e: { date: string }) => e.date), list);
  rec.entries.forEach((e: { date: string; row1: string; commonSum: number; pass: boolean }) => {
    const g = generateTwentyFiveGrid(e.date);
    assert.equal(g.firstRow.map(pad2).join('|'), e.row1); assert.equal(g.commonSum, e.commonSum);
    assert.equal(g.verified, true); assert.equal(e.pass, true);
    assert.equal(ver(g).ok, true);
    assert.ok(g.lineSums.length === 12 && g.lineSums.every((l) => l.total === g.commonSum));
    assert.deepEqual(generateTwentyFiveGrid(e.date), g);
  });
});

test('2000 個 1900–2099 種子日期：12 線等和、每格 00–99、獨立驗算器通過', () => {
  let seed = 20261212;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let k = 0; k < 2000; k++) {
    const y = 1900 + Math.floor(rnd() * 200), m = 1 + Math.floor(rnd() * 12);
    const dim = new Date(Date.UTC(y, m, 0)).getUTCDate(); const d = 1 + Math.floor(rnd() * dim);
    const g = generateTwentyFiveGrid(y + '-' + pad2(m) + '-' + pad2(d));
    assert.equal(ver(g).ok, true); assert.equal(GRID_LINES.length, 12);
    assert.ok(g.matrix.flat().every((v) => Number.isInteger(v) && v >= 0 && v <= 99));
  }
});

test('日期：閏年、跨世紀、前導零、空白、錯誤格式、不存在日期', () => {
  for (const ok of ['2000-02-29', '2024-02-29', '1996-02-29', '2000/2/29', ' 2024-02-29 ', '1999-12-31', '2000-01-01', '1900-01-01', '2099-12-31', '1974-6-8', '1974-06-08', '1974/06/08'])
    assert.equal(generateTwentyFiveGrid(ok).verified, true, ok);
  for (const bad of ['1900-02-29', '2023-02-29', '2100-02-29', '1974-02-30', '1974-04-31', '1974-13-01', '1974-00-10', '1974-06-00', '1974-06-32', '', '   ', 'abc', '74-06-28', '0999-01-01', '19740628', '1974-06', '1974-06-28-01', '1974.06.28', '１９７４-06-28', 'null', '1974--06-28', '-1974-06-28', '12345-06-28'])
    assert.throws(() => generateTwentyFiveGrid(bad), /TWENTY_FIVE_GRID_INVALID_DATE/, JSON.stringify(bad));
  assert.equal(parseGridBirthDate(' 1974/6/8 ').iso, '1974-06-08');
  assert.deepEqual(generateTwentyFiveGrid('1974-6-8'), generateTwentyFiveGrid('1974-06-08'));
  assert.deepEqual(generateTwentyFiveGrid('1999-12-31').firstRow, [19, 99, 12, 31, 8]);
  assert.deepEqual(generateTwentyFiveGrid('2000-01-01').firstRow, [20, 0, 1, 1, 4]);
});

test('相同日期重複計算結果完全一致（含序列化）', () => {
  for (const d of ['1974-06-28', '2000-02-29', '2099-12-31']) {
    const x = generateTwentyFiveGrid(d); for (let i = 0; i < 20; i++) assert.equal(JSON.stringify(generateTwentyFiveGrid(d)), JSON.stringify(x));
  }
});

test('五行：固定宮位表，12 線各含五行一次，第一排木火土金水', () => {
  const g = generateTwentyFiveGrid('1974-06-28');
  assert.deepEqual(g.elements, FIXED_ELEMENTS); assert.deepEqual(g.elements[0], [...ELEMENTS]);
  for (const line of GRID_LINES) assert.equal(new Set(line.cells.map(([r, c]) => g.elements[r][c])).size, 5, line.id);
});

test('獨立驗算器：不 import 引擎；各種竄改都回報原因', () => {
  const src = readFileSync('lib/twenty-five-grid/verifier.ts', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/from\s+['"]\.\/(engine|statistics|view|teacher|asura)['"]/.test(src) && !/\bimport\b/.test(src), '驗算器不得 import 引擎');
  const g = generateTwentyFiveGrid('1974-06-28');
  assert.deepEqual(ver(g), { ok: true, reasons: [], verifier: 'TWENTY_FIVE_GRID_VERIFIER_V1' });
  const t1 = clone(g); t1.matrix[0][0] = 20; assert.ok(ver(t1).reasons.some((r) => r.startsWith('LINE_SUM_MISMATCH')));
  assert.ok(ver(t1).reasons.includes('ROW1_NOT_REBUILT_FROM_DATE'));
  const t2 = clone(g); t2.matrix[2] = t2.matrix[3]; assert.ok(ver(t2).reasons.some((r) => r.startsWith('ROTATION_MISMATCH')));
  const t3 = clone(g); t3.matrix[1][1] = 120; t3.matrix[1][0] = -86; assert.ok(ver(t3).reasons.some((r) => r.startsWith('CELL_OUT_OF_RANGE')));
  const t4 = clone(g); t4.elements[0][0] = '火'; const r4 = ver(t4); assert.ok(r4.reasons.includes('ELEMENT_TABLE_MISMATCH') && r4.reasons.some((r) => r.startsWith('ELEMENT_LINE_NOT_ALL_FIVE')));
  const t5 = clone(g); t5.birthDate = '1974-06-29'; assert.ok(ver(t5).reasons.includes('ROW1_NOT_REBUILT_FROM_DATE'));
  const t6 = clone(g); t6.birthDate = '1974-02-30'; assert.ok(ver(t6).reasons.includes('DATE_NOT_REAL'));
  const t7 = clone(g); t7.matrix.pop(); assert.deepEqual(ver(t7).reasons, ['MATRIX_SHAPE_NOT_5X5']);
  const t8 = clone(g); t8.commonSum = 136; assert.ok(ver(t8).reasons.includes('COMMON_SUM_DIFFERS_FROM_ROW1'));
  const t9 = clone(g); t9.matrix = t9.matrix.map((row) => row.map((v) => v + 1)); assert.ok(!ver(t9).ok);
  // 整張換成另一個「等和」但不是 V1 規則排出來的矩陣，也要被擋（不只看等和）
  const latin = [[1, 2, 3, 4, 5], [2, 3, 4, 5, 1], [3, 4, 5, 1, 2], [4, 5, 1, 2, 3], [5, 1, 2, 3, 4]];
  const t10 = clone(g); t10.matrix = latin; assert.ok(ver(t10).reasons.includes('ROW1_NOT_REBUILT_FROM_DATE') && ver(t10).reasons.some((r) => r.startsWith('ROTATION_MISMATCH')));
});

test('閘門：竄改後引擎重算為 false，老師與阿修羅拋出 VERIFICATION_FAILED', () => {
  const g = generateTwentyFiveGrid('1974-06-28');
  assert.doesNotThrow(() => assertVerifiedTwentyFiveGrid(g));
  const t1 = clone(g); t1.matrix[0][0] = 20;
  assert.equal(recomputeTwentyFiveGridVerified(t1), false);
  for (const fn of [() => assertVerifiedTwentyFiveGrid(t1), () => buildTwentyFiveGridTeacher(t1), () => buildTwentyFiveGridAsura(t1)]) assert.throws(fn, new RegExp(TWENTY_FIVE_GRID_VERIFICATION_FAILED));
  const t2 = clone(g); t2.verified = false; assert.throws(() => assertVerifiedTwentyFiveGrid(t2));
  const t3 = clone(g); t3.version = 'TWENTY_FIVE_GRID_V2' as never; assert.throws(() => assertVerifiedTwentyFiveGrid(t3));
  const t4 = clone(g); t4.elements[0][0] = '火'; assert.throws(() => buildTwentyFiveGridTeacher(t4));
});

test('異常 UI 邏輯：驗證失敗回「計算異常」，不帶任何宮格；輸入錯誤另走 invalid', () => {
  const ok = buildGridView('1974-06-28');
  assert.equal(ok.state, 'ok');
  const tampered = (d: string) => { const g = generateTwentyFiveGrid(d); g.matrix[2][2] = 99; return g; };
  const bad = buildGridView('1974-06-28', tampered);
  assert.equal(bad.state, 'abnormal');
  if (bad.state === 'abnormal') { assert.equal(bad.message, '計算異常'); assert.ok(bad.reasons.length > 0); assert.ok(!('result' in bad) && !('stats' in bad)); }
  const flagOnly = buildGridView('1974-06-28', (d) => { const g = generateTwentyFiveGrid(d); g.matrix[0][1] = 75; g.verified = true; return g; });
  assert.equal(flagOnly.state, 'abnormal');
  const thrower = buildGridView('1974-06-28', () => { throw new Error('boom'); });
  assert.equal(thrower.state, 'abnormal');
  for (const [d, msg] of [['', '請先選出生日期'], ['2023-02-29', '日期不存在，請再確認'], ['1899-12-31', '目前開放 1900–2099 年'], ['2100-01-01', '目前開放 1900–2099 年']] as const) {
    const v = buildGridView(d); assert.equal(v.state, 'invalid'); if (v.state === 'invalid') assert.equal(v.message, msg);
  }
});

test('統計：次數、重複位置、中央格、五行分布、生剋；頻率不等於五行強弱', () => {
  const g = generateTwentyFiveGrid('1974-06-28');
  const s = computeTwentyFiveGridStatistics(g);
  assert.equal(s.raw.length, 25);
  assert.equal(s.center.value, 74); assert.equal(s.center.index, 13); assert.equal(s.center.element, '火');
  const p19 = s.frequency.find((f) => f.value === 19)!;
  assert.equal(p19.count, 5); assert.deepEqual(p19.positions, [1, 9, 12, 20, 23]);
  for (const f of s.frequency) for (const pos of f.positions) assert.equal(s.raw[pos - 1], f.value);
  assert.ok(s.elementDistribution.every((e) => e.count === 5));
  assert.equal(s.relations.find((r) => r.id === 'horizontal')!.counts['相生'], 20);
  assert.equal(s.relations.find((r) => r.id === 'vertical')!.counts['相剋'], 20);
  assert.equal(relationOf('水', '木'), '相生'); assert.equal(relationOf('金', '木'), '相剋'); assert.equal(relationOf('木', '金'), '被剋');
  assert.ok(s.lines.every((l) => l.total === 137 && l.combo.split('-').length === 5));
  assert.equal(computeTwentyFiveGridStatistics(generateTwentyFiveGrid('2006-06-06')).frequency.find((f) => f.value === 6)!.count, 15);
  assert.match(s.note, /不代表五行強弱/);
});

test('AI 老師分四類；只引用已驗證結果；傳統概念只有生剋次序且來源待查核；不把等和說成命運', () => {
  const g = generateTwentyFiveGrid('1974-06-28');
  const t = buildTwentyFiveGridTeacher(g);
  assert.deepEqual(t.categories.map((c) => c.title), ['數學計算事實', '五行傳統概念', '平台自訂象徵模型', '尚未驗證的命理推論']);
  const by = (id: string) => t.categories.find((c) => c.id === id)!;
  assert.ok(by('math').items.some((f) => f.text.includes('137') && f.text.includes('不是命運的證明')));
  assert.ok(by('tradition').items.every((i) => /春秋繁露/.test(i.basis) || /不支持/.test(i.basis)));
  assert.ok(by('tradition').items.some((i) => /待查核/.test(i.basis)));
  assert.match(by('platform').label, /平台自訂/); assert.equal(by('platform').items.length, 5);
  assert.ok(by('unverified').items.length >= 4 && by('unverified').items.every((i) => i.text.includes(RULE_PENDING)));
  assert.ok(t.pending.every((p) => p.status === RULE_PENDING));
  const all = JSON.stringify(t);
  assert.ok(!all.includes('VERIFIED') && !/命運必然|一定會|注定/.test(all));
  assert.match(LIFE_CYCLE_LABEL, /平台自訂/);
  assert.deepEqual(FIVE_ELEMENT_LIFE_CYCLE.map((x) => x.next), ['火', '土', '金', '水', '木']);
});

test('阿修羅：出處逐字可查、缺者待補、不修改數字、不稱已驗證預測', () => {
  const g = generateTwentyFiveGrid('1974-06-28'); const before = JSON.stringify(g);
  const a = buildTwentyFiveGridAsura(g);
  assert.equal(JSON.stringify(g), before);
  assert.match(a.label, /平台白話解讀/);
  for (const s of a.sources) if (s.quote) { const file = s.where.split('｜')[0]; assert.ok(readFileSync(file, 'utf8').includes(s.quote), s.title); }
  assert.ok(a.sources.some((s) => s.status === '待補'));
  assert.ok(!JSON.stringify(a).includes('VERIFIED') && /不是已驗證的命運預測/.test(a.note));
});

test('資料保護：頁面與模組不記錄、不儲存、不送出、不放網址（靜態檢查）', () => {
  const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const files = ['app/twenty-five-grid/page.tsx', 'lib/twenty-five-grid/engine.ts', 'lib/twenty-five-grid/verifier.ts', 'lib/twenty-five-grid/view.ts', 'lib/twenty-five-grid/statistics.ts', 'lib/twenty-five-grid/teacher.ts', 'lib/twenty-five-grid/asura.ts'];
  const banned = [/\bfetch\s*\(/, /console\./, /localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/, /sendBeacon/, /XMLHttpRequest/, /useSearchParams/, /location\./, /router\.(push|replace)/, /history\./, /gtag|dataLayer|analytics/i, /\.set\(\s*['"]birth/i];
  for (const f of files) { const src = strip(readFileSync(f, 'utf8')); for (const re of banned) assert.ok(!re.test(src), f + ' 含 ' + re); }
  assert.ok(!/'use server'|export async function (GET|POST)/.test(readFileSync('app/twenty-five-grid/page.tsx', 'utf8')));
});

test('技能檔 TwentyFiveGridSkill.md 存在，狀態與封存條款齊全', () => {
  const md = readFileSync('docs/技能戰鬥檔案/二十五宮格/TwentyFiveGridSkill.md', 'utf8');
  for (const k of ['數學規格確認，工程實作與部署待驗收', 'TWENTY_FIVE_GRID_V1', '19｜74｜09｜02｜05', '109', '獨立驗算器', '計算異常', '未經授權不得修改 V1', '木 火 土 金 水', '規則待核可', '待查核']) assert.ok(md.includes(k), k);
});

test('共用出生資料：只帶入本人＋國曆＋合法日期；不同生日存入時清空時辰等欄位', () => {
  assert.equal(pickSharedBirthDate({ subjectType: 'SELF', calendarType: 'SOLAR', birthDate: '1974-9-2' }), '1974-09-02');
  assert.equal(pickSharedBirthDate({ subjectType: 'OTHER', calendarType: 'SOLAR', birthDate: '1974-09-02' }), null);
  assert.equal(pickSharedBirthDate({ subjectType: 'SELF', calendarType: 'LUNAR', birthDate: '1974-09-02' }), null);
  assert.equal(pickSharedBirthDate({ subjectType: 'SELF', calendarType: 'SOLAR', birthDate: '2023-02-29' }), null);
  assert.equal(pickSharedBirthDate({ subjectType: 'SELF', calendarType: 'SOLAR', birthDate: '1899-12-31' }), null);
  assert.equal(pickSharedBirthDate(null), null);
  const old = { subjectType: 'SELF', calendarType: 'SOLAR', birthDate: '1980-01-01', birthTimeKnown: true, birthTime: '08:00', traditionalHour: '辰', name: 'x', birthCity: 'y', timePrecision: 'EXACT' };
  const next = buildSharedBirthProfile(old, '1974-09-02') as Record<string, unknown>;
  assert.equal(next.birthDate, '1974-09-02'); assert.equal(next.subjectType, 'SELF'); assert.equal(next.calendarType, 'SOLAR');
  assert.equal(next.birthTimeKnown, false); assert.equal(next.birthTime, undefined); assert.equal(next.traditionalHour, undefined); assert.equal(next.name, ''); assert.equal(next.birthCity, ''); assert.equal(next.timePrecision, 'UNKNOWN');
  const merged = { ...old, ...next }; assert.ok(!('birthTime' in JSON.parse(JSON.stringify(merged))));
  const same = buildSharedBirthProfile({ ...old, birthDate: '1974-09-02' }, '1974-9-2') as Record<string, unknown>;
  assert.equal(same.birthTime, '08:00'); assert.equal(same.name, 'x');
  assert.equal(willReplaceSharedProfile(old, '1974-09-02'), true); assert.equal(willReplaceSharedProfile(null, '1974-09-02'), false); assert.equal(willReplaceSharedProfile({ ...old, birthDate: '1974-09-02' }, '1974-09-02'), false);
  assert.throws(() => buildSharedBirthProfile(null, '2023-02-29'));
});

test('導覽條：網址不帶生日；帶入只用各頁原有機制；頁面存入必須勾選', () => {
  assert.ok(GRID_NAV_LINKS.length >= 8);
  for (const l of GRID_NAV_LINKS) { assert.ok(/^\/[a-z0-9-]*(\?mode=bazi)?$/.test(l.href), l.href); assert.ok(!/birth|date|\d{4}-\d{2}/i.test(l.href)); assert.ok(l.how.length > 0); }
  const page = readFileSync('app/twenty-five-grid/page.tsx', 'utf8');
  assert.ok(!/href=\{[^}]*(date|birth|result|iso)/i.test(page), '頁面連結不得組入生日');
  assert.ok(!/router\.|useRouter|location\.|history\./.test(page));
  assert.ok(/useState\(false\);[\s\S]*shareLocal/.test(page) && /if \(next\.state === 'ok' && shareLocal\)/.test(page), '存入必須在勾選後');
  assert.ok(page.includes('readCanonicalBirthProfile') && page.includes('saveCanonicalBirthProfile'));
  assert.ok(!/localStorage/.test(page), '頁面不直接碰儲存空間，只走既有唯一出生資料函式');
  const card = readFileSync('app/page.tsx', 'utf8'); const i = card.indexOf('href="/twenty-five-grid"');
  assert.ok(i > 0 && card.includes('五行生命循環・二十五宮格・探索人生脈絡'));
});

test('視覺規則：新頁與首頁卡場景不用純白、最暗不低於 #0b0e1a、有減少動態設定、無圖片', () => {
  for (const f of ['app/twenty-five-grid/grid25.module.css', 'components/twenty-five-grid/GridCardScene.module.css', 'components/twenty-five-grid/GridCardScene.tsx', 'app/twenty-five-grid/page.tsx']) {
    const src = readFileSync(f, 'utf8');
    assert.ok(!/#fff\b|#ffffff\b|(?<![-\w])white(?![-\w])|rgba?\(\s*255\s*,\s*255\s*,\s*255/i.test(src), f + ' 含純白');
    assert.ok(!/<img|url\(['"]?[^)#]*\.(png|jpe?g|webp|gif)/i.test(src), f + ' 含圖片');
    for (const m of src.matchAll(/#([0-9a-f]{6})\b/gi)) { const n = parseInt(m[1], 16); const lum = ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255); assert.ok(lum >= 0x0b + 0x0e + 0x1a, f + ' 顏色過暗 ' + m[0]); }
    if (f.endsWith('.css') && /animation:/.test(src)) assert.ok(/prefers-reduced-motion: reduce/.test(src), f + ' 缺減少動態');
  }
});

test('第四輪：命理判讀開關預設關閉；老師回報 interpretationEnabled=false；待威諺核准標記齊全', () => {
  assert.equal(TWENTY_FIVE_GRID_INTERPRETATION_ENABLED, false, '判讀開關必須預設關閉');
  assert.equal(APPROVAL_PENDING_LABEL, '待威諺核准');
  const t = buildTwentyFiveGridTeacher(generateTwentyFiveGrid('1974-09-02'));
  assert.equal(t.interpretationEnabled, false);
  assert.ok(RULE_PENDING.includes('待威諺核准'));
  const a = buildTwentyFiveGridAsura(generateTwentyFiveGrid('1974-09-02'));
  assert.ok(a.sources.filter((x) => x.approval === '待威諺核准').length >= 2, '2 個來源標待威諺核准');
  assert.ok(!JSON.stringify(t).includes('VERIFIED') && !JSON.stringify(a).includes('已核准'));
  const page = readFileSync('app/twenty-five-grid/page.tsx', 'utf8');
  assert.ok(/APPROVAL_PENDING_LABEL/.test(page) && /interpretationEnabled/.test(page), '頁面顯示待威諺核准');
  const md = readFileSync('docs/技能戰鬥檔案/二十五宮格/TwentyFiveGridSkill.md', 'utf8');
  assert.ok(md.includes('待威諺核准') && md.includes('待核准清單.md'));
  const list = readFileSync('docs/技能戰鬥檔案/二十五宮格/待核准清單.md', 'utf8');
  for (const k of ['R1', 'R2', 'R3', 'R4', 'S1', 'S2', '春秋繁露', '待威諺核准']) assert.ok(list.includes(k), '待核准清單缺 ' + k);
  assert.ok(!/已核准|VERIFIED/.test(list.replace(/^.*不(得|標).*$/gm, '')), '清單不得自行標核准');
});

test('第四輪：修圖技能 56 靜態守門（佔位沿用 TaijiVeil、慢速核心環、無整圈外發光、淡入夠長、色階）', () => {
  const page = readFileSync('app/twenty-five-grid/page.tsx', 'utf8');
  assert.ok(/from '@\/components\/numerology\/TaijiVeil'/.test(page) && /<TaijiVeil pending=/.test(page), '沿用既有太極佔位');
  const css = readFileSync('app/twenty-five-grid/grid25.module.css', 'utf8');
  const spin = /\.coreRing[^}]*animation:\s*g25spin\s+(\d+)s/.exec(css);
  assert.ok(spin && (2 * Math.PI) / Number(spin[1]) <= 0.02, '核心環角速度須 ≤0.02 rad/s');
  for (const m of css.matchAll(/box-shadow:([^;]+);/g)) for (const part of m[1].split(/,(?![^(]*\))/)) { const p = part.trim(); if (p.startsWith('inset')) continue; const nums = p.match(/-?[\d.]+px|\b0\b/g) || []; assert.ok(!(parseFloat(nums[0] ?? '1') === 0 && parseFloat(nums[1] ?? '1') === 0 && parseFloat(nums[2] || '0') > 0 && !(parseFloat(nums[3] || '0') < 0)), '不得整圈外發光 ' + p); }
  for (const m of css.matchAll(/opacity\s+([\d.]+)s/g)) assert.ok(Number(m[1]) >= 0.6, '透明度轉場過快 ' + m[0]);
  for (const m of css.matchAll(/animation:\s*g25fade\s+([\d.]+)s/g)) assert.ok(Number(m[1]) >= 0.9, '淡入過快 ' + m[0]);
  assert.ok(/seed='7'/.test(css) && /opacity:\s*0\.01[0-5];/.test(css), '固定種子抖動 ≤1.5%');
  assert.ok(!/\{[^}]*openLines\s*&&/.test(page) && /foldOpen/.test(page), '12 線清單用收合轉場，不在單影格掛載');
  for (const tone of Object.values(ELEMENT_TONES)) for (const c of [tone.deep, tone.base, tone.lift]) { const n = parseInt(c.slice(1), 16); assert.ok(((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255) >= 0x0b + 0x0e + 0x1a); }
  for (const r of [INK_RAMP, PORCELAIN_RAMP]) for (let i = 1; i < r.length; i += 1) { const d = Math.abs(parseInt(r[i].slice(1, 3), 16) - parseInt(r[i - 1].slice(1, 3), 16)); assert.ok(d >= 2 && d <= 4, '色階間距 2–4'); }
  assert.ok(parseInt(INK_RAMP[0].slice(1), 16) >= 0x0b0e1a);
});

console.log('\n天地人二十五宮格 V1 守門 ' + passed + ' 項全過');
