/* 二十五宮格第五輪：八字延伸（唯讀轉接）、老師數學面向、阿修羅分層回應 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateTwentyFiveGrid } from '../lib/twenty-five-grid/engine';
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

console.log('\n天地人二十五宮格 第五輪 ' + passed + ' 項全過');
