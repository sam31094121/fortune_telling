import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Synthetic fixtures: 1990-01-01 男，己巳年／丙子月／丙寅日，只換時柱。
// 預期名稱依「太極紫微易經派取法」（docs/技能戰鬥檔案/八字/shensha-rule-integrity/references/參考命盤取法.md）手算，
// 不是抄引擎輸出。年、月、日三柱固定：年柱天德（子月天德在巳）；月柱龍德（巳年順七至子）、六厄（巳酉丑六厄在子）。
// 日柱丙寅：學堂（丙長生在寅）、紅艷（丙紅艷在寅）。丙寅在甲子旬，旬空戌亥。
// 第二批：年柱巳為丙日祿位（祿神）；巳年劫煞在寅（日柱）；巳年孤辰申、寡宿辰；子月天醫在亥。
// 第三批：丙日天廚在巳（年柱）；巳年亡神在申；寅日亡神在巳（年柱，業主定案 2026-11-30 日支也查）。第四批：丙日羊刃午，沖子為飛刃（月柱）。第五批：巳年披麻在寅（日柱）、病符在辰。
// 第六批：子月月空在丙（月柱、日柱天干丙）；丙日截路空亡辰巳；巳年歲破在亥。
// 第七批：丙日祿在巳，巳申合，暗祿在申（時柱丙申）；寅日攀鞍在未，四柱無未。
// 血刃第二法：年巳查巳→年柱；日寅查申→申時。與問真子月查午各自保留。
// 現行平台福德巳順九至寅→日柱；此為送達契約，不將紙本衍生法升格原典。
const fixedPillars = { year: ['天德', '祿神', '天廚', '亡神', '血刃'], month: ['龍德', '六厄', '飛刃', '月空'], day: ['學堂', '紅艷', '劫煞', '披麻', '月空', '福德'] };
const fixtures = [
  // 卯：天狗（巳順十）、災煞（巳酉丑在卯）、沐浴（丙至卯）、桃花（寅午戌咸池卯）、外桃花（桃花在時）
  ['05:30', '辛卯', ['天狗', '災煞', '沐浴', '桃花', '外桃花']],
  // 壬辰：月德（子月壬，時干壬）、隔角（寅順兩位辰）
  // 2026-12-06 特星神煞公式表 §68（5c31b11、e920a90）：巳年只查月日時，辰命中天喜，僅為待核參考。
  ['07:30', '壬辰', ['月德', '隔角', '寡宿', '病符', '截路空亡', '天喜']],
  // 午：月破（子沖午）、將星（寅午戌將星午）、羊刃（丙刃午）；問真指定參考表子月查午＝血刃。
  ['11:30', '甲午', ['月破', '將星', '羊刃', '血刃']],
  // 申：天德合（子月合在申）、日破（寅沖申）、驛馬（寅日馬在申）、文昌（丙見申）
  ['15:30', '丙申', ['天德合', '日破', '驛馬', '文昌貴人', '孤辰', '亡神', '月空', '暗祿', '血刃']],
  // 戌：元辰（己巳陰年男命順五至戌）、華蓋（寅午戌華蓋戌）
  ['19:30', '戊戌', ['元辰', '華蓋', '空亡']],
  // 亥：驛馬（巳年馬在亥）、天乙（丙見亥）
  ['21:30', '己亥', ['驛馬', '天乙貴人', '空亡', '天醫', '歲破']],
];
const base = process.env.DUAL_CHART_TEST_URL || 'http://127.0.0.1:8888';
assert.match(base, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/, 'Synthetic test credentials stay on the local development server');
assert.ok(process.env.DUAL_CHART_PASSWORD, 'Load the authorized local environment');
const req = (path, body, cookie) => fetch(base + path, {
  method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, ...(cookie ? { Cookie: cookie } : {}) },
  body: JSON.stringify(body), signal: AbortSignal.timeout(30000),
});
const login = await req('/api/dual-chart/session', { password: process.env.DUAL_CHART_PASSWORD });
assert.equal(login.status, 200, 'Local session login');
const cookie = login.headers.get('set-cookie')?.split(';')[0];
assert.ok(cookie);
const require = createRequire(import.meta.url);
const loadShenShaUi = require('./helpers/load-iching-shensha-ui.cjs');
const component = loadShenShaUi('app/dual-chart/BaziChart.tsx');
const { inspectShenShaDelivery, inspectShenShaRow, inspectShenShaPlacement, inspectShenShaCard } = require('../scripts/dual-chart-iching-shensha-display-check.cjs');

for (const [birthTime, hour, expected] of fixtures) {
  const response = await req('/api/dual-chart', { birthDate: '1990-01-01', birthTime, gender: 'male', calendarType: 'solar', timezone: 'Asia/Taipei' }, cookie);
  assert.equal(response.status, 200, `${birthTime} API`);
  assert.match(response.headers.get('cache-control') ?? '', /no-store/);
  const { data } = await response.json();
  const pc = data.bazi.professionalChart;
  assert.equal(data.core.engine.version, '1.2.0');
  assert.deepEqual(['year', 'month', 'day', 'hour'].map(k => data.core.pillars[k].ganZhi), ['己巳', '丙子', '丙寅', hour]);
  assert.equal(pc.traditionalInterpretationGate.shenShaReady, true, 'Selected-edition rules are deterministic and ready');
  assert.equal(pc.traditionalInterpretationGate.shenShaRules.tianyi.status, 'VERIFIED');
  assert.equal(pc.traditionalInterpretationGate.shenShaRules.tianyi.outputStatus, 'READY');
  assert.equal(pc.traditionalInterpretationGate.shenShaRules.wenchang.status, 'VERIFIED');
  assert.equal(pc.traditionalInterpretationGate.shenShaRules.wenchang.outputStatus, 'READY');
  assert.equal(pc.traditionalInterpretationGate.interpretationReady, false, 'God-name output must not unlock advanced judgments');
  assert.deepEqual(pc.shenSha, data.core.shenSha);
  assert.deepEqual(data.specialStars.raw, data.core.shenSha, 'same backend result is reused, not regenerated for the card');
  const expectedByPillar = { ...fixedPillars, hour: expected };
  assert.deepEqual(data.specialStars.bloodbladeMethods.map(m=>({anchor:m.anchor,target:m.target,matched:m.matchedPillars})), [
    {anchor:'month',target:'午',matched:birthTime==='11:30'?['hour']:[]},
    {anchor:'year',target:'巳',matched:['year']},
    {anchor:'day',target:'申',matched:birthTime==='15:30'?['hour']:[]},
  ],'independent source-table derivations, not only total counts');
  assert.equal(data.specialStars.rules.fude.status,'PENDING_POOL');
  assert(!data.specialStars.iching.items.some(h=>h.id==='fude'));
  assert.equal(data.specialStars.rules.tianxi.status, 'PENDING_POOL');
  assert.equal(data.specialStars.rules.tianxi.referenceMethod, true);
  assert(!data.specialStars.iching.items.some(h => h.id === 'tianxi'), '天喜只查表，不產生老師解讀');
  for (const key of ['year', 'month', 'day', 'hour']) {
    const actualHits=data.specialStars.byPillar[key];
    assert.deepEqual(actualHits.filter(s => s.id === 'tianxi').map(s => s.name),
      key === 'hour' && birthTime === '07:30' ? ['天喜'] : [], `${birthTime} ${key}: 天喜限辰時一次`);
    assert.deepEqual(actualHits.filter(s=>!s.supplementaryOnly).map(s => s.name), expectedByPillar[key], `${birthTime} ${key} original hand-derived names`);
    // Independent official tables for fixed 己巳/丙子/丙寅, plus the declared hour.
    const branch={year:'巳',month:'子',day:'寅',hour:hour.slice(-1)}[key];
    const extra=[['華蓋','辰'],['福星貴人','子戌'],['太極貴人','卯酉'],['天官貴人','巳'],['節度貴人','巳'],['囚獄','卯子']]
      .filter(([,targets])=>targets.includes(branch)).map(([name])=>name).filter(name=>!expectedByPillar[key].includes(name));
    if(key==='hour' && branch==='戌')extra.push('天屠煞');
    if(key==='hour' && ['甲寅','乙卯','己未','丁未','庚申','辛酉','戊戌','癸丑'].includes(hour))extra.unshift('八專');
    if(branch==='戌')extra.push('墓庫');
    // 官方年支巳查午；只新增參考命中，不混入原日支法。
    if(branch==='午' && !expectedByPillar[key].includes('桃花'))extra.push('桃花');
    assert.deepEqual(actualHits.filter(s=>s.supplementaryOnly).map(s=>s.name),extra,`${birthTime} ${key} exact supplemental methods`);
    const column = data.specialStars.card.columns.find(col => col.pillar === key);
    assert.deepEqual(column.hits.map(hit => `${hit.id}:${hit.name}`),
      data.specialStars.byPillar[key].map(hit => `${hit.id}:${hit.name}`), `${birthTime}: card preserves ${key} exactly`);
  }
  assert.equal(data.specialStars.card.state, 'received', `${birthTime}: bazi/ziwei pillars agree and every rule is evaluated`);
  for (const item of data.core.shenSha) {
    // 有原典頁碼的（羊刃、元辰、天乙、文昌、驛馬、華蓋）必附完整來源；太極紫微易經派取法項目不得冒充原典。
    if (item.source) assert.ok(item.source.printedPage && item.source.url);
    else if (item.id === 'xueren') {
      assert.equal(item.ruleVersion, 'XUEREN_MULTI_REFERENCE_20261203_V2');
      assert.equal(data.specialStars.rules.xueren.status, 'PENDING_POOL');
      assert.equal(data.specialStars.rules.xueren.referenceMethod, true);
      assert(!data.specialStars.iching.items.some(hit => hit.id === 'xueren'), 'Lookup-only bloodblade must not acquire a teacher interpretation');
    } else if(item.supplementaryOnly) {
      if(item.id==='tiantu')assert.equal(item.ruleVersion,'SANMING_NLC_V3_P44_DAY_HOUR_20261204_V1');else if(item.id==='bazhuan')assert.equal(item.ruleVersion,'SANMING_V3_P47_BAZHUAN_HOUR_V1');else if(item.id==='muku')assert.equal(item.ruleVersion,'ZIPING_NLC_P13_14_EXPLICIT_ROOT_PAIRS_V1');else assert.match(item.ruleVersion,/^STARCRAWLER_/);assert(item.supplementaryEvidence?.length);
      assert(!data.specialStars.iching.items.some(hit=>hit.id===item.id&&hit.pillar===({year:'年柱',month:'月柱',day:'日柱',hour:'時柱'}[item.evidence.split(' ')[0].toLowerCase()])),'no invented supplementary teacher reading');
    } else assert.equal(item.ruleVersion, 'REFERENCE_CHART_1974_V1');
  }
  const html = renderToStaticMarkup(React.createElement(component.PillarGrid, { result: data, shenshaCards: true }));
  assert.deepEqual(inspectShenShaDelivery(data, inspectShenShaRow(html)), [], `${birthTime}: API data reaches the original four pillars exactly`);
  assert.deepEqual(inspectShenShaPlacement(html), [], `${birthTime}: results appear directly below the pillars without folding`);
  const remainingCard = renderToStaticMarkup(React.createElement(component.ShenShaCard, { result: data, hidePillarCards: true }));
  const cardHtml = html + remainingCard;
  assert.deepEqual(inspectShenShaCard(data, cardHtml), [], `${birthTime}: all original card content is directly visible in the embedded layout`);
  assert.equal(html.includes('暫未提供'), false);
  const displayed = expected;
  assert.equal(html.includes('天乙貴人'), expected.includes('天乙貴人'), 'Tianyi follows the selected edition');
  assert.equal(html.includes('文昌貴人'), expected.includes('文昌貴人'), 'Wenchang follows the selected edition');
  for (const name of displayed) assert.ok(html.includes(name), `${birthTime}: API data reaches the actual PillarGrid component`);
  if (!expected.length) assert.match(html, /<tr[^>]*><td><\/td><td><\/td><td><\/td><td><\/td><th scope="row">特星神煞<\/th><\/tr>/, 'No-match row stays empty by user display policy');
  assert.equal(html.includes('未命中'), false);
  for (const name of displayed) assert.ok((cardHtml.includes(`>${name}</li>`) || cardHtml.includes(`>${name}</a></li>`)), `${birthTime}: ${name} reaches the special-stars card`);
  if (birthTime === '21:30') {
    fs.mkdirSync('.tmp/dual-chart-ui-qa', { recursive: true });
    fs.writeFileSync('.tmp/dual-chart-ui-qa/live-data.json', JSON.stringify(data, null, 2));
  }
  console.log(`PASS: 1990-01-01 ${birthTime}｜${hour}｜${displayed.join('、') || '顯示空欄'}｜API資料與輸出政策、實際元件一致`);
}
// 太極紫微易經派桃花不加納音條件：甲寅日（大溪水）見卯時，舊袁本納音法不命中，本派命中時柱桃花＋外桃花。
const contrastResponse = await req('/api/dual-chart', { birthDate: '1990-02-18', birthTime: '05:30', gender: 'male', calendarType: 'solar', timezone: 'Asia/Taipei' }, cookie);
assert.equal(contrastResponse.status, 200);
const { data: contrast } = await contrastResponse.json();
assert.equal(contrast.core.pillars.day.ganZhi, '甲寅');
assert.equal(contrast.core.pillars.hour.ganZhi, '丁卯');
assert.ok(contrast.specialStars.byPillar.hour.some(s => s.id === 'taohua'));
assert.ok(contrast.specialStars.byPillar.hour.some(s => s.id === 'waiTaohua'));
assert.deepEqual(contrast.core.shenSha, contrast.bazi.professionalChart.shenSha);
console.log('PASS: 1990-02-18 05:30｜甲寅日丁卯時｜本派桃花不加納音條件，時柱桃花、外桃花命中');
for (const unknown of [{ timeUnknown: true }, { birthHourBranch: 'unknown' }, { birthHourBranch: 'pending' }, { birthTime: '' }]) {
  const response = await req('/api/dual-chart', { birthDate: '1990-01-01', birthTime: '05:30', gender: 'male', calendarType: 'solar', timezone: 'Asia/Taipei', ...unknown }, cookie);
  assert.equal(response.status, 400, 'unknown birth hour cannot create a fabricated chart');
  const payload = await response.json();
  assert.ok(payload.error);
  assert.equal(payload.data, undefined);
}
console.log('PASS: 四種未知／缺少時辰輸入均拒絕產生命盤，不回傳假的神煞');
console.log('PASS: live API and rendered component; browser layout still requires separate visual verification');
