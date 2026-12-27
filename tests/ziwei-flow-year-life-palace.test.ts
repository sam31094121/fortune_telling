/**
 * 紫微流年命宮標示：預設跳過 2026，最低 2027；跨年自動推進。
 * 只讀既有紫微十二宮地支與年柱公式，不改排盤核心。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { yearPillarOf } from '../lib/bazi/engine';
import { calculateDualChart } from '../lib/dual-chart';
import { createZiweiCore, hourToTimeIndex } from '../lib/ziwei/engine';
import {
  buildZiweiFlowYearLifePalace,
  defaultZiweiFlowYear,
  resolveZiweiFlowYearLifePalace,
  taipeiCalendarYear,
} from '../lib/ziwei-flow-year-life-palace';

let pass = 0;
const check = (title: string, fn: () => void) => {
  fn();
  pass += 1;
  console.log(`PASS ${title}`);
};

const sampleA = { name: '測試甲', birthDate: '1974-07-28', birthTime: '09:30', gender: 'male' as const, calendarType: 'solar' as const, timezone: 'Asia/Taipei' };
const sampleB = { name: '測試乙', birthDate: '1990-08-16', birthTime: '03:30', gender: 'female' as const, calendarType: 'solar' as const, timezone: 'Asia/Taipei' };

check('2026 年底預設跳過丙午，改用 2027', () => {
  const now = new Date('2026-12-26T12:00:00+08:00');
  assert.equal(taipeiCalendarYear(now), 2026);
  assert.equal(defaultZiweiFlowYear(now), 2027);
});

check('2027 起自動跟隨台北當年，2028／2029 不必改碼', () => {
  assert.equal(defaultZiweiFlowYear(new Date('2027-01-01T00:00:00+08:00')), 2027);
  assert.equal(defaultZiweiFlowYear(new Date('2028-06-01T00:00:00+08:00')), 2028);
  assert.equal(defaultZiweiFlowYear(new Date('2029-12-31T23:00:00+08:00')), 2029);
});

check('年柱公式：2027 丁未、2028 戊申、2029 己酉', () => {
  assert.deepEqual(yearPillarOf(2027), { stem: '丁', branch: '未', ganZhi: '丁未' });
  assert.deepEqual(yearPillarOf(2028), { stem: '戊', branch: '申', ganZhi: '戊申' });
  assert.deepEqual(yearPillarOf(2029), { stem: '己', branch: '酉', ganZhi: '己酉' });
});

check('2027 流年命宮落在該盤未宮，本命宮名依生辰即時對出', () => {
  const chartA = calculateDualChart(sampleA);
  const chartB = calculateDualChart(sampleB);
  const weiA = chartA.ziwei.palaces.find((palace) => palace.earthlyBranch === '未');
  const weiB = chartB.ziwei.palaces.find((palace) => palace.earthlyBranch === '未');
  assert.ok(weiA && weiB);
  assert.equal(chartA.ziweiFlowYearLifePalace.year, defaultZiweiFlowYear());
  if (defaultZiweiFlowYear() === 2027) {
    assert.equal(chartA.ziweiFlowYearLifePalace.status, 'READY');
    assert.equal(chartA.ziweiFlowYearLifePalace.earthlyBranch, '未');
    assert.equal(chartA.ziweiFlowYearLifePalace.ganZhi, '丁未');
    assert.equal(chartA.ziweiFlowYearLifePalace.palaceKey, weiA!.key);
    assert.equal(chartA.ziweiFlowYearLifePalace.natalPalaceName, weiA!.name.endsWith('宮') ? weiA!.name : `${weiA!.name}宮`);
    assert.equal(chartB.ziweiFlowYearLifePalace.palaceKey, weiB!.key);
    assert.equal(chartB.ziweiFlowYearLifePalace.natalPalaceName, weiB!.name.endsWith('宮') ? weiB!.name : `${weiB!.name}宮`);
    assert.notEqual(weiA!.name, weiB!.name, '不同生辰的未宮本命宮名不可寫死成同一個');
  }
});

check('指定 2028／2029 時分別落在申宮、酉宮', () => {
  const core = createZiweiCore({ date: sampleA.birthDate, calendarType: 'solar', gender: '男', timeIndex: hourToTimeIndex(9) });
  const y2028 = resolveZiweiFlowYearLifePalace(core.palaces, 2028);
  const y2029 = resolveZiweiFlowYearLifePalace(core.palaces, 2029);
  const shen = core.palaces.find((palace) => palace.earthlyBranch === '申')!;
  const you = core.palaces.find((palace) => palace.earthlyBranch === '酉')!;
  assert.equal(y2028.earthlyBranch, '申');
  assert.equal(y2028.palaceKey, shen.key);
  assert.equal(y2028.natalPalaceName, shen.name);
  assert.equal(y2029.earthlyBranch, '酉');
  assert.equal(y2029.palaceKey, you.key);
  assert.equal(y2029.natalPalaceName, you.name);
});

check('預設計算跳過 2026 午宮，且不改紫微十二宮地支', () => {
  const before = createZiweiCore({ date: sampleA.birthDate, calendarType: 'solar', gender: '男', timeIndex: hourToTimeIndex(9) });
  const view = buildZiweiFlowYearLifePalace(before.palaces, { now: new Date('2026-12-26T08:00:00+08:00') });
  const after = createZiweiCore({ date: sampleA.birthDate, calendarType: 'solar', gender: '男', timeIndex: hourToTimeIndex(9) });
  assert.equal(view.year, 2027);
  assert.equal(view.earthlyBranch, '未');
  assert.notEqual(view.earthlyBranch, '午');
  assert.deepEqual(after.palaces.map((palace) => `${palace.key}:${palace.earthlyBranch}:${palace.name}`), before.palaces.map((palace) => `${palace.key}:${palace.earthlyBranch}:${palace.name}`));
});

check('雙命盤不顯示流年框，保留命身宮及其他入口', () => {
  const ziweiChart = readFileSync('app/dual-chart/ZiweiChart.tsx', 'utf8');
  const insight = readFileSync('app/insight/page.tsx', 'utf8');
  const helper = readFileSync('lib/ziwei-flow-year-life-palace.ts', 'utf8');
  assert.doesNotMatch(ziweiChart, /ziweiFlowYearLifePalace|flowYearLife|flowYearSummary|data-flow-year-life|流年命宮/);
  assert.match(ziweiChart, /p\.key === 'MING' \? styles\.life/);
  assert.match(ziweiChart, /p\.isBodyPalace \? styles\.body/);
  assert.doesNotMatch(ziweiChart, /yearPillarOf|defaultZiweiFlowYear|2027丁未/);
  assert.match(insight, /flowYearLifePalace/);
  assert.match(insight, /flowYearLifePalace\.badgeText/);
  assert.doesNotMatch(insight, /yearPillarOf\(/);
  assert.match(helper, /Math\.max\(ZIWEI_FLOW_YEAR_LIFE_PALACE_FLOOR, taipeiCalendarYear\(now\)\)/);
  assert.doesNotMatch(helper, /natalPalaceName:\s*'命宮'/);
});

console.log(`PASS ${pass} / FAIL 0`);
