// 流年格局名稱：與命盤補充判格同一套取名；逐年只多算「流年天干」；月令條件（陽刃、建祿、月劫）每年名稱不變。
import assert from 'node:assert/strict';
import { calculateDualChart } from '../lib/dual-chart';

const rules = { ordinary: ['正官', '七殺', '正財', '偏財', '正印', '偏印', '食神', '傷官'], zaqi: ['辰', '戌', '丑', '未'], lu: { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' } as Record<string, string>, yangren: { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' } as Record<string, string>, yangrenTitle: '陽刃格（月令條件）', pendingText: '待判定' };
import { buildAnnualPattern, classifyPatternNames } from '../lib/bazi-annual-pattern';

// 1) 陽刃格：戊日午月，不論流年天干為何，名稱都是陽刃格（不會變成「劫財格」）。
for (const flowStem of ['甲', '乙', '丙', '丁', '己', '壬']) {
  const p = buildAnnualPattern({ dayStem: '戊', dayYinYang: '陽', monthBranch: '午', monthHidden: [{ stem: '丁', tenGod: '正印' }, { stem: '己', tenGod: '劫財' }], natalExposedStems: ['乙', '癸', '丁'], flowStem, ready: true, rules });
  assert.equal(p.name, '陽刃格', `戊日午月 流年${flowStem}`);
}
// 2) 雜氣月：流年天干透出月令藏干，才多出該十神格名。
const zq = (flowStem: string) => buildAnnualPattern({ dayStem: '戊', dayYinYang: '陽', monthBranch: '未', monthHidden: [{ stem: '己', tenGod: '劫財' }, { stem: '丁', tenGod: '正印' }, { stem: '乙', tenGod: '正官' }], natalExposedStems: ['甲', '壬', '庚'], flowStem, ready: true, rules });
assert.equal(zq('丁').name, '正印格'); assert.equal(zq('乙').name, '正官格'); assert.equal(zq('辛').name, null, '本命也無單一格名時才留待判定');
assert.equal(zq('辛').displayText, '待判定');
// 3) 資料核對未通過：不給名稱。
assert.equal(buildAnnualPattern({ dayStem: '戊', dayYinYang: '陽', monthBranch: '午', monthHidden: [], natalExposedStems: [], flowStem: '甲', ready: false, rules }).displayText, '資料核對未通過');

// 4) 整合：同一函式用在本命盤，結果必須與命盤原本的補充判格一致；且不同生辰逐年名稱不同。
const seen = new Set<string>();
for (const [d, t, g] of [['1972-06-24', '17:30', 'female'], ['1965-07-23', '10:00', 'male'], ['1987-08-12', '08:00', 'female'], ['1974-06-28', '18:00', 'male'], ['1990-01-09', '10:00', 'male'], ['1985-03-15', '06:00', 'female'], ['2001-11-30', '22:00', 'male']] as const) {
  const r: any = calculateDualChart({ birthDate: d, birthTime: t, gender: g, calendarType: 'solar', timezone: 'Asia/Taipei' });
  assert.equal(r.annual.length, 15);
  assert.ok(r.annual.every((a: any) => a.annualPattern && typeof a.annualPattern.displayText === 'string'), `${d} 每年都有後端流年格局`);
  const natal = r.bazi.professionalChart.supplementaryPattern ?? r.supplementaryPattern;
  const monthBasis = ['MONTH_YANGREN', 'MONTH_LU', 'MONTH_JIE'];
  for (const a of r.annual) {
    if (monthBasis.includes(natal.classificationBasis)) assert.equal(a.annualPattern.name, natal.classifications[0].replace('（月令條件）', ''), `${d} ${a.year} 月令條件每年相同`);
    seen.add(`${d}|${a.annualPattern.name}`);
  }
  console.log(d, natal.classifications.join('、') || '待判定', '｜流年', r.annual.map((a: any) => a.annualPattern.name ?? '待').join(' '));
}
console.log('annual pattern: ok');
