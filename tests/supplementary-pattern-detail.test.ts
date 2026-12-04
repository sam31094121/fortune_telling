// 補充判格四柱事實說明：後端依客戶實際四柱算出；只列事實、不判成破；原 displayText 不變。
import assert from 'node:assert/strict';
import { calculateDualChart } from '../lib/dual-chart';

const sp = (birthDate: string, birthTime: string, gender: 'male' | 'female') =>
  (calculateDualChart({ birthDate, birthTime, gender, calendarType: 'solar', timezone: 'Asia/Taipei' }) as any).bazi.professionalChart.supplementaryPattern
  ?? (calculateDualChart({ birthDate, birthTime, gender, calendarType: 'solar', timezone: 'Asia/Taipei' }) as any).supplementaryPattern;

const a = sp('1972-06-24', '17:30', 'female');
assert.equal(a.displayText, '陽刃格（月令條件）（成格待判定）', '原顯示不變');
assert.match(a.detailText, /日主丙、月支午為刃月；天干透出官殺：年干壬（七殺）；地支藏官殺：年支藏癸（正官）/);
const b = sp('1987-08-12', '08:00', 'female');
assert.match(b.detailText, /月令申藏干透出：戊（正官）/);
assert.notEqual(a.detailText, b.detailText, '不同生辰說明不同');
for (const t of [a.detailText, b.detailText]) assert.ok(t.endsWith('成格與否不在此判定') && !/成格了|破格了|大吉|大凶/.test(t), '只列事實，不下成破結論');
console.log('supplementary pattern detail: ok');
