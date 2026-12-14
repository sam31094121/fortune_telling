/** 二十五宮格 視覺層微調＋方位名稱：20 組方位名稱／座標／五行／總和守門，以及 CSS 動效與範圍守門。只讀引擎與 full-lines 輸出，不改它們。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateTwentyFiveGrid } from '../lib/twenty-five-grid/engine';
import { buildFullLines } from '../lib/twenty-five-grid/full-lines';
import { COMPASS, lineDirectionName, lineDirectionShort } from '../app/twenty-five-grid/directions';

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed += 1; console.log('  ✓ ' + name); };
console.log('天地人二十五宮格 視覺層微調＋方位');

const EXPECT: Record<string, string> = {
  'row-1': '上五格（北）', 'row-2': '橫第二列', 'row-3': '橫第三列', 'row-4': '橫第四列', 'row-5': '下五格（南）',
  'column-1': '左五格（西）', 'column-2': '直第二行', 'column-3': '直第三行', 'column-4': '直第四行', 'column-5': '右五格（東）',
  'diagonal-main': '主對角線五格（西北→東南）', 'wrap-down-1': '西北→東南 折一', 'wrap-down-2': '西北→東南 折二', 'wrap-down-3': '西北→東南 折三', 'wrap-down-4': '西北→東南 折四',
  'diagonal-anti': '反對角線五格（東北→西南）', 'wrap-up-1': '東北→西南 折一', 'wrap-up-2': '東北→西南 折二', 'wrap-up-3': '東北→西南 折三', 'wrap-up-4': '東北→西南 折四',
};
/** 獨立推算每組應有的五格座標（不呼叫 full-lines 的 spec）：上北下南左西右東。 */
function expectedCells(id: string): Array<[number, number]> {
  const I = [0, 1, 2, 3, 4];
  let m = /^row-(\d)$/.exec(id); if (m) return I.map((c) => [Number(m![1]) - 1, c]);
  m = /^column-(\d)$/.exec(id); if (m) return I.map((r) => [r, Number(m![1]) - 1]);
  if (id === 'diagonal-main') return I.map((i) => [i, i]);
  if (id === 'diagonal-anti') return I.map((i) => [i, 4 - i]);
  m = /^wrap-down-(\d)$/.exec(id); if (m) return I.map((i) => [i, (i + Number(m![1])) % 5]);
  m = /^wrap-up-(\d)$/.exec(id); if (m) return I.map((i) => [i, (((4 - i - Number(m![1])) % 5) + 5) % 5]);
  throw new Error('unknown id ' + id);
}
const DATES = ['1974-06-28', '1974-09-02', '2020-09-02', '2000-02-29', '1900-01-01', '2099-12-31', '2010-10-10', '1989-09-29'];

test('20 組方位名稱逐一正確（上北下南左西右東；中間三列／三行；兩種斜線與各四條折線），且名稱不重複', () => {
  const L = buildFullLines(generateTwentyFiveGrid('1974-06-28'))!;
  assert.equal(L.length, 20);
  assert.equal(Object.keys(EXPECT).length, 20);
  for (const l of L) assert.equal(lineDirectionName(l), EXPECT[l.id], l.id);
  assert.equal(new Set(L.map((l) => lineDirectionName(l))).size, 20);
});

test('每組的五格座標與方位對應：第一列＝上（北）、第五列＝下（南）、第一行＝左（西）、第五行＝右（東）、斜線依序', () => {
  const L = buildFullLines(generateTwentyFiveGrid('1974-06-28'))!;
  for (const l of L) assert.deepEqual(l.cells.map(([r, c]) => [r, c]), expectedCells(l.id), l.id);
  const by = Object.fromEntries(L.map((l) => [l.id, l]));
  assert.ok(by['row-1'].cells.every(([r]) => r === 0) && lineDirectionName(by['row-1'])!.includes('北'));
  assert.ok(by['row-5'].cells.every(([r]) => r === 4) && lineDirectionName(by['row-5'])!.includes('南'));
  assert.ok(by['column-1'].cells.every(([, c]) => c === 0) && lineDirectionName(by['column-1'])!.includes('西'));
  assert.ok(by['column-5'].cells.every(([, c]) => c === 4) && lineDirectionName(by['column-5'])!.includes('東'));
});

test('8 個日期 × 20 組：每組五行齊全、數字同一組、總和＝引擎的共同總和（現算，1974-06-28＝137）', () => {
  for (const d of DATES) {
    const g = generateTwentyFiveGrid(d); const L = buildFullLines(g)!;
    assert.ok(L && L.length === 20, d);
    for (const l of L) { assert.ok(l.complete, d + ' ' + l.id + ' 五行'); assert.ok(l.sameNumbers, d + ' ' + l.id); assert.equal(l.total, g.commonSum, d + ' ' + l.id); assert.equal(new Set(l.elements).size, 5); }
  }
  assert.equal(generateTwentyFiveGrid('1974-06-28').commonSum, 137);
});

test('方位羅盤六個快捷各自指到正確的一組（北、南、西、東、西北↘東南、東北↙西南），且都找得到那條線', () => {
  const L = buildFullLines(generateTwentyFiveGrid('1974-06-28'))!;
  const want: Record<string, string> = { north: '上五格（北）', south: '下五格（南）', west: '左五格（西）', east: '右五格（東）', nwse: '主對角線五格（西北→東南）', nesw: '反對角線五格（東北→西南）' };
  assert.equal(COMPASS.length, 6);
  for (const c of COMPASS) { const l = L.find((x) => x.id === c.id); assert.ok(l, c.key); assert.equal(lineDirectionName(l!), want[c.key], c.key); }
  assert.equal(new Set(COMPASS.map((c) => c.id)).size, 6);
});

test('20 組都能直接點：每一組都有選擇器按鈕（方向分頁＋一～五），且小字方位與名稱一致', () => {
  const L = buildFullLines(generateTwentyFiveGrid('1974-06-28'))!;
  const src = readFileSync('app/twenty-five-grid/LinePatternBar.tsx', 'utf8');
  assert.ok(src.includes("data-testid={'grid25-fl-' + l.id}") && src.includes('onClick={() => onSelect(l.id)}'));
  for (const kind of ['row', 'column', 'down', 'up']) assert.equal(L.filter((l) => l.kind === kind).length, 5);
  assert.deepEqual(L.filter((l) => l.kind === 'row').map(lineDirectionShort), ['北', '第二列', '第三列', '第四列', '南']);
  assert.deepEqual(L.filter((l) => l.kind === 'column').map(lineDirectionShort), ['西', '第二行', '第三行', '第四行', '東']);
  assert.deepEqual(L.filter((l) => l.kind === 'down').map(lineDirectionShort), ['西北', '↘', '↘', '↘', '↘']);
  assert.deepEqual(L.filter((l) => l.kind === 'up').map(lineDirectionShort), ['東北', '↙', '↙', '↙', '↙']);
  assert.ok(src.includes('grid25-compass-') && src.includes('grid25-fl-dir'));
});

test('既有分頁與選擇器文字、無障礙名稱、測試代號都還在（只新增）', () => {
  const src = readFileSync('app/twenty-five-grid/LinePatternBar.tsx', 'utf8');
  for (const k of ['五格一組的線：選方向', '第幾條', "'grid25-fl-kind-'", 'grid25-fl-formula', 'grid25-fl-total', 'grid25-fl-cap', '五行齊全 ✓', '五行不全', 'CHIP[l.kind][l.slot]']) assert.ok(src.includes(k), k);
});

const css = readFileSync('app/twenty-five-grid/grid25.module.css', 'utf8');
const MARK = '視覺層微調（2026-12-14）';
const layoutAt = css.indexOf('/* 單一焦點版面');
const codesAt = css.indexOf('/* 生命三密碼：三層');
assert.ok(css.indexOf(MARK) > 0 && css.indexOf(MARK) < layoutAt && layoutAt < codesAt, '微調段放在單一焦點版面段之前，兩段既有守門範圍不被污染');
const block = css.slice(css.indexOf(MARK), layoutAt);
const layoutBlock = css.slice(layoutAt, codesAt);
const codesBlock = css.slice(codesAt);
const dur = (s: string) => Number(s.replace('s', ''));

test('CSS：有視覺層微調段；高亮（邊框、陰影、位移、顏色）過渡 0.2 秒（在 150–250ms 內）、收合高度 0.36 秒；格子、按鈕、羅盤、收合都有 transition；透明度轉場一律 ≥0.6 秒（既有護眼規格）', () => {
  assert.ok(css.includes(MARK));
  const soft = /--soft:\s*([\d.]+s)/.exec(block)![1]; assert.ok(dur(soft) >= 0.15 && dur(soft) <= 0.25, soft);
  const slow = /--slow:\s*([\d.]+s)/.exec(block)![1]; assert.ok(dur(slow) >= 0.25 && dur(slow) <= 0.5, slow);
  assert.match(block, /\.cell\s*\{[^}]*transition:[^}]*var\(--soft\)/);
  for (const k of ['.flKinds button', '.flChips button']) assert.ok(new RegExp('\\' + k.replace(/ /g, '\\s+') + '\\s*\\{[^}]*transition:[^}]*var\\(--soft\\)').test(layoutBlock), k + ' 過渡 0.2 秒');
  assert.match(block, /\.fold\s*\{[^}]*transition:[^}]*grid-template-rows[^}]*opacity/);
  assert.match(block, /\.compass button\s*\{[^}]*transition:/);
  assert.match(block, /\.traceLine\s*\{[^}]*animation:\s*g25lineIn 0\.22s/);
  for (const m of block.matchAll(/opacity\s+([\d.]+)s/g)) assert.ok(Number(m[1]) >= 0.6, '透明度轉場過快 ' + m[0]);
  for (const m of block.matchAll(/animation:\s*g25pick\s+([\d.]+)s/g)) assert.ok(Number(m[1]) >= 0.6, '淡入過快 ' + m[0]);
  assert.match(block, /::details-content[^}]*block-size/);
});

test('CSS：prefers-reduced-motion 規則涵蓋這一輪新增的所有過渡與動畫', () => {
  const rm = block.slice(block.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  for (const k of ['.cell', '.fold', '.compass button', '.flChips button', '.traceLine', '.flFormula', '.flDir', '::details-content']) assert.ok(rm.includes(k), k);
  assert.match(rm, /transition:\s*none/); assert.match(rm, /animation:\s*none/);
});

test('CSS 護眼：新增段沒有無限動畫、沒有整圈外發光、沒有圖檔、選線描線不用透明度、算式淡入起點 ≥0.6 且 ≥0.6 秒', () => {
  assert.ok(!/infinite/.test(block));
  assert.ok(!/url\(/.test(block));
  for (const m of block.matchAll(/box-shadow:([^;]*);/g)) for (const layer of m[1].split(/,(?![^(]*\))/)) { const L = layer.trim(); if (L.startsWith('inset')) continue; assert.ok(!/^0 0 [1-9]/.test(L), '不做整圈外發光：' + L); }
  assert.ok(!/#fff(fff)?\b|rgb\(255, ?255, ?255\)/i.test(block), '不用純白');
  assert.match(block, /@keyframes g25pick \{ from \{ opacity: 0\.6; \}/);
  const names = [...block.matchAll(/@keyframes (\w+)/g)].map((m) => m[1]); assert.deepEqual(names, ['g25lineIn', 'g25pick']);
});

test('CSS 點擊範圍：羅盤按鈕與選擇器 ≥44px；羅盤用三欄、可收縮（不橫向溢出）', () => {
  assert.match(block, /\.compass button\s*\{[^}]*min-height:\s*44px[^}]*min-width:\s*44px/);
  assert.match(layoutBlock, /\.flChips button\s*\{[^}]*min-height:\s*48px/);
  assert.match(block, /\.compass\s*\{[^}]*repeat\(3, minmax\(0, 1fr\)\)/);
});

test('這一輪新增的 CSS 類別都有被 TSX 用到（沒有死碼）', () => {
  const tsx = ['page.tsx', 'LinePatternBar.tsx', 'Zone.tsx', 'LifeCodesSection.tsx'].map((f) => readFileSync('app/twenty-five-grid/' + f, 'utf8')).join('\n');
  const used = new Set([...tsx.matchAll(/\bs\.(\w+)/g)].map((m) => m[1]));
  for (const c of COMPASS) used.add('compass_' + c.key);
  const defined = new Set([...block.matchAll(/\.([A-Za-z_][\w]*)/g)].map((m) => m[1]).filter((n) => !/^\d/.test(n)));
  assert.ok(!/animation|@keyframes|box-shadow|#fff\b|white/i.test(codesBlock.replace(/\/\*[\s\S]*?\*\//g, '')), '三密碼段維持靜態、無陰影發光');
  const orphan = ['compass', 'compassMid', 'flDir'].filter((n) => !used.has(n)); assert.deepEqual(orphan, []);
  for (const n of [...defined]) assert.ok(used.has(n) || css.slice(0, css.indexOf(MARK)).includes('.' + n), '新增段類別未被使用：' + n);
});

test('範圍：全站樣式 globals.css 不含這一輪的任何東西；引擎／技能檔沒被這支測試以外的方式引用新方位', () => {
  const g = readFileSync('app/globals.css', 'utf8');
  for (const k of ['g25lineIn', 'g25pick', 'compass', '視覺層微調']) assert.ok(!g.includes(k), k);
  const full = readFileSync('lib/twenty-five-grid/full-lines.ts', 'utf8');
  assert.ok(!full.includes('北') && !full.includes('西北'), 'full-lines.ts 不放方位名稱（方位在頁面層）');
});

console.log('\n' + passed + ' 項通過');
