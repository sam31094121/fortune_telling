/** 天地人二十五宮格守門測試 */
import assert from 'node:assert/strict';
import { ELEMENTS, GRID_LINES, TWENTY_FIVE_GRID_VERIFICATION_FAILED, TWENTY_FIVE_GRID_VERSION, assertVerifiedTwentyFiveGrid, generateTwentyFiveGrid, recomputeTwentyFiveGridVerified, pad2 } from '../lib/twenty-five-grid/engine';
import { computeTwentyFiveGridStatistics, relationOf } from '../lib/twenty-five-grid/statistics';
import { buildTwentyFiveGridTeacher, RULE_PENDING } from '../lib/twenty-five-grid/teacher';
import { buildTwentyFiveGridAsura } from '../lib/twenty-five-grid/asura';
import { FIVE_ELEMENT_LIFE_CYCLE, LIFE_CYCLE_LABEL } from '../lib/twenty-five-grid/life-cycle';
import { readFileSync } from 'node:fs';

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed += 1; console.log('  ✓ ' + name); };
console.log('天地人二十五宮格守門');

test('1974/06/28 範例：第一排、共同總和、完整 5×5', () => {
  const g = generateTwentyFiveGrid('1974/06/28');
  assert.equal(g.version, TWENTY_FIVE_GRID_VERSION);
  assert.deepEqual(g.firstRow, [19, 74, 6, 28, 10]);
  assert.equal(g.partsSum, 127); assert.equal(g.fifth, 10); assert.equal(g.commonSum, 137);
  assert.deepEqual(g.matrix, [[19, 74, 6, 28, 10], [6, 28, 10, 19, 74], [10, 19, 74, 6, 28], [74, 6, 28, 10, 19], [28, 10, 19, 74, 6]]);
  assert.equal(g.firstRow.map(pad2).join('|'), '19|74|06|28|10');
  assert.equal(g.verified, true);
  assert.ok(g.lineSums.length === 12 && g.lineSums.every((l) => l.total === 137));
});

test('1000 個 1900–2099 隨機日期：12 線等和、每格 00–99', () => {
  let seed = 20261212;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let k = 0; k < 1000; k++) {
    const y = 1900 + Math.floor(rnd() * 200), m = 1 + Math.floor(rnd() * 12);
    const dim = new Date(Date.UTC(y, m, 0)).getUTCDate(); const d = 1 + Math.floor(rnd() * dim);
    const g = generateTwentyFiveGrid(y + '-' + pad2(m) + '-' + pad2(d));
    assert.equal(g.verified, true);
    assert.equal(GRID_LINES.length, 12);
    for (const line of GRID_LINES) assert.equal(line.cells.reduce((s, [r, c]) => s + g.matrix[r][c], 0), g.commonSum);
    assert.ok(g.matrix.flat().every((v) => Number.isInteger(v) && v >= 0 && v <= 99));
    assert.ok(g.fifth <= 99);
  }
});

test('同生日同版本結果完全一致', () => {
  assert.deepEqual(generateTwentyFiveGrid('1974-06-28'), generateTwentyFiveGrid('1974/6/28'));
  assert.equal(JSON.stringify(generateTwentyFiveGrid('2000-01-01')), JSON.stringify(generateTwentyFiveGrid('2000-01-01')));
});

test('五行拉丁方陣：每橫、每直、兩條主對角線五行各一次；第一排木火土金水', () => {
  const g = generateTwentyFiveGrid('1974-06-28');
  assert.deepEqual(g.elements[0], [...ELEMENTS]);
  for (const line of GRID_LINES) assert.equal(new Set(line.cells.map(([r, c]) => g.elements[r][c])).size, 5, line.id);
  assert.deepEqual(g.elements[1], ['土', '金', '水', '木', '火']);
});

test('統計：次數、重複位置、中央格、五行分布、生剋', () => {
  const g = generateTwentyFiveGrid('1974-06-28');
  const s = computeTwentyFiveGridStatistics(g);
  assert.equal(s.raw.length, 25);
  assert.equal(s.center.value, 74); assert.equal(s.center.index, 13); assert.equal(s.center.element, '火');
  assert.equal(s.repeats.length, 5);
  const p19 = s.frequency.find((f) => f.value === 19)!;
  assert.equal(p19.count, 5); assert.deepEqual(p19.positions, [1, 9, 12, 20, 23]);
  for (const f of s.frequency) for (const pos of f.positions) assert.equal(s.raw[pos - 1], f.value);
  assert.ok(s.elementDistribution.every((e) => e.count === 5));
  const h = s.relations.find((r) => r.id === 'horizontal')!; const v = s.relations.find((r) => r.id === 'vertical')!;
  assert.equal(h.counts['相生'], 20); assert.equal(v.counts['相剋'], 20);
  assert.equal(relationOf('水', '木'), '相生'); assert.equal(relationOf('金', '木'), '相剋'); assert.equal(relationOf('木', '金'), '被剋');
  assert.ok(s.lines.every((l) => l.total === 137 && l.combo.split('-').length === 5));
  const twice = computeTwentyFiveGridStatistics(generateTwentyFiveGrid('2006-06-06'));
  assert.equal(twice.frequency.find((f) => f.value === 6)!.count, 15);
  assert.match(s.note, /不代表五行強弱/);
});

test('閘門：竄改 matrix 或旗標會拋出；老師與阿修羅也被擋', () => {
  const g = generateTwentyFiveGrid('1974-06-28');
  assert.doesNotThrow(() => assertVerifiedTwentyFiveGrid(g));
  const t1 = structuredClone(g); t1.matrix[0][0] = 20;
  assert.equal(recomputeTwentyFiveGridVerified(t1), false);
  assert.throws(() => assertVerifiedTwentyFiveGrid(t1), new RegExp(TWENTY_FIVE_GRID_VERIFICATION_FAILED));
  assert.throws(() => buildTwentyFiveGridTeacher(t1), new RegExp(TWENTY_FIVE_GRID_VERIFICATION_FAILED));
  assert.throws(() => buildTwentyFiveGridAsura(t1), new RegExp(TWENTY_FIVE_GRID_VERIFICATION_FAILED));
  const t2 = structuredClone(g); t2.verified = false; assert.throws(() => assertVerifiedTwentyFiveGrid(t2));
  const t3 = structuredClone(g); t3.matrix[1][1] = 120; t3.matrix[1][0] = -86; assert.throws(() => assertVerifiedTwentyFiveGrid(t3));
  const t4 = structuredClone(g); t4.elements[0][0] = '火'; assert.throws(() => assertVerifiedTwentyFiveGrid(t4));
});

test('無效日期拒絕', () => {
  for (const bad of ['', 'abc', '1974-02-30', '2023-02-29', '1974-13-01', '1974-00-10', '74-06-28', '0999-01-01', '1974-06-00']) assert.throws(() => generateTwentyFiveGrid(bad), /TWENTY_FIVE_GRID_INVALID_DATE/, bad);
  assert.equal(generateTwentyFiveGrid('2024-02-29').verified, true);
});

test('老師只引用已驗證結果，命理對應標規則待核可；阿修羅出處逐字可查、缺者待補', () => {
  const g = generateTwentyFiveGrid('1974-06-28');
  const t = buildTwentyFiveGridTeacher(g);
  assert.ok(t.facts.some((f) => f.text.includes('137')));
  assert.ok(t.pending.length > 0 && t.pending.every((p) => p.status === RULE_PENDING));
  const a = buildTwentyFiveGridAsura(g);
  assert.match(a.label, /平台白話解讀/);
  for (const s of a.sources) {
    if (s.quote) { const file = s.where.split('｜')[0]; assert.ok(readFileSync(file, 'utf8').includes(s.quote), s.title); }
  }
  assert.ok(a.sources.some((s) => s.status === '待補'));
  assert.ok(!JSON.stringify([t, a]).includes('VERIFIED'));
  assert.match(LIFE_CYCLE_LABEL, /平台自訂/);
  assert.deepEqual(FIVE_ELEMENT_LIFE_CYCLE.map((x) => x.next), ['火', '土', '金', '水', '木']);
});

console.log('\n天地人二十五宮格守門 ' + passed + ' 項全過');
