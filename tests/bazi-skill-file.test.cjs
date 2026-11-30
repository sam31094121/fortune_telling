// 八字技能檔自身一致性守門（業主 2026-11-26）：技能檔寫的東西必須都是真的。
//   1. 技能檔列出的 relatedFiles、engine.entry、來源登記檔都真的存在
//   2. verification.tests 裡每個 npm 指令都真的存在於 package.json
//   3. 鐵律「四柱只能走 lib/bazi/engine.ts」：引擎以外直接呼叫曆法套件算干支的檔案，必須在白名單內（新增一個就會被擋下來）
//   4. 技能檔登記的本派三項取法，程式裡都找得到對應入口
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const skill = JSON.parse(read('docs/技能戰鬥檔案/八字/八字.json'));
const pkg = JSON.parse(read('package.json'));
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks += 1; };

for (const f of [...skill.relatedFiles, skill.engine.entry, skill.sourceRegistry, skill.newbieDoc, skill.sourceGovernance, skill.sourceGate, skill.integration]) {
  ok(fs.existsSync(path.join(root, f)), `技能檔指到不存在的檔案：${f}`);
}
for (const t of skill.verification.tests) {
  const m = /^npm run ([\w:.-]+)/.exec(t.script);
  ok(m && pkg.scripts[m[1]], `技能檔列的測試指令不存在：${t.script}`);
}
const ia = skill.verification.independentAudit;
ok(ia && /^npm run ([\w:.-]+)/.test(ia.script) && pkg.scripts[/^npm run ([\w:.-]+)/.exec(ia.script)[1]], '獨立審查指令必須存在');

// 3. 干支推算白名單（引擎以外）
const ALLOWED = new Set([
  'lib/bazi/engine.ts',
  'lib/dual-chart.ts',                       // 流年干支（立春界）
  'lib/server/ghost-asura-display.ts',       // 阿修羅流年干支輔助
  'lib/ghost-asura-flow-year-engine.ts',     // 阿修羅流年引擎自帶年序
]);
const PATTERN = /getYearInGanZhi|getMonthInGanZhi|getDayInGanZhi|getTimeInGanZhi|getEightChar\b|getYearGan|getDayGan/;
const hits = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(rel);
    else if (/\.(ts|tsx)$/.test(e.name) && PATTERN.test(read(rel))) hits.push(rel);
  }
};
for (const d of ['lib', 'app', 'components', 'features']) if (fs.existsSync(path.join(root, d))) walk(d);
const stray = hits.filter((f) => !ALLOWED.has(f) && !/opencc|zh-hans/.test(f));
ok(stray.length === 0, `引擎以外有人另算干支（鐵律：四柱只能走 createBaziCore）：${stray.join('、')}`);

// 4. 本派三項取法都有對應入口
const methods = skill.localMethods?.items ?? [];
// 技能登記與正式運算的參數一致；技術一致不會升級來源核定狀態。
const jiti = require('jiti')(path.join(root, 'package.json'), { interopDefault: true });
const { BAZI_STRENGTH_METHOD } = jiti(path.join(root, 'lib/bazi/engine.ts'));
assert.deepEqual(methods[0].parameters, BAZI_STRENGTH_METHOD, '旺衰技能參數不得與正式後端漂移');
checks += 1;
ok(methods.length >= 3, '技能檔要登記本派三項固定取法');
ok(/partyShare/.test(read('lib/bazi/engine.ts')), '旺衰同黨占比法：engine.ts 要有 partyShare');
ok(/exposedStems/.test(read('lib/bazi-engine.ts')), '格局透干取格：bazi-engine.ts 要有 exposedStems');
ok(/export function annualTwelveAt/.test(read('lib/dual-chart-iching-shensha.ts')), '流年神煞：要有 annualTwelveAt');
// 5. 工程公式規格（業主提供，NOT_COMPLETED）
const spec = skill.engineeringSpec;
ok(spec && fs.existsSync(path.join(root, spec.file)), '工程公式規格檔必須存在');
ok(spec.status === 'NOT_COMPLETED', '未完成真實核對與手機實測前，狀態必須維持 NOT_COMPLETED');
const specText = read(spec.file);
for (const h of ['一、範圍','二、執行流程','三、排盤核心','四、專業引擎','五、結果結構','六、資料與隔離','七、真實驗證','八、Golden Test','九、遷移','十、手機驗收','十一、品質門檻']) ok(specText.includes('## ' + h), '工程公式缺章節：' + h);
ok(/先算準 → 再核對 → 再解盤 → 再說故事/.test(specText), '工程公式最終指令不得遺失');
// 6. 不存在的日期必須明確報錯，不得悄悄排盤
const { createBaziCore: coreForDates } = jiti(path.join(root, 'lib/bazi/engine.ts'));
const bad = (input) => { try { coreForDates({ gender: 'male', birthTimeKnown: true, birthTime: '10:00', ...input }); return false; } catch (e) { return /^BAZI_INPUT_INVALID_DATE/.test(e.message); } };
for (const d of ['2023-02-30', '2023-02-29', '2023-04-31', '1900-02-29', '2024-13-01', '2024-00-10', '2024-05-00']) ok(bad({ birthDate: d }), '不存在的國曆日期必須報 BAZI_INPUT_INVALID_DATE：' + d);
ok(bad({ birthDate: '2023-06-30', calendarType: 'LUNAR' }), '不存在的農曆日期必須報 BAZI_INPUT_INVALID_DATE');
for (const d of ['2024-02-29', '2000-02-29', '2023-12-31']) ok(!bad({ birthDate: d }), '存在的日期不得被誤擋：' + d);
ok(pkg.scripts['test:bazi-golden-50'] && fs.existsSync(path.join(root, 'tests/bazi-golden-50.test.cjs')), 'Golden 50 測試必須存在並有 npm 指令');
ok(/test:bazi-golden-50/.test(read('scripts/hooks/pre-push')), 'Golden 50 必須在推送閘');
ok(skill.verification.golden50 && skill.engineeringSpec.progress.notDone.length > 0, '技能檔必須誠實列出未完成項（手機實測等）');
ok(skill.engineeringSpec.auditReport && fs.existsSync(path.join(root, skill.engineeringSpec.auditReport)), '盤點報告必須存在');
ok(/NOT_COMPLETED/.test(read(skill.engineeringSpec.auditReport)) && /NEEDS_VERIFICATION/.test(read(skill.engineeringSpec.auditReport)), '盤點報告必須誠實標示未完成與待核對');
// 7. 時辰範圍不得冒充精確分鐘（後端決定顯示，前端照印）
const { analyzeBazi } = jiti(path.join(root, 'lib/bazi-engine.ts'));
const baseIn = { name: '測試', birthDate: '1974-07-02', gender: 'female', country: '台灣', city: '台北' };
const calOf = (i) => analyzeBazi({ ...baseIn, ...i }).professionalChart.calendar;
ok(calOf({ birthTime: '03:30', birthHourBranch: '寅', traditionalHour: '寅' }).birthTimeDisplay === '03:00-04:59', '只知道時辰（寅時）必須顯示時辰範圍，不得顯示成 03:30');
ok(calOf({ birthTime: '03:30', birthHourBranch: '寅', traditionalHour: '寅' }).inputPrecision === 'TRADITIONAL_HOUR', '時辰卡精度必須是 TRADITIONAL_HOUR');
ok(calOf({ birthTime: '03:30' }).birthTimeDisplay === '03:30' && calOf({ birthTime: '03:30' }).inputPrecision === 'EXACT_TIME', '精確時間照實顯示分鐘');
ok(calOf({ birthTime: '12:00', timeUnknown: true }).birthTimeDisplay === '時辰未提供', '未知時辰顯示時辰未提供');
// 8. 每次運算要記錄節氣來源與換界規則
const rec = jiti(path.join(root, 'lib/bazi/engine.ts')).createBaziCore({ gender: 'male', birthDate: '2024-02-04', birthTimeKnown: true, birthTime: '16:28' }).record;
ok(rec.solarTermSource === 'lunar-typescript@' + require(path.join(root, 'node_modules/lunar-typescript/package.json')).version, '節氣來源版本必須等於實際安裝版本');
for (const k of ['solarTermTimestamp', 'timezone', 'yearBoundaryRule', 'dayBoundaryRule', 'timeCorrectionMode', 'ruleSetVersion']) ok(typeof rec[k] === 'string' && rec[k].length > 0, '紀錄缺欄位：' + k);
ok(/^2024-02-04 16:2/.test(rec.solarTermTimestamp), '立春後一分鐘的節氣時刻應為當日立春：' + rec.solarTermTimestamp);
// 9. 八字核心與管線不得接 AI 模型（四柱、十神只能由確定性程式算）
for (const f of ['lib/bazi/engine.ts', 'lib/bazi-engine.ts', 'lib/bazi-professional-result-v5.ts', 'lib/bazi-detail.ts', 'lib/analysis-job-runner.ts', 'app/api/bazi/route.ts']) ok(!/@google\/genai|@anthropic-ai|from 'openai'|generateContent\(/.test(read(f)), '八字管線不得呼叫 AI 模型：' + f);
// 10. 八字流程不得補假時間（12:00）
for (const f of ['lib/analysis-job-runner.ts', 'app/api/bazi/route.ts']) {
  const src = read(f); const bazi = f.includes('runner') ? src.slice(src.indexOf('function normalizeBaziInput'), src.indexOf('async function withJobTimeout')) : src;
  ok(bazi.length > 100 && !/['"]12:00['"]/.test(bazi), '八字輸入不得補 12:00：' + f);
}
const { attachBaziProfessionalCoreV5 } = jiti(path.join(root, 'lib/bazi-professional-result-v5.ts'));
const full = (i) => { const input = { ...baseIn, ...i }; return attachBaziProfessionalCoreV5(analyzeBazi(input), input); };
const unknown = full({ birthTime: '', timeUnknown: true, birthTimeKnown: false });
ok(unknown.professionalChart.chartMode === 'PARTIAL_BAZI' && unknown.professionalChart.calendar.birthTime === '時辰未提供' && !JSON.stringify(unknown.input).includes('12:00'), '未知時辰：三柱、顯示時辰未提供、輸入紀錄沒有 12:00');
const hourCard = full({ birthTime: '', birthHourBranch: '寅', traditionalHour: '寅' });
ok(hourCard.professionalChart.chartMode === 'FULL_BAZI' && hourCard.professionalChart.calendar.birthTimeDisplay === '03:00-04:59', '只給時辰（沒有分鐘）仍可排完整四柱');
let rejected = false; try { full({ birthTime: '' }); } catch { rejected = true; }
ok(rejected, '沒說未知、也沒有時間或時辰：必須拒絕，不得默默補時間');
// 11. 唯一規則版本 BaziRuleSet：核心實際取用、各處登記一致
const mod = jiti(path.join(root, 'lib/bazi/engine.ts'));
const RS = mod.BAZI_RULE_SET;
for (const k of ['yearBoundary', 'monthBoundary', 'dayBoundary', 'hourBoundary', 'timezone', 'solarTimeCorrection', 'hiddenStemRules', 'tenGodRules', 'strengthRules', 'patternRules', 'luckDirectionRules', 'luckStartRules', 'annualRules', 'shenShaRules', 'solarTermSource']) ok(RS[k], 'BaziRuleSet 缺項目：' + k);
ok(RS.id === mod.BAZI_ENGINE.ruleSet && RS.dayBoundary.rule === mod.BAZI_ENGINE.lateZiRule && RS.yearBoundary.rule === mod.BAZI_ENGINE.yearBoundary, '引擎標示必須來自 BaziRuleSet');
ok(RS.strengthRules === mod.BAZI_STRENGTH_METHOD && Object.isFrozen(RS), '旺衰門檻同一份且規則物件凍結');
ok(new RegExp("DUAL_SHENSHA_VERSION = '" + RS.shenShaRules.version + "'").test(read(RS.shenShaRules.module)), '神煞版本必須與神煞模組一致');
const engineSrc = read('lib/bazi/engine.ts');
ok(!/setSect\(\d/.test(engineSrc) && !/getYun\([^)]*,\s*\d\)/.test(engineSrc) && !/pushHidden\([^)]*,\s*[\d.]+\)/.test(engineSrc), '核心不得另寫規則數字，必須取自 BaziRuleSet');
const engineFiles = ['lib', 'app'].flatMap(function walk(d) { return fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name])); });
ok(engineFiles.filter((f) => /\.tsx?$/.test(f) && f !== 'lib/bazi/engine.ts' && /BAZI_RULE_SET\s*=/.test(read(f))).length === 0, '規則版本只能定義一份');
const kid = mod.createBaziCore({ gender: 'male', birthDate: '1990-05-05', birthTimeKnown: true, birthTime: '12:00' });
ok(kid.record.ruleSetVersion === RS.id && kid.pillars.month.hiddenStems[0].weight === RS.hiddenStemRules.weights.primary, '排盤結果取用 BaziRuleSet');
console.log(`bazi-skill-file: ${checks} checks passed`);
