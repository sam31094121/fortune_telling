
/** 二十五宮格穩定性回歸：一位數月／日按排盤可補零；貼上有分隔且月日一位數的生日可解析；原本接受的貼上格式不變。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { complete, padSingleDigitParts, parsePastedBirthday, resolveGridBirthday } from '../lib/twenty-five-grid/birth-calendar';

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed += 1; console.log('  ✓ ' + name); };

test('一位數月、日按排盤補成兩位，原本兩位數不變', () => {
  assert.deepEqual(padSingleDigitParts({ year: '1990', month: '5', day: '3', leap: false }), { year: '1990', month: '05', day: '03', leap: false });
  assert.deepEqual(padSingleDigitParts({ year: '1990', month: '5', day: '13', leap: true }), { year: '1990', month: '05', day: '13', leap: true });
  assert.deepEqual(padSingleDigitParts({ year: '1990', month: '12', day: '3', leap: false }), { year: '1990', month: '12', day: '03', leap: false });
  const empty = { year: '1990', month: '', day: '', leap: false };
  assert.deepEqual(padSingleDigitParts(empty), empty);
  assert.equal(complete(padSingleDigitParts(empty)), false);
});

test('補零後仍走原本日期驗證：合法日期成立，不存在的日期照樣拒絕', () => {
  assert.equal(resolveGridBirthday(false, padSingleDigitParts({ year: '1990', month: '5', day: '3', leap: false })).date, '1990-05-03');
  assert.equal(resolveGridBirthday(false, padSingleDigitParts({ year: '2000', month: '2', day: '29', leap: false })).date, '2000-02-29');
  assert.equal(resolveGridBirthday(false, padSingleDigitParts({ year: '1900', month: '2', day: '29', leap: false })).error, '日期不存在，請再確認');
  assert.equal(resolveGridBirthday(false, padSingleDigitParts({ year: '1899', month: '5', day: '3', leap: false })).error, '目前開放 1900–2099 年');
  assert.equal(resolveGridBirthday(true, padSingleDigitParts({ year: '1974', month: '5', day: '9', leap: false })).date, '1974-06-28');
});

test('貼上：有分隔、月日一位數、中文年月日、全形', () => {
  for (const text of ['1990/5/3', '1990-5-3', '1990.5.3', '1990年5月3日', '１９９０／５／３', ' 1990/05/03 ']) {
    assert.deepEqual(parsePastedBirthday(text), { year: '1990', month: '05', day: '03' }, text);
  }
});

test('貼上：空白鍵或 Tab 隔開的生日', () => {
  for (const text of ['1990 5 3', '1990 05 03', '1990  5  3', '1990\t05\t03', ' 1990 5 03 ', '１９９０　５　３', '1990 12 25']) {
    const want = text.includes('12') ? { year: '1990', month: '12', day: '25' } : { year: '1990', month: '05', day: '03' };
    assert.deepEqual(parsePastedBirthday(text), want, JSON.stringify(text));
  }
  for (const text of ['1990 5', '1990 5 3 1', '90 5 3']) {
    assert.equal(parsePastedBirthday(text), null, JSON.stringify(text));
  }
});

test('貼上：原本就接受的 8 碼格式結果不變；無法判斷的回 null', () => {
  for (const text of ['19900503', '1990/05/03', '1990年05月03日', '１９９０／０５／０３']) {
    assert.deepEqual(parsePastedBirthday(text), { year: '1990', month: '05', day: '03' }, text);
  }
  for (const text of ['', 'abc', '1990/5', '05', '199053', '5/3/1990']) {
    assert.equal(parsePastedBirthday(text), null, text);
  }
});

test('頁面接線：排盤會補零、貼上走 parsePastedBirthday', () => {
  const page = readFileSync('app/twenty-five-grid/page.tsx', 'utf8');
  assert.ok(page.includes('if (submit) next = padSingleDigitParts(next);'));
  assert.ok(page.includes('const pasted = parsePastedBirthday('));
});

console.log('twenty-five-grid-stability: ' + passed + ' passed');
