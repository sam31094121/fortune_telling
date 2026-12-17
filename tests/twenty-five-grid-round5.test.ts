/* 二十五宮格第五輪：八字延伸（唯讀轉接）、老師數學面向、阿修羅分層回應 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateTwentyFiveGrid } from '../lib/twenty-five-grid/engine';
import { buildLifeEvidence, consultationMessages } from '../lib/twenty-five-grid/life-evidence';
import { buildGridMathFacts } from '../lib/twenty-five-grid/math-facts';
import { buildAsuraContext, linesThrough, neighborRelations, type AsuraContext } from '../lib/twenty-five-grid/asura-context';
import { baziExtensionReadiness, baziPathDirect, buildBaziExtension, BAZI_EXTENSION_TITLE } from '../lib/twenty-five-grid/bazi-extension';
import { TWENTY_FIVE_GRID_INTERPRETATION_ENABLED } from '../lib/twenty-five-grid/config';

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed += 1; console.log('  ✓ ' + name); };
console.log('天地人二十五宮格 第五輪');
const SAMPLE = { birthDate: '1990-03-15', birthTime: '10:30', gender: 'male' as const }; // 合成測試資料，非真實客戶
const REF = '2026-12-12';

test('就緒條件：缺時辰／性別／非國曆一律不算、不猜時辰', () => {
  const base = { birthDate: '1990-03-15', calendarType: 'SOLAR', gender: 'MALE', birthTimeKnown: true, birthTime: '10:30' };
  assert.equal(baziExtensionReadiness(base).ok, true);
  const noTime = baziExtensionReadiness({ ...base, birthTimeKnown: false, birthTime: undefined });
  assert.ok(!noTime.ok && 'missing' in noTime && noTime.missing.some((m: string) => m.includes('時辰')));
  assert.ok(!baziExtensionReadiness({ ...base, gender: 'UNSPECIFIED' }).ok);
  assert.ok(!baziExtensionReadiness({ ...base, calendarType: 'LUNAR' }).ok);
  assert.ok(!baziExtensionReadiness(null).ok);
});

let ext: ReturnType<typeof buildBaziExtension>;
test('八字延伸：與 /bazi 分析路徑直接呼叫結果一致（四柱、大運、大運表），相同輸入結果相同', () => {
  ext = buildBaziExtension(SAMPLE, REF);
  assert.equal(ext.state, 'ready');
  if (ext.state !== 'ready') return;
  const direct = baziPathDirect(SAMPLE);
  for (const p of ext.pillars) assert.equal(direct.professionalChart.pillarDetails[p.key]?.ganzhi, p.ganZhi, p.label);
  assert.deepEqual(JSON.parse(JSON.stringify(ext.luckCycles)), JSON.parse(JSON.stringify(direct.luckCycles)));
  const strip = ext.daYun === 'NOT_CALCULATED' ? ext.daYun : ext.daYun.map(({ current, ...d }) => d);
  assert.deepEqual(JSON.parse(JSON.stringify(strip)), JSON.parse(JSON.stringify((direct.professionalChart as unknown as { coreDaYun: unknown }).coreDaYun)));
  assert.equal(JSON.stringify(buildBaziExtension(SAMPLE, REF)), JSON.stringify(ext));
  assert.equal(ext.flowYears.length, 5);
  assert.equal(ext.flowYears.filter((y) => y.current).length, 1);
  assert.equal(ext.title, BAZI_EXTENSION_TITLE);
});

test('八字延伸：原樣帶狀態，不自行標 VERIFIED、不改八字核心', () => {
  const src = readFileSync('lib/twenty-five-grid/bazi-extension.ts', 'utf8') + readFileSync('app/twenty-five-grid/page.tsx', 'utf8');
  assert.ok(!/['"]VERIFIED['"]/.test(src));
  assert.ok(!/from '\.\.\/bazi\/engine'[\s\S]*export function (createBaziCore|computeShenSha)/.test(src));
  assert.equal(TWENTY_FIVE_GRID_INTERPRETATION_ENABLED, false);
  if (ext.state === 'ready') assert.ok(typeof ext.pattern.status === 'string' && ext.pattern.status.length > 0);
});

const g = generateTwentyFiveGrid('1974-09-02');
test('老師數學面向：排列、奇偶、位數和、馬步、列生欄剋、中央 4 線，逐項分類', () => {
  const f = buildGridMathFacts(g);
  const cats = new Set(f.map((x) => x.category));
  for (const c of ['線結構', '奇偶分布', '位數和', '位置對稱', '列欄生剋', '中央格與線']) assert.ok(cats.has(c as never), c);
  assert.ok(f.some((x) => x.text.includes('12 條線中有 12 條')));
  assert.ok(f.some((x) => x.text.includes('馬步')));
  assert.ok(f.some((x) => x.text.includes('都是「相生」')) && f.some((x) => x.text.includes('都是「相剋」')));
  assert.ok(f.some((x) => x.text.includes('同時在 4 條線上')));
  assert.ok(f.some((x) => x.text.includes('奇數 15 格')), '19,74,9,2,5 → 奇數 3 個 × 5');
  assert.ok(!cats.has('八字對照'));
  if (ext.state === 'ready') assert.ok(buildGridMathFacts(g, ext.facts).some((x) => x.category === '八字對照'));
  assert.ok(!/命運必然|一定會|注定|VERIFIED/.test(JSON.stringify(f)));
});

test('阿修羅分層：每個情境只引用已驗證數字，四句看聽心快，出處沿用（缺者待補）', () => {
  const allowed = new Set<number>([...g.matrix.flat(), g.commonSum, 11, 12, 5, 4, 3, 2, 1]);
  for (let i = 1; i <= 25; i++) allowed.add(i);
  const ctxs: AsuraContext[] = [{ kind: 'overview' }, { kind: 'cell', index: 7 }, { kind: 'number', value: 74 }, { kind: 'line', id: 'diagonal-main' }, { kind: 'element', element: '火' }];
  if (ext.state === 'ready') ctxs.push({ kind: 'bazi', facts: ext.facts });
  const titles = new Set<string>();
  for (const c of ctxs) {
    const v = buildAsuraContext(g, c);
    titles.add(v.title);
    assert.deepEqual(v.lines.map((l) => l.mode), ['看', '聽', '心', '快']);
    for (const l of v.lines) { assert.ok(l.basis.length > 0); for (const m of l.text.match(/\d+/g) ?? []) assert.ok(allowed.has(Number(m)), c.kind + ' 引用未驗證數字 ' + m); }
    assert.ok(v.sources.some((s) => s.status === '待補'));
    assert.ok(!/VERIFIED|命運必然|注定/.test(JSON.stringify(v)));
  }
  assert.equal(titles.size, ctxs.length, '各情境回應不同');
  assert.throws(() => buildAsuraContext(g, { kind: 'line', id: 'nope' }));
});

test('五行詳情：相鄰生剋與穿過的線', () => {
  assert.equal(linesThrough(13).length, 4);
  assert.equal(linesThrough(2).length, 2);
  const n = neighborRelations(g, 1);
  assert.deepEqual(n.map((x) => x.dir), ['下', '右']);
  assert.equal(n.find((x) => x.dir === '右')!.relation, '相生');
  assert.equal(n.find((x) => x.dir === '下')!.relation, '相剋');
});

test('頁面：八字層標明來源、缺時辰導向 /bazi、可拖曳傾斜有角度上限與減少動態、鍵盤可操作', () => {
  const page = readFileSync('app/twenty-five-grid/page.tsx', 'utf8');
  assert.ok(page.includes('BAZI_EXTENSION_TITLE') && page.includes('href="/bazi"'));
  assert.ok(/TILT_MAX_DEG = 12/.test(page) && /prefers-reduced-motion/.test(page) && /onKeyDown/.test(page));
  const css = readFileSync('app/twenty-five-grid/grid25.module.css', 'utf8');
  assert.ok(/\.tiltHandle[^}]*touch-action:\s*none/.test(css), '只有把手攔截觸控，頁面仍可捲動');
  assert.ok(!/\.board[^}]*touch-action:\s*none/.test(css) && !/\.grid[^}]*touch-action:\s*none/.test(css));
});

test('三密碼：同人四柱核對後才可引用，來源狀態與既有話術不改', () => {
  const profile = { subjectType: 'SELF', calendarType: 'SOLAR', birthDate: SAMPLE.birthDate, birthTime: SAMPLE.birthTime, birthTimeKnown: true, timePrecision: 'EXACT', gender: 'MALE' };
  const r = baziExtensionReadiness(profile);
  assert.ok(r.ok);
  const grid = generateTwentyFiveGrid(SAMPLE.birthDate);
  const original = JSON.stringify(grid);
  const answer = { input: r.input, value: buildBaziExtension(r.input, REF) };
  const b = answer.value;
  assert.ok(b.state === 'ready' && b.lifeEvidence);
  const view = buildLifeEvidence(grid, profile, r, answer);
  assert.ok(view?.chart);
  for (const p of b.pillars) assert.ok(view.chart.birth.includes(p.label + ' ' + p.ganZhi));
  assert.ok(view.chart.ziwei.includes(b.lifeEvidence.ming));
  assert.ok(view.chart.pattern.includes(b.pattern.sourceStatus));
  assert.ok(view.chart.water.includes('水 ' + b.lifeEvidence.water + ' 字'));
  if (!b.lifeEvidence.gods) assert.ok(view.chart.water.includes('暫時無法取得'));
  assert.deepEqual(view.chart.lines, buildAsuraContext(grid, { kind: 'bazi', facts: b.facts }).lines.slice(0, 2));
  assert.match(view.chart.voiceSource, /八字.json L169–177/);
  assert.equal(JSON.stringify(grid), original);
  assert.equal(JSON.stringify(view).includes(SAMPLE.birthTime), false);
  const other = { ...profile, gender: 'FEMALE', birthTime: '08:00' };
  assert.equal(buildLifeEvidence(grid, other, baziExtensionReadiness(other), answer)?.chart, null);
  assert.equal(buildLifeEvidence(generateTwentyFiveGrid('1974-06-28'), profile, r, answer)?.chart, null);
  assert.equal(buildLifeEvidence(grid, profile, r, { input: r.input, value: { ...b, pillarCheck: { passed: false, mismatches: [] } } })?.chart, null);
  assert.deepEqual(buildLifeEvidence(grid, profile, r, answer), view);
});

test('三密碼：缺時辰只留驗算結果，失敗不補盤', () => {
  const grid = generateTwentyFiveGrid('1974-06-28');
  const p = { subjectType: 'SELF', calendarType: 'SOLAR', birthDate: grid.birthDate, gender: 'FEMALE' };
  const r = baziExtensionReadiness(p);
  const v = buildLifeEvidence(grid, p, r, null);
  assert.ok(v && !v.chart && v.status?.includes('出生時辰'));
  assert.equal(v.codes.lifeCode.value, 137);
  assert.equal(v.codes.luckyCode.display, '10');
  assert.deepEqual(v.arithmetic, buildAsuraContext(grid, { kind: 'line', id: 'row-1' }).lines);
  assert.ok(v.arithmetic[1].text.includes('137'));
  assert.match(v.label, /平台白話解讀/);
  assert.equal(buildLifeEvidence({ ...grid, commonSum: 138 }, p, r, null), null);
});

test('第五格：十句只按驗算水位整值匹配，河圖成土不改水位', () => {
  const titles = ['泉眼・指路','春雨・鼓舞','引水・啟蒙','清泉・點醒','水庫・托底','匯流・牽線','推浪・助陣','灌溉・栽培','水閘・把關','入海・成全'];
  const dates = ['1952-01-28','1953-01-28', ...Array.from({ length: 8 }, (_, i) => '1900-01-0' + (i + 1))];
  const skill = JSON.parse(readFileSync('docs/技能戰鬥檔案/鬼魅阿修羅/二十五宮格第五格.json', 'utf8'));
  assert.equal(skill.entries.length, 10);
  dates.forEach((date, i) => {
    const g = generateTwentyFiveGrid(date);
    const before = JSON.stringify(g);
    const v = buildLifeEvidence(g, null, baziExtensionReadiness(null), null);
    assert.ok(v?.fifthGuide);
    assert.equal(g.fifth, i + 1);
    assert.equal(v.fifthGuide.code, String(i + 1).padStart(2, '0'));
    assert.equal(v.fifthGuide.title, titles[i]);
    assert.ok(!('mapping' in v.fifthGuide) && !('entries' in v.fifthGuide));
    assert.deepEqual(titles.filter(title => JSON.stringify(v.fifthGuide).includes(title)), [titles[i]]);
    assert.equal(v.fifthGuide.text, skill.entries[i].text);
    assert.equal(v.fifthGuide.number, '一二三四五六七八九十'[i] + (i < 5 ? '生' : '成') + '水火木金土水火木金土'[i]);
    assert.equal(v.codes.luckyCode.element, '水');
    assert.match(v.fifthGuide.url, /圖翼卷01#五行生成數解$/);
    assert.match(v.fifthGuide.provenance, /本站引申/);
    assert.equal(JSON.stringify(g), before);
  });
});

test('第五格：換人、11 同尾及其他格、驗算異常、偽造第五格均不借句', () => {
  const read = (g: ReturnType<typeof generateTwentyFiveGrid>) =>
    buildLifeEvidence(g, null, baziExtensionReadiness(null), null)?.fifthGuide ?? null;
  const a = generateTwentyFiveGrid('1974-06-28');
  const first = read(a);
  assert.equal(first?.text, '很多人陪你開頭，他在最後還願意留下來，陪你把事情做完。');
  const b = generateTwentyFiveGrid('1900-01-09');
  assert.equal(b.fifth, 11);
  assert.ok(b.firstRow.includes(1));
  assert.equal(read(b), null);
  assert.equal(read(generateTwentyFiveGrid('1951-01-28')), null);
  assert.equal(read({ ...a, verification: { ...a.verification, ok: false } }), null);
  assert.equal(read({ ...a, verified: false }), null);
  for (const fifth of [0, 1, 11, 20]) {
    assert.equal(read({ ...a, fifth, firstRow: [...a.firstRow.slice(0, 4), fifth] }), null);
  }
  assert.deepEqual(read(a), first);
  assert.equal(TWENTY_FIVE_GRID_INTERPRETATION_ENABLED, false);
});

test('找貴人：兩入口同一問句，當次雙碼、10 專句、02 原句、越界通用問題與官方入口', () => {
  const lookup = (date: string) => buildLifeEvidence(generateTwentyFiveGrid(date), null, baziExtensionReadiness(null), null)?.consultation;
  const a = lookup('1974-06-28'), b = lookup('1953-01-28'), c = lookup('1900-01-09');
  assert.ok(a && b && c);
  assert.equal(a.question, '老師，我的影響生命密碼是137，貴人號碼是10。我現在卡在最後一步，可以從身邊哪些人開始找？');
  assert.ok(a.steps);
  assert.equal(a.steps.prompt, '你還差哪一步？');
  assert.deepEqual(a.steps.choices.map(x => x.label), ['幫我檢查', '陪我決定', '一起完成']);
  assert.equal(a.steps.choices[0].prompt, '上次誰幫你看出遺漏？');
  assert.equal(a.steps.choices[0].request, '我快做完了，你方便幫我看一下有沒有漏掉什麼嗎？');
  assert.match(a.steps.choices[1].request, /決定/);
  assert.match(a.steps.choices[2].request, /做完/);
  assert.equal(a.steps.hint, '從做過同類事情的同事或朋友想起。');
  for (const choice of a.steps.choices) assert.doesNotMatch(choice.request, /老師|密碼|137/);
  assert.equal(b.steps, null);
  assert.equal(c.steps, null);
  assert.deepEqual(a.topics, ['事業', '感情', '財運', '工作', '人際', '生活', '還沒想好']);
  for (const data of [a, b, c]) {
    assert.equal(consultationMessages(data, null, null).teacher, data.question);
    assert.equal(consultationMessages(data, '還沒想好', null).teacher, data.question);
    assert.equal(consultationMessages(data, '未授權', 99).teacher, data.question);
    for (const sheet of data.sheets) {
      for (const item of [sheet.direct, ...sheet.choices]) {
        assert.ok(item.teacher.includes(data.sum) && item.teacher.includes(data.code));
        if (sheet.topic && sheet.topic !== '還沒想好') assert.ok(item.teacher.includes(sheet.topic));
        assert.doesNotMatch(item.teacher, /\d{4}-|姓名|電話|https:/);
        if (!data.title) assert.ok(!item.teacher.includes('貴人號碼'));
      }
    }
    for (const topic of data.topics.slice(0, -1)) {
      const choices = data.steps?.choices ?? data.genericChoices;
      choices.forEach((item, i) => {
        const msg = consultationMessages(data, topic, i);
        assert.ok(msg.person);
        assert.ok(msg.person.includes(topic) && msg.person.endsWith(item.request));
        assert.ok(msg.teacher.includes(topic) && msg.teacher.includes(item.label));
        assert.doesNotMatch(msg.person, /密碼|老師/);
        if (data !== a) assert.doesNotMatch(msg.person + msg.teacher, /最後一步|入海/);
      });
    }
  }
  assert.match(lookup('1900-01-08')!.question, /是38，貴人號碼是10/);
  assert.equal(b.guide, '你想試又怕失敗，他說「我陪你試一次」。');
  assert.equal(b.question, '老師，我的影響生命密碼是103，貴人號碼是02。可以從身邊哪些人開始找？');
  assert.equal(c.guide, undefined);
  assert.equal(c.question, '可以從身邊哪些人開始找？');
  assert.equal(c.code, '11');
  assert.deepEqual(lookup('1974-06-28'), a);
  assert.equal(a.contactUrl, 'https://line.me/R/ti/p/@497lembe');
  assert.ok(readFileSync('app/page.tsx','utf8').includes("lineFriendHref = '" + a.contactUrl + "'"));
  for (const file of ['CodeGuide', 'LifeCodesSection']) {
    assert.ok(readFileSync('app/twenty-five-grid/' + file + '.tsx','utf8').includes('<AskTeacher data={evidence.consultation}'));
  }
  const invalid = { ...generateTwentyFiveGrid('1974-06-28'), verified: false };
  assert.equal(buildLifeEvidence(invalid, null, baziExtensionReadiness(null), null), null);
});

test('三位格式只給影響生命密碼號碼欄，十二線和、白話、問句與第五格保留原值', () => {
  for (const [date, total, label] of [
    ['1926-01-28', 85, '085'], ['1947-01-28', 109, '109'], ['1974-06-28', 137, '137'], ['1900-01-08', 38, '038'],
  ] as const) {
    const grid = generateTwentyFiveGrid(date);
    const view = buildLifeEvidence(grid, null, baziExtensionReadiness(null), null);
    assert.ok(view?.consultation);
    assert.equal(view.codes.lifeCode.numberLabel, label);
    assert.equal(view.consultation.numberLabel, label);
    assert.equal(view.consultation.sum, String(total));
    assert.equal(view.codes.lifeCode.value, total);
    assert.equal(view.codes.luckyCode.display, String(grid.fifth).padStart(2, '0'));
    assert.equal(grid.lineSums.length, 12);
    assert.ok(grid.lineSums.every(line => line.total === total && line.values.reduce((a,b) => a+b,0) === total));
    assert.ok(view.codes.calc.total.endsWith('＝' + total));
    if (total < 100) {
      assert.ok(!JSON.stringify(view.arithmetic).includes(label));
      for (const topic of view.consultation.topics) {
        const msg = consultationMessages(view.consultation, topic, 0);
        assert.ok(!msg.teacher.includes(label));
        if (view.fifthGuide) assert.ok(msg.teacher.includes(String(total)));
      }
    }
  }
});

console.log('\n天地人二十五宮格 第五輪 ' + passed + ' 項全過');
