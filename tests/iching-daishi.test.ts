import assert from 'node:assert/strict';
import { calculateDaishi, daishiForm } from '../lib/iching-daishi';

const yang = calculateDaishi(Array(6).fill('333'));
assert.equal(yang.primary.name, '乾為天');
assert.equal(yang.changed.name, '坤為地');
assert.equal(yang.lines.filter(line => line.moving).length, 6);
const yin = calculateDaishi(Array(6).fill('222'));
assert.equal(yin.primary.name, '坤為地');
assert.equal(yin.changed.name, '乾為天');
assert.equal(calculateDaishi(Array(6).fill('223')).changingText, '無動爻，本卦不變');
// 下離上坎 = 水火既濟，僅初爻老陽變陰 => 水山蹇。
const example = ['333', '233', '223', '233', '223', '233'];
const actual = calculateDaishi(example);
assert.equal(actual.primary.name, '水火既濟');
assert.equal(actual.changed.name, '水山蹇');
assert.equal(actual.changingText, '初爻動');
assert.deepEqual(actual.evidence[0].values, [3, 3, 3]);
assert.equal(actual.evidence[0].total, 9);
assert.deepEqual(calculateDaishi(example), actual);
const numbers = new Set<number>();
for (let mask = 0; mask < 64; mask++) {
  const result = calculateDaishi(Array.from({ length: 6 }, (_, i) => mask & (1 << i) ? '223' : '233'));
  numbers.add(result.primary.kingWen);
  assert.equal(result.changed.name, result.primary.name);
  assert.equal(result.lines.some(line => line.moving), false);
}
assert.equal(numbers.size, 64);
for (const input of [null, [], ['333'], Array(6).fill('444'), Array(6).fill(333), [...example, '222']]) {
  assert.throws(() => calculateDaishi(input));
}
assert.equal(daishiForm().fields.length, 6);
assert.equal(daishiForm().options.length, 4);
assert.equal('score' in actual, false);
console.log('PASS: 64卦覆蓋、乾坤互變、既濟初爻變蹇、靜爻、來源紀錄、重算及無效輸入');

assert.equal(calculateDaishi(example, ' 合作需注意什麼？ ').question, '合作需注意什麼？');
assert.throws(() => calculateDaishi(example, ''));
assert.deepEqual(calculateDaishi(example, '另一問題').primary, actual.primary);
assert.equal(actual.lines[0].inputLabel, '三背');

const coins = calculateDaishi([['背','背','背'],['字','背','背'],['背','字','字'],['背','字','背'],['字','背','字'],['背','背','字']], '銅錢測試');
assert.deepEqual(coins.primary, actual.primary);
assert.deepEqual(coins.changed, actual.changed);
assert.throws(() => calculateDaishi(Array(6).fill(['字','','背'])));

// 《增刪卜易》歷史版本 PDF23（卷一三）：原文六次投擲的本卦。
const scannedCasting = calculateDaishi(['223', '233', '333', '222', '333', '233']);
assert.equal(scannedCasting.primary.name, '水火既濟');
assert.deepEqual(scannedCasting.lines.map(line => line.moving), [false, false, true, true, true, false]);
// PDF44（卷一二四）：夬初爻、上爻動而變姤，獨立於程式查表的預期。
const scannedChange = calculateDaishi(['333', '223', '223', '223', '223', '222']);
assert.equal(scannedChange.primary.name, '澤天夬');
assert.equal(scannedChange.changed.name, '天風姤');
assert.deepEqual(scannedChange.lines.map(line => line.moving), [true, false, false, false, false, true]);
console.log('PASS: 掃描原例既濟六次記錄、夬初上爻動變姤');
