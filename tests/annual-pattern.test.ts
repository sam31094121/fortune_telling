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
assert.equal(zq('丁').name, '正印格'); assert.equal(zq('乙').name, '正官格'); assert.equal(zq('辛').name, '正印格、正官格', '雜氣月無透：多派並列，列出藏干所有正格十神');
assert.equal(zq('辛').displayText, '正印格、正官格');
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


// 5) 流年格局與補充判格同一套會支／兼用透干取名。逐年只把該年流年天干算進透出天干。
//    流年格不附加「（成格待判定）」。
{
  const onlyMeeting = buildAnnualPattern({
    dayStem: '丙', dayYinYang: '陽', monthBranch: '申',
    monthHidden: [],
    natalExposedStems: ['庚', '甲', '壬'], flowStem: '己', ready: true, rules,
    meetingLabels: ['七殺格（會支條件）'],
  });
  assert.equal(onlyMeeting.name, '七殺格（會支條件）', '本命只有會支條件時，流年不得變成待判定');
  assert.equal(onlyMeeting.basis, 'MEETING_CONDITION');
  assert.ok(!onlyMeeting.displayText.includes('（成格待判定）'), '流年格不加補充判格的成格待判定');

  const excluded = buildAnnualPattern({
    dayStem: '丙', dayYinYang: '陽', monthBranch: '申',
    monthHidden: [],
    natalExposedStems: ['庚', '甲', '壬'], flowStem: '戊', ready: true, rules,
    meetingLabels: [],
  });
  assert.equal(excluded.name, null, '該年流年天干排除會支條件、且月令分類也沒有名稱時，維持待判定');
}

function annualNames(d: string, t: string, g: 'male' | 'female') {
  const r: any = calculateDualChart({ birthDate: d, birthTime: t, gender: g, calendarType: 'solar', timezone: 'Asia/Taipei' });
  return { natal: r.supplementaryPattern, rows: r.annual as any[] };
}

// 1960-09-05：本命 七殺格（會支條件）。2028 戊申的流年天干戊排除此條件。
{
  const { natal, rows } = annualNames('1960-09-05', '08:00', 'male');
  assert.deepEqual(natal.classifications, ['偏財格', '七殺格（會支條件）']);
  for (const a of rows) {
    const flow = String(a.ganzhi).slice(0, 1);
    const shown = a.annualPattern.name ?? a.annualPattern.displayText;
    if (flow === '戊') assert.equal(shown, '偏財格', a.year + a.ganzhi + ' 流年戊排除七殺會支');
    else assert.equal(shown, '偏財格、七殺格（會支條件）', a.year + a.ganzhi + ' 應與補充判格同列會支條件');
    assert.ok(!String(a.annualPattern.displayText).includes('（成格待判定）'));
  }
}

// 1962-11-25：本命 正官格、正印格（會支條件）。流年應兩項都在。
{
  const { natal, rows } = annualNames('1962-11-25', '14:00', 'male');
  assert.deepEqual(natal.classifications, ['正官格', '正印格（會支條件）']);
  for (const a of rows) {
    assert.equal(a.annualPattern.name, '正官格、正印格（會支條件）', a.year + ' 兼列分類與會支條件');
  }
}

// 1968-09-05：本命只有 食神生財（透干條件）。
{
  const { natal, rows } = annualNames('1968-09-05', '20:00', 'male');
  assert.deepEqual(natal.classifications, ['食神格', '食神生財（透干條件）']);
  for (const a of rows) {
    assert.ok(String(a.annualPattern.name).includes('食神生財（透干條件）'), a.year + ' 透干條件不得漏');
  }
}

// 1966-03-05：2024 甲辰流年天干甲排除「財格（會支條件）」，月令分類正財格仍在。
{
  const { natal, rows } = annualNames('1966-03-05', '20:00', 'male');
  assert.ok(natal.classifications.includes('財格（會支條件）'));
  const y2024 = rows.find((a: any) => a.year === 2024);
  const other = rows.find((a: any) => a.year === 2025);
  assert.equal(y2024.annualPattern.name, '正財格', '2024 甲排除財格會支，只留正財格');
  assert.equal(other.annualPattern.name, '正財格、財格（會支條件）', '未排除的年份兼列會支條件');
}

console.log('annual pattern: ok');

