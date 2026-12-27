/** 二十五宮格 高端視覺重做（2026-12-17）守門：刻度尺 24～174、第一排來由、三格動線只讀 result、八字延伸代碼白話對照、收合預覽、三密碼連動亮格；lib 不得有任何差異。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { generateTwentyFiveGrid } from '../lib/twenty-five-grid/engine';
import { CODE_FOCUS_CELLS, CODE_FOCUS_LABEL, FIRST_ROW_ORIGINS, GRID25_SUM_MAX, GRID25_SUM_MIN, GRID25_SUM_TICKS, ZONE_PREVIEWS, sumScalePercent } from '../app/twenty-five-grid/visual';
import { BAZI_CODE_LABELS, UNKNOWN_CODE_LABEL, UNKNOWN_REASON_LABEL, baziCodeLabel, gridReasonLabel, plainGridReasons, plainPillarText } from '../app/twenty-five-grid/codeLabels';
import { gridScrollBehavior, scrollGridIntoView } from '../app/twenty-five-grid/scroll';

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed += 1; console.log('  ✓ ' + name); };
console.log('天地人二十五宮格 高端視覺重做');
const read = (f: string) => readFileSync(f, 'utf8');
const page = read('app/twenty-five-grid/page.tsx');
const css = read('app/twenty-five-grid/grid25.module.css');

test('刻度尺：常數 24～174、刻度含 24 與 174，兩端極值與引擎現算一致；比例換算貼齊兩端', () => {
  assert.equal(GRID25_SUM_MIN, 24); assert.equal(GRID25_SUM_MAX, 174);
  assert.deepEqual([...GRID25_SUM_TICKS], [24, 50, 100, 150, 174]);
  assert.equal(generateTwentyFiveGrid('1900-01-01').commonSum, 24);
  assert.equal(generateTwentyFiveGrid('1999-12-29').commonSum, 174);
  assert.equal(sumScalePercent(24), 0); assert.equal(sumScalePercent(174), 100); assert.equal(sumScalePercent(99), 50);
  assert.equal(sumScalePercent(10), 0); assert.equal(sumScalePercent(999), 100);
  const comp = read('app/twenty-five-grid/SumScale.tsx');
  assert.ok(comp.includes('data-testid="grid25-scale"') && comp.includes('GRID25_SUM_TICKS.map'));
  assert.ok(page.includes('<SumScale value={result.commonSum}'), '刻度尺直接讀 result.commonSum');
});

test('刻度尺極值：1900–2027 逐日現算，最小 24、最大 174（不只抽樣）', () => {
  let min = Infinity; let max = -Infinity;
  for (let t = Date.UTC(1900, 0, 1); t <= Date.UTC(2027, 11, 31); t += 86400000) { const g = generateTwentyFiveGrid(new Date(t).toISOString().slice(0, 10)); min = Math.min(min, g.commonSum); max = Math.max(max, g.commonSum); }
  assert.equal(min, GRID25_SUM_MIN); assert.equal(max, GRID25_SUM_MAX);
});

test('第一排五格有來由小字（西元前兩碼、後兩碼、月、日、位數和），標籤列在宮格之前、五欄對齊', () => {
  assert.deepEqual([...FIRST_ROW_ORIGINS], ['西元前兩碼', '後兩碼', '月', '日', '位數和']);
  const comp = read('app/twenty-five-grid/OriginRow.tsx');
  assert.ok(comp.includes('FIRST_ROW_ORIGINS.map') && comp.includes("'grid25-origin-'"));
  assert.ok(page.indexOf('<OriginRow') > 0 && page.indexOf('<OriginRow') < page.indexOf('role="grid"'));
  assert.match(css, /\.originRow\s*\{[^}]*repeat\(5, minmax\(0, 1fr\)\)/);
});

test('三格動線：只用 result.parts／partsSum／fifth／commonSum，不自己加總；三步算式對 8 個日期都成立', () => {
  const comp = read('app/twenty-five-grid/CalcFlow.tsx');
  for (const k of ['result.parts.a', 'result.parts.b', 'result.parts.c', 'result.parts.d', 'result.partsSum', 'result.fifth', 'result.commonSum', 'grid25-flow-1', 'grid25-flow-2', 'grid25-flow-3']) assert.ok(comp.includes(k), k);
  assert.ok(!/reduce\(|Number\(|parseInt|\+=|digitSum/.test(comp), '動線元件不做任何加總');
  assert.ok(page.includes('<CalcFlow result={result} />') && page.indexOf('<CalcFlow') < page.indexOf('算式與版本'), '動線在原「算式與版本」之前，原 details 保留');
  for (const d of ['1979-09-02', '1974-06-28', '1974-09-02', '2020-09-02', '2000-01-01', '1999-12-31', '1900-01-01', '2099-12-31']) {
    const g = generateTwentyFiveGrid(d);
    assert.equal(g.parts.a + g.parts.b + g.parts.c + g.parts.d, g.partsSum, d + ' ①');
    assert.equal(String(g.partsSum).split('').reduce((s, x) => s + Number(x), 0), g.fifth, d + ' ②');
    assert.equal(g.partsSum + g.fifth, g.commonSum, d + ' ③');
  }
  const g = generateTwentyFiveGrid('1979-09-02'); assert.deepEqual([g.partsSum, g.fifth, g.commonSum], [109, 10, 119]);
});

test('八字延伸代碼對照表：涵蓋 NOT_CALCULATED、core.daYun 等；查不到顯示「其他狀態」；頁面不再直接印代碼', () => {
  for (const k of ['NOT_CALCULATED', 'core.daYun', 'flowYears', 'MATCHED', 'NOT_MATCHED', 'CALCULATED', 'PENDING_POOL', 'UNRESOLVED', 'NOT_CALCULATED_FOR_HOUR_ITEMS', 'INSUFFICIENT_DATA', 'RULE_COVERAGE_INCOMPLETE']) assert.ok(BAZI_CODE_LABELS[k], k);
  assert.equal(baziCodeLabel('NOT_CALCULATED').text, '這一項尚未計算');
  assert.equal(baziCodeLabel('core.daYun').text, '大運');
  const u = baziCodeLabel('SOMETHING_NEW'); assert.equal(u.text, UNKNOWN_CODE_LABEL); assert.equal(u.code, 'SOMETHING_NEW'); assert.equal(u.known, false);
  assert.equal(UNKNOWN_CODE_LABEL, '其他狀態');
  for (const v of Object.values(BAZI_CODE_LABELS)) assert.ok(!/[A-Z_]{3,}/.test(v), '白話不得夾代碼：' + v);
  assert.ok(!Object.values(BAZI_CODE_LABELS).some((v) => /已核准|核定/.test(v)), '不自行標核准');
  const ct = read('app/twenty-five-grid/CodeText.tsx'); assert.ok(ct.includes('title={l.code}'), '原代碼保留在 title');
  assert.ok(!page.includes('<span>core.daYun</span>') && !page.includes('>NOT_CALCULATED<') && !page.includes('flowYears（'));
  for (const k of ['bazi.pattern.status', 'bazi.pattern.reasonCode', 'bazi.pattern.sourceStatus', 'bazi.pattern.formationStatus', 'bazi.coreShenShaStatus', 'c.status', 'u.status']) assert.ok(page.includes('<CodeText code={' + k + '} />'), k);
});

test('收合區塊：五區都有一行預覽（新增文字、短句、無阿修羅禁用詞），Zone 只新增 preview 不改既有結構', () => {
  assert.deepEqual(Object.keys(ZONE_PREVIEWS), ['cycle', 'cross', 'bazi', 'teacher', 'asura']);
  for (const [k, v] of Object.entries(ZONE_PREVIEWS)) {
    assert.ok(v.length >= 8 && v.length <= 30, k + ' 一行：' + v);
    assert.ok(page.includes('preview={ZONE_PREVIEWS.' + k + '}'), k);
    for (const w of ['長生', '博士', '歲前', '將前', '十二神', '宮名', '星曜', '干支', '吉', '凶']) assert.ok(!v.includes(w), k + ' 含 ' + w);
  }
  const zone = read('app/twenty-five-grid/Zone.tsx');
  assert.ok(zone.includes('inert={!open}') && zone.includes('aria-expanded={open}') && zone.includes('<span>{title}</span>'));
});

test('亮格與區段捲動：一般模式 smooth，減少動態 instant；入格日期欄仍即時定位，避免飛入動畫期間畫面跟著滑', () => {
  const normal = { matchMedia: (q: string) => ({ matches: false && q.includes('reduce') }) };
  const reduced = { matchMedia: (q: string) => ({ matches: q.includes('prefers-reduced-motion: reduce') }) };
  assert.equal(gridScrollBehavior(normal), 'smooth');
  assert.equal(gridScrollBehavior(reduced), 'instant');
  const calls: Array<{ block?: string; behavior?: string }> = [];
  const el = { scrollIntoView: (opt: { block?: string; behavior?: string }) => { calls.push(opt); } } as unknown as Element;
  scrollGridIntoView(el, 'center', normal);
  scrollGridIntoView(el, 'start', reduced);
  assert.deepEqual(calls, [{ block: 'center', behavior: 'smooth' }, { block: 'start', behavior: 'instant' }]);
  const scroll = read('app/twenty-five-grid/scroll.ts');
  assert.ok(scroll.includes("behavior: gridScrollBehavior") || scroll.includes('behavior: gridScrollBehavior(win)'));
  assert.ok(scroll.includes("prefers-reduced-motion: reduce") && scroll.includes("'smooth'") && scroll.includes("'instant'"));
  assert.ok(page.includes("scrollGridIntoView(codeFocus === 'life' ? scaleRef.current : boardRef.current, 'center')"));
  assert.ok(page.includes("scrollGridIntoView(asuraRef.current, 'start')"));
  assert.ok(page.includes("field.scrollIntoView({ block: 'start', behavior: 'instant' })"), '排盤後日期欄維持即時定位');
  assert.ok(page.includes("dateField.current?.scrollIntoView({ block: 'start', behavior: 'instant' })"), '重播入格維持即時定位');
  const guide = read('app/twenty-five-grid/CodeGuide.tsx');
  assert.ok(guide.includes("scrollGridIntoView(panel.current, 'start')"));
  const flight = read('app/twenty-five-grid/DateFlight.tsx');
  assert.ok(flight.includes('source.getBoundingClientRect()') && flight.includes('hits(c, cr)'), '飛入防重疊仍用量測矩形');
  assert.match(css, /\.codePlay\s*\{[^}]*z-index:\s*1/);
  assert.match(css, /\.codeLink\s*\{[^}]*z-index:\s*2/, '亮格按鈕要能點到，不被整卡播放層蓋住');
});

test('八字神煞柱位英文與計算異常 reasons 改白話；查無對照不露原始代碼', () => {
  assert.equal(plainPillarText('HOUR 支巳'), '時柱 支巳');
  assert.equal(plainPillarText('YEAR 支寅'), '年柱 支寅');
  assert.equal(plainPillarText('MONTH 支申'), '月柱 支申');
  assert.equal(plainPillarText('DAY 支子'), '日柱 支子');
  assert.equal(plainPillarText('日支卯三合局驛馬位巳・HOUR 支巳'), '日支卯三合局驛馬位巳・時柱 支巳');
  assert.ok(!/\bHOUR\b/.test(plainPillarText('HOUR 支寅')));
  assert.equal(gridReasonLabel('MATRIX_SHAPE_NOT_5X5').text, '宮格不是五乘五');
  assert.equal(gridReasonLabel('CELL_OUT_OF_RANGE:r2c3').text, '第二排第三格的數字超出範圍');
  assert.equal(gridReasonLabel('LINE_SUM_MISMATCH:row-1').text, '第一橫線加總不符');
  assert.equal(gridReasonLabel('ROTATION_MISMATCH:row-2').text, '第二排循環移位不符');
  assert.equal(gridReasonLabel('ELEMENT_LINE_NOT_ALL_FIVE:diagonal-main').text, '主對角線未含齊五行');
  const unknown = gridReasonLabel('SOME_NEW_REASON');
  assert.equal(unknown.text, UNKNOWN_REASON_LABEL); assert.equal(unknown.known, false);
  assert.ok(!/[A-Za-z_]{3,}/.test(unknown.text));
  assert.equal(plainGridReasons(['LINE_SUM_MISMATCH:column-5', 'UNKNOWN_ERROR']), '第五直線加總不符、計算沒有完成');
  assert.equal(plainGridReasons(['NOT_A_REAL_CODE']), UNKNOWN_REASON_LABEL);
  assert.ok(page.includes('plainPillarText(x.evidence)') && page.includes('plainGridReasons(view.reasons)'));
  assert.ok(page.includes('>{plainGridReasons(view.reasons)}</code>'), '異常區畫面印白話');
  assert.ok(!page.includes('<code>{view.reasons.join('), '異常區不再直接印原始 reasons');
  assert.ok(!page.includes('{x.rule}・{x.evidence}'), '神煞整句不再直接印柱位英文');
});

test('生命三密碼連動亮格：投胎＝第 1～5 格、幸運＝第 5 格、影響＝刻度尺；亮格效果在宮格與刻度尺，三密碼區塊本身不加動畫', () => {
  assert.deepEqual([...CODE_FOCUS_CELLS.birth], [1, 2, 3, 4, 5]); assert.deepEqual([...CODE_FOCUS_CELLS.lucky], [5]); assert.deepEqual([...CODE_FOCUS_CELLS.life], []);
  assert.ok(CODE_FOCUS_LABEL.birth.includes('投胎出生密碼') && CODE_FOCUS_LABEL.life.includes('影響生命密碼') && CODE_FOCUS_LABEL.lucky.includes('終身幸運密碼'));
  assert.ok(page.includes("lit={codeFocus === 'life'}") && page.includes("s.codeLit") && page.includes("<OriginRow lit={codeFocus === 'birth'} />"));
  const life = read('app/twenty-five-grid/LifeCodesSection.tsx');
  for (const k of ['birth', 'life', 'lucky']) assert.ok(life.includes("link('" + k + "')"), k);
  assert.ok(!/animation|transition/i.test(life));
});

const MARK = '高端視覺重做（2026-12-17）';
test('CSS：新段落定義配色與四層字級變數；不含動畫、外陰影、純白、圖檔；減少動態時關閉過渡；透明度轉場維持 ≥0.6 秒', () => {
  const at = css.indexOf(MARK); assert.ok(at > css.indexOf('生命三密碼：三層'));
  const blk = css.slice(at);
  for (const v of ['--g25-gold:', '--g25-ink:', '--fs-title: 30px', '--fs-section: 18px', '--fs-body: 15px', '--fs-note: 12.5px']) assert.ok(blk.includes(v), v);
  assert.ok(!/animation|@keyframes|box-shadow|drop-shadow|blur|white|#fff\b|url\(/i.test(blk));
  const rm = blk.slice(blk.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  for (const k of ['.scale', '.originRow li', '.codeLit']) assert.ok(rm.includes(k), k);
  for (const m of css.matchAll(/opacity\s+([\d.]+)s/g)) assert.ok(Number(m[1]) >= 0.6, m[0]);
  for (const k of ['.codeLink', '.codeFocusBar button']) assert.match(blk, new RegExp('\\' + k.replace(' ', '\\s+') + '\\s*\\{[^}]*min-height:\\s*44px'), k + ' ≥44px');
});

// 業主 2026-12-21 核定：空白鍵隔開的生日貼上要改 birth-calendar.ts 的貼上解析，這一檔另外檢查只動貼上解析。
// 2026-12-26：首頁只允許新增 0800 盾牌入口；原有 17 張功能卡與主線結構必須與 origin/main 完全相同。
// 排盤 API 只允許拿掉個資紀錄，其餘 app/api 仍不得改。
function homepageWithout0800Entry(src: string) {
  return src
    .replace("import HomeShensha0800Entry from '@/components/HomeShensha0800Entry';\n", '')
    .replace('        <HomeShensha0800Entry />\n', '');
}

test('範圍：lib/、globals.css、tsconfig.json、首頁 app/page.tsx、docs/ 對 origin/main 沒有任何差異（birth-calendar.ts 除外）', () => {
  for (const p of ['lib/ :(exclude)lib/twenty-five-grid/birth-calendar.ts :(exclude)lib/dual-chart-admin-logger.ts :(exclude)lib/dual-chart-auth.ts', 'app/globals.css', 'tsconfig.json', 'docs/', 'app/api/ :(exclude)app/api/dual-chart/route.ts :(exclude)app/api/admin/dual-chart-logs/route.ts']) {
    const out = execSync("git diff --stat origin/main -- '" + p + "'", { encoding: 'utf8' }).trim();
    assert.equal(out, '', p + ' 有差異：' + out);
  }
  const mainHome = execSync('git show origin/main:app/page.tsx', { encoding: 'utf8' });
  const currentHome = readFileSync('app/page.tsx', 'utf8');
  assert.equal(homepageWithout0800Entry(currentHome), mainHome, '首頁除了 0800 盾牌入口外，必須與 origin/main 相同');
  assert.equal((currentHome.match(/home-feature-launch/g) ?? []).length, (mainHome.match(/home-feature-launch/g) ?? []).length, '首頁功能卡數量不得改變');
  assert.ok(currentHome.includes('<HomeShensha0800Entry />'), '首頁要保留 0800 盾牌入口');
  const dualChartApi = readFileSync('app/api/dual-chart/route.ts', 'utf8');
  assert.equal(dualChartApi.includes('recordDualChartAudit'), false, '排盤 API 不得再寫個資紀錄');
  assert.match(dualChartApi, /return reply\(\{ data: result \}, 200, rateLimitHeaders\);/);
  const cal = execSync('git diff --unified=0 origin/main -- lib/twenty-five-grid/birth-calendar.ts', { encoding: 'utf8' });
  const changed = cal.split('\n').filter(l => /^[+-]/.test(l) && !/^(\+\+\+|---)/.test(l));
  for (const l of changed) assert.ok(l.startsWith('+') && /空白鍵|const sp = |if \(sp\) return/.test(l), 'birth-calendar.ts 只能新增空白鍵貼上解析：' + l);
});

console.log('\n' + passed + ' 項通過');
