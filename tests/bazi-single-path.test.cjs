// 八字單一路徑守門：客戶同一個選擇，不管從哪個入口輸入，四柱與起運必須逐字相同。
// 業主要求 2026-11-30「同一套系統、同一套公式、前後順序一樣，不得跑偏分岔」。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const root = path.resolve(__dirname, '..');
const jiti = require('jiti')(path.join(root, 'package.json'), { interopDefault: true, alias: { '@': root } });
const { createBaziCore, representativeHourTime } = jiti(path.join(root, 'lib/bazi/engine.ts'));
const { analyzeBazi } = jiti(path.join(root, 'lib/bazi-engine.ts'));
const { attachBaziProfessionalCoreV5 } = jiti(path.join(root, 'lib/bazi-professional-result-v5.ts'));
void Module;

const BR = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const KEY = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'];
const sig = (c) => ['year', 'month', 'day', 'hour'].map((k) => (c.pillars[k] === 'UNKNOWN' ? '—' : c.pillars[k].ganZhi)).join('／') + ' 起運 ' + (c.daYunMeta === 'NOT_CALCULATED' ? '—' : [c.daYunMeta.startAgeYears, c.daYunMeta.startAgeMonths, c.daYunMeta.startAgeDays].join('.'));
let checks = 0; const fails = [];

// 表單代表時刻必須與核心同一張表
const form = fs.readFileSync(path.join(root, 'components/UnifiedBirthForm.tsx'), 'utf8');
for (let i = 0; i < 12; i++) {
  const expected = representativeHourTime(BR[i], 'LATE');
  checks += 1; if (!new RegExp(`\\b${KEY[i]}: '${expected}'`).test(form)) fails.push(`表單 ${BR[i]}時代表時刻與核心不一致（核心 ${expected}）`);
}

const people = [['1974-07-02', 'female'], ['1990-05-05', 'male'], ['2024-02-04', 'female'], ['1987-08-12', 'female']];
for (const [birthDate, gender] of people) {
  const slots = BR.map((b, i) => ({ b, key: KEY[i], time: representativeHourTime(b, 'EARLY'), seg: i === 0 ? '早' : '' }));
  slots.push({ b: '子', key: 'zi', time: representativeHourTime('子', 'LATE'), seg: '晚' });
  for (const slot of slots) {
    const base = { gender, birthDate };
    const routes = {};
    // 1 八字頁／分析工作（時辰卡＋代表時刻）
    const input = { name: '測試', birthDate, gender, country: '台灣', city: '台北', birthTime: slot.time, birthHourBranch: slot.key };
    const page = attachBaziProfessionalCoreV5(analyzeBazi(input), input);
    routes['八字頁'] = sig(page.professionalChart.traditionalCore);
    routes['八字頁顯示盤'] = ['year', 'month', 'day', 'hour'].map((k) => page.professionalChart.pillarDetails[k].ganzhi).join('／') + routes['八字頁'].slice(routes['八字頁'].indexOf(' 起運'));
    // 2 只送時間（神煞易經、阿修羅等）
    routes['只送時間'] = sig(createBaziCore({ ...base, birthTimeKnown: true, birthTime: slot.time }));
    // 3 時辰卡＋時間（紅鸞、三核心）
    routes['時辰＋時間'] = sig(createBaziCore({ ...base, birthTimeKnown: true, birthTime: slot.time, traditionalHour: slot.b }));
    // 4 只送時辰（姓名學等；子時未指定早晚時一律早子時）
    if (slot.seg !== '晚') routes['只送時辰'] = sig(createBaziCore({ ...base, birthTimeKnown: true, traditionalHour: slot.b }));
    checks += 1;
    if (new Set(Object.values(routes)).size !== 1) fails.push(`${birthDate} ${gender} ${slot.seg}${slot.b}時 分岔：${JSON.stringify(routes)}`);
  }
}

// 子時早晚必須真的分開，且未指定時要標示
const early = createBaziCore({ gender: 'female', birthDate: '1974-07-02', birthTimeKnown: true, birthTime: '00:30', traditionalHour: '子' });
const late = createBaziCore({ gender: 'female', birthDate: '1974-07-02', birthTimeKnown: true, birthTime: '23:30', traditionalHour: '子' });
const unspecified = createBaziCore({ gender: 'female', birthDate: '1974-07-02', birthTimeKnown: true, traditionalHour: '子' });
assert.notEqual(early.pillars.hour.ganZhi, late.pillars.hour.ganZhi, '早子時與晚子時的時柱不同'); checks += 1;
assert.ok(unspecified.verification.issues.includes('ZI_SEGMENT_UNSPECIFIED') && !early.verification.issues.includes('ZI_SEGMENT_UNSPECIFIED'), '子時未指定早晚要標示'); checks += 1;
assert.equal(late.timePrecision, 'TRADITIONAL_HOUR'); checks += 1;
// 精確時間仍照精確時間
assert.equal(createBaziCore({ gender: 'female', birthDate: '1974-07-02', birthTimeKnown: true, birthTime: '03:07', traditionalHour: '寅' }).timePrecision, 'EXACT_TIME'); checks += 1;
// 八字頁要讓客戶選子時早晚
const baziPage = fs.readFileSync(path.join(root, 'app/bazi/page.tsx'), 'utf8');
assert.ok(/<ZiHourSelect/.test(baziPage) && /needsZiConfirm\(form\)/.test(baziPage), '八字頁必須有子時午夜前後選項且未選不得送出'); checks += 1;

// 所有用共用生日表單的入口都要讓客戶選子時午夜前後
const comp = fs.readFileSync(path.join(root, 'components/ZiHourConfirm.tsx'), 'utf8');
for (const [segment, time] of [['EARLY', '00:30'], ['LATE', '23:30']]) { checks += 1; if (representativeHourTime('子', segment) !== time || !comp.includes(`value="${time}"`)) fails.push('子時元件時刻與核心不一致：' + segment); }
const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]));
for (const f of [...walk('app'), ...walk('components')].filter((f) => f.endsWith('.tsx'))) {
  const src = fs.readFileSync(path.join(root, f), 'utf8');
  if (!/<UnifiedBirthForm\b/.test(src)) continue;
  checks += 1; if (!/<ZiHourSelect\b|子時跨日確認/.test(src)) fails.push('表單缺子時午夜前後選項：' + f);
}
// A4 列印（神煞易經）與八字頁：四柱、起運、大運、流年逐字相同
const { calculateDualChart } = jiti(path.join(root, 'lib/dual-chart.ts'));
const { yearPillarOf, flowYearAt, flowYears } = jiti(path.join(root, 'lib/bazi/engine.ts'));
for (const [birthDate, gender, key, time] of [['1974-06-28', 'male', 'you', '17:30'], ['1987-08-12', 'female', 'chen', '07:30'], ['1974-07-02', 'female', 'zi', '23:30'], ['1974-07-02', 'female', 'zi', '00:30']]) {
  const a4 = calculateDualChart({ birthDate, birthTime: time, birthHourBranch: key, gender, calendarType: 'solar', timezone: 'Asia/Taipei' });
  const input = { name: '測試', birthDate, gender, country: '台灣', city: '台北', birthTime: time, birthHourBranch: key };
  const page = attachBaziProfessionalCoreV5(analyzeBazi(input), input);
  const pageCore = page.professionalChart.traditionalCore;
  checks += 1; if (sig(a4.core) !== sig(pageCore)) fails.push(`A4 與八字頁分岔 ${birthDate} ${time}：${sig(a4.core)} ／ ${sig(pageCore)}`);
  checks += 1; if (JSON.stringify(a4.bazi.luckCycles) !== JSON.stringify(page.luckCycles)) fails.push('A4 大運與八字頁不同 ' + birthDate);
  for (const item of pageCore.annualLuck) { const same = a4.annual.find((x) => x.year === item.year); checks += 1; if (!same || same.ganzhi !== item.ganZhi || same.stemGod !== item.stemTenGod) fails.push(`A4 流年與八字頁不同 ${birthDate} ${item.year}`); }
  checks += 1; if (a4.annual[7].year !== pageCore.annualLuck[0].year) fails.push('A4 中央流年與八字頁當年不同');
}
// 流年公式只有一份：與曆法套件的立春年干支逐年相同
const { Solar } = require('lunar-typescript');
for (let y = 1901; y <= 2100; y++) if (yearPillarOf(y).ganZhi !== Solar.fromYmd(y, 7, 1).getLunar().getYearInGanZhiByLiChun()) fails.push('流年干支與曆法不同 ' + y);
checks += 1;
assert.equal(flowYearAt(2027, 1, 15), 2026); assert.equal(flowYearAt(2026, 2, 5), 2026); assert.equal(flowYears('甲', 2026, 2)[1].ganZhi, '丁未'); checks += 1;
for (const file of [...walkAll('lib'), ...walkAll('app')]) {
  if (file === 'lib/bazi/engine.ts' || !/\.tsx?$/.test(file)) continue;
  const src = fs.readFileSync(path.join(root, file), 'utf8');
  if (/getYearInGanZhiByLiChun|getYearGanByLiChun|\(\s*year\)?\s*-\s*4\)\s*%\s*1[02]/.test(src)) fails.push('流年公式另寫了一份：' + file);
}
checks += 1;
function walkAll(d) { return fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkAll(d + '/' + e.name) : [d + '/' + e.name])); }
console.log(`bazi-single-path: ${checks} checks`);
if (fails.length) { fails.slice(0, 20).forEach((f) => console.error(f)); console.error(`FAIL ${fails.length}`); process.exit(1); }
console.log('PASS');
