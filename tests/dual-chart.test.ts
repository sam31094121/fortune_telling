import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createSession, gateConfigured, passwordMatches, validSession, takeLoginAttempt, sameOrigin } from '../lib/dual-chart-auth';
import { calculateDualChart, buildSeasonalElementDisplay } from '../lib/dual-chart';
import { createZiweiAstrolabe } from '../lib/ziwei/engine';
import { assertReusableExactBaziCore } from '../lib/bazi-reuse';

delete process.env.DUAL_CHART_PASSWORD;
delete process.env.DUAL_CHART_SESSION_SECRET;
assert.equal(gateConfigured(), false);
assert.equal(passwordMatches('anything'), false);
// 既有公開模式：未設定門禁時頁面與 API 都允許進入。
assert.equal(validSession('anything'), true);
assert.equal(validSession(), true);
assert.throws(() => createSession());
const temporaryPassword = randomBytes(24).toString('hex');
process.env.DUAL_CHART_PASSWORD = temporaryPassword;
process.env.DUAL_CHART_SESSION_SECRET = randomBytes(48).toString('hex');
assert.equal(validSession(), false);
assert.equal(validSession('anything'), false);
assert.equal(passwordMatches(temporaryPassword), true);
assert.equal(passwordMatches('wrong'), false);
assert.equal(passwordMatches({}), false);
const now = Date.now();
const token = createSession(now);
assert.equal(validSession(token, now), true);
assert.equal(validSession(token, now + 1800_000), false);
assert.equal(validSession(token.slice(0, -1) + (token.endsWith('a') ? 'b' : 'a'), now), false);
process.env.DUAL_CHART_PASSWORD = 'rotated-test-only';
assert.equal(validSession(token, now), false);
assert.equal(sameOrigin(new Request('http://localhost:8888/api/dual-chart', { headers: { origin: 'https://outside.example' } })), false);
assert.equal(sameOrigin(new Request('http://0.0.0.0:8888/api/dual-chart', { headers: { host: 'localhost:8888', origin: 'http://localhost:8888' } })), true);
for (let i = 0; i < 10; i++) assert.equal(takeLoginAttempt(now), true);
assert.equal(takeLoginAttempt(now), false);
assert.equal(takeLoginAttempt(now + 900_000), true);
const input = { name: '測試資料', birthDate: '1974-07-28', birthTime: '09:30', gender: 'male', calendarType: 'solar', timezone: 'Asia/Taipei' };
const charts = calculateDualChart(input);
assert.equal(charts.ziwei.palaces.length, 12);
assert.equal(charts.ziwei.majorStarPositions.length, 14);
assert.equal(charts.ziwei.validation.passed, true);
assert.equal(charts.periods.length, 12);
assert.ok(charts.periods.every(period => period.range.length === 2));
for (const sample of [charts, calculateDualChart({ ...input, gender: 'female', birthDate: '2000-02-29', birthTime: '23:30' })]) {
  const raw = createZiweiAstrolabe(sample.ziwei.birthInput);
  for (const period of sample.periods) {
    const source = raw.palaces.find(p => p.earthlyBranch === period.branch)!;
    assert.deepEqual(period.ages, source.ages);
    assert.equal(period.stage, source.changsheng12);
    assert.equal(period.boshi, source.boshi12);
    assert.equal(period.suiqian, source.suiqian12);
    assert.equal(period.jiangqian, source.jiangqian12);
    assert.ok(period.ages.every((age, index) => age >= 1 && (index === 0 || age - period.ages[index - 1] === 12)));
  }
  assert.deepEqual(sample.periods.map(p => p.ages[0]).sort((a,b) => a-b), Array.from({length:12}, (_,i) => i+1));
  assert.equal(sample.annual.length, 15);
  assert.equal(sample.annual[14].year - sample.annual[0].year, 14);
  assert.equal(sample.annual[0].age, sample.annual[0].year - Number(sample.bazi.input.birthDate.slice(0,4)) + 1);
  for (const existing of sample.core.annualLuck) {
    const mapped = sample.annual.find(a => a.year === existing.year)!;
    assert.equal(mapped.ganzhi, existing.ganZhi);
    assert.equal(mapped.stemGod, existing.stemTenGod);
  }
}
assert.equal(charts.bazi.professionalChart.pillarDetails.year.ganzhi, '甲寅');
assert.equal(charts.bazi.professionalChart.pillarDetails.month.ganzhi, '辛未');
assert.deepEqual(calculateDualChart(input).ziwei, charts.ziwei);
for (const change of [{ birthDate: '2023-02-29' }, { birthDate: '2099-01-01' }, { birthTime: '' }, { birthTime: '25:01' }, { gender: '' }, { timezone: 'America/New_York' }, { calendarType: 'lunar' }, { timeUnknown: true }, { birthHourBranch: 'pending' }, { birthHourBranch: 'unknown' }]) assert.throws(() => calculateDualChart({ ...input, ...change }));
assert.equal(calculateDualChart({ ...input, birthTime: '00:30' }).ziwei.birthInput.timeIndex, 0);
assert.equal(calculateDualChart({ ...input, birthTime: '23:30' }).ziwei.birthInput.timeIndex, 12);
assert.equal(calculateDualChart({ ...input, birthTime: '23:30', birthHourBranch: 'zi' }).ziwei.birthInput.timeIndex, 12);
assert.throws(() => calculateDualChart({ ...input, birthTime: '23:30', birthHourBranch: 'yin' }));
assert.throws(() => calculateDualChart({ ...input, birthHourBranch: 'not-a-branch' }));
for (const birthTime of ['00:01', '00:59', '09:01', '09:59', '23:01', '23:59']) {
  const exact = calculateDualChart({ ...input, birthTime });
  assert.equal(exact.core.timePrecision, 'EXACT_TIME');
  assert.equal(exact.core.calendar.normalizedDateTime.slice(11, 16), birthTime);
  assert.equal(exact.bazi.input.birthTime, birthTime);
  for (const key of ['year', 'month', 'day', 'hour'] as const) {
    const pillar = exact.core.pillars[key];
    assert.ok(pillar !== 'UNKNOWN');
    assert.equal(exact.bazi.professionalChart.pillarDetails[key].ganzhi, pillar.ganZhi);
  }
}
const reuseInput = { ...charts.core.input };
assert.doesNotThrow(() => assertReusableExactBaziCore(reuseInput, charts.core));
for (const change of [{ birthTime: '09:31' }, { birthDate: '1974-07-29' }, { gender: 'female' as const }, { birthTimeKnown: false }, { calendarType: 'LUNAR' as const }, { timezone: 'UTC' }, { traditionalHour: '巳' as const }]) {
  assert.throws(() => assertReusableExactBaziCore({ ...reuseInput, ...change }, charts.core));
}
const oldLateZi = calculateDualChart({ ...input, birthTime: '23:30' });
assert.throws(() => assertReusableExactBaziCore({ ...oldLateZi.core.input, birthTime: '00:30' }, oldLateZi.core), 'late and early Zi cannot share a cached core');
console.log('PASS: dual-chart gate, expiry, tampering, rotation, throttle, 12 palaces/14 stars, known pillars, validation and midnight boundary.');

// 五行定稿契約：跨客戶重算、十神分項與原五行總比例一致，不固定示例。
const elementInputs = [
  { ...input, birthDate: '1974-06-28', birthTime: '17:30' },
  { ...input, birthDate: '1972-06-24', birthTime: '17:30', gender: 'female' },
  { ...input, birthDate: '1987-08-12', birthTime: '08:00', gender: 'female' },
];
const elementResults = elementInputs.map(value => calculateDualChart(value));
for (const result of elementResults) {
  const display = result.seasonalElements;
  assert.equal(display.status, 'CALCULATED');
  assert.equal(new Set(display.elements.flatMap(e => e.tenGodShares.map(g => g.name))).size, 10);
  for (const element of display.elements) {
    assert.ok(element.tenGodShares.every(g => g.percentage >= 0 && g.score >= 0));
    const grouped = element.tenGodShares.reduce((sum, g) => sum + g.percentage, 0);
    assert.ok(Math.abs(grouped - result.bazi.professionalChart.elementStatistics.percentages[element.element]) <= 0.11);
  }
}
assert.equal(elementResults[0].seasonalElements.elements.find(e => e.element === '火')?.tenGodText, '七殺、正官');
assert.equal(elementResults[1].seasonalElements.elements.find(e => e.element === '火')?.tenGodText, '比肩、劫財');
assert.equal(elementResults[2].seasonalElements.season, '秋');
for (const result of elementResults) {
  for (const element of result.seasonalElements.elements) {
    assert.equal(element.text, element.classicalText === '死' ? '弱' : element.classicalText);
  }
}
assert.deepEqual(calculateDualChart(elementInputs[0]).seasonalElements, elementResults[0].seasonalElements);
assert.equal(buildSeasonalElementDisplay().status, 'INSUFFICIENT_DATA');
assert.ok(buildSeasonalElementDisplay().elements.every(e => e.tenGodShares.length === 0));
for (const [branches, season] of [['寅卯辰', '春'], ['巳午', '夏'], ['未', '六月土旺'], ['申酉戌', '秋'], ['亥子丑', '冬']]) {
  for (const branch of branches) assert.equal(buildSeasonalElementDisplay(branch).season, season);
}
console.log('PASS: seasonal display twelve months, three clients, ten-god totals, missing data and repeat isolation.');
