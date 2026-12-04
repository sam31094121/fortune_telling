// 補充判格只顯示一個格局名稱：後端取名；原 displayText 不變；不同生辰名稱不同。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculateDualChart } from '../lib/dual-chart';

const sp = (birthDate: string, birthTime: string, gender: 'male' | 'female') => {
  const r: any = calculateDualChart({ birthDate, birthTime, gender, calendarType: 'solar', timezone: 'Asia/Taipei' });
  return r.bazi.professionalChart.supplementaryPattern ?? r.supplementaryPattern;
};
const a = sp('1972-06-24', '17:30', 'female');
assert.equal(a.displayText, '陽刃格（月令條件）（成格待判定）', '原顯示不變');
assert.equal(a.shortName, '陽刃格', '只給名稱，不帶括號說明');
assert.equal(sp('1987-08-12', '08:00', 'female').shortName, '正官格');
assert.equal(sp('1965-07-23', '10:00', 'male').shortName, '正印格、正官格');
assert.equal(sp('1974-06-28', '18:00', 'male').shortName, '待判定', '沒有名稱時沿用後端待判定字樣');
for (const s of [a, sp('1990-01-09', '10:00', 'male')]) assert.ok(s.shortName.length <= 12 && !/[（）；]/.test(s.shortName), '只一個名稱');
console.log('supplementary pattern name: ok');

// 短名仍供既有消費者使用；客戶補充欄須採完整後端狀態，不把分類冒作成格。
for (const input of [
  ['1972-06-24','17:30','female'], ['1965-07-23','10:00','male'],
  ['1987-08-12','08:00','female'], ['1974-06-28','18:00','male'],
] as const) {
  const result = sp(input[0], input[1], input[2]);
  assert.equal(result.formationStatus,'UNRESOLVED');
  if (result.classifications.length) {
    for (const name of result.classifications) assert(result.displayText.includes(name),'兼用分類不得漏顯');
    assert(result.displayText.endsWith('（成格待判定）'));
  } else assert.equal(result.displayText,'待判定');
  assert(!result.displayText.startsWith('（'),'不可只剩括號');
}

const supplementaryUi = readFileSync('app/dual-chart/BaziElementReading.tsx', 'utf8');
assert.match(supplementaryUi, /supplementaryPattern\.displayText/, '客戶補充判格欄顯示後端完整 displayText');
assert.doesNotMatch(supplementaryUi, /supplementaryPattern\.shortName/, '客戶補充判格欄不改回短名');
