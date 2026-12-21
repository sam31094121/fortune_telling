/** 二十五宮格：全線（五格一組）唯讀層與單一焦點版面守門測試。只讀引擎輸出，不改引擎。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ELEMENTS, generateTwentyFiveGrid, type TwentyFiveGridResult } from '../lib/twenty-five-grid/engine';
import { buildFullLines, summarizeFullLines, FULL_LINE_KINDS } from '../lib/twenty-five-grid/full-lines';
import { buildAsuraThreeThemes } from '../lib/twenty-five-grid/asura-three-themes';
import { resolveSkillScene } from '../lib/skill-hub';

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed += 1; console.log('  ✓ ' + name); };
console.log('天地人二十五宮格 全線（五格一組）');
const DATES = ['1974-06-28', '1974-09-02', '2020-09-02', '2000-02-29', '1900-01-01', '2099-12-31', '2010-10-10', '1989-09-29'];
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

test('共 20 條：5 橫、5 直、5 條左上→右下（含主對角線）、5 條右上→左下（含副對角線）；每條 5 格、座標不重複', () => {
  const L = buildFullLines(generateTwentyFiveGrid('1974-06-28'));
  assert.ok(L);
  assert.equal(L.length, 20);
  for (const { kind } of FULL_LINE_KINDS) assert.equal(L.filter((l) => l.kind === kind).length, 5, kind);
  assert.equal(new Set(L.map((l) => l.id)).size, 20);
  for (const l of L) { assert.equal(l.cells.length, 5); assert.equal(new Set(l.cells.map(([r, c]) => r * 5 + c)).size, 5, l.id); }
  assert.ok(L.some((l) => l.id === 'diagonal-main' && !l.wrapped) && L.some((l) => l.id === 'diagonal-anti' && !l.wrapped));
  assert.equal(L.filter((l) => l.wrapped).length, 8);
});

test('1974-06-28：20 條線逐條由引擎輸出實算——五行各一次、數字與第一排同一組、總和都是 137', () => {
  const g = generateTwentyFiveGrid('1974-06-28'); const L = buildFullLines(g)!;
  const byId = Object.fromEntries(L.map((l) => [l.id, l]));
  assert.deepEqual(byId['row-1'].displays, ['19', '74', '06', '28', '10']);
  assert.equal(byId['row-1'].elements.join(''), '木火土金水');
  assert.deepEqual(byId['column-1'].displays, ['19', '06', '10', '74', '28']);
  assert.equal(byId['column-1'].elements.join(''), '木土水火金');
  assert.deepEqual(byId['diagonal-main'].displays, ['19', '28', '74', '10', '06']);
  assert.deepEqual(byId['diagonal-anti'].displays, ['10', '19', '74', '06', '28']);
  assert.deepEqual(byId['wrap-down-1'].displays, ['74', '10', '06', '19', '28']);
  assert.deepEqual(byId['wrap-up-1'].displays, ['28', '10', '19', '74', '06']);
  for (const l of L) { assert.ok(l.complete, l.id); assert.ok(l.sameNumbers, l.id); assert.equal(l.total, 137, l.id); assert.deepEqual(l.cells.map(([r, c]) => g.matrix[r][c]), l.numbers, l.id); assert.deepEqual(l.cells.map(([r, c]) => g.elements[r][c]), l.elements, l.id); }
});

test('規律（多個日期，含 1974-06-28、1974-09-02、2020-09-02）：20 條線都是完整五行、同一組數字、總和＝共同總和；沿線木火土金水前進的步數：橫 +1、直 +2、↘ +3、↙ +1，同類別固定', () => {
  for (const d of DATES) {
    const g = generateTwentyFiveGrid(d); const L = buildFullLines(g)!; const S = summarizeFullLines(L, g.commonSum);
    assert.equal(S.count, 20, d);
    assert.deepEqual(S.failing, [], d + ' 有不符規律的線');
    assert.ok(S.allComplete && S.allSameNumbers && S.allSameTotal, d);
    assert.deepEqual(S.stepByKind, { row: 1, column: 2, down: 3, up: 1 }, d);
    for (const l of L) assert.deepEqual(l.elements.slice().sort(), [...ELEMENTS].sort(), d + ' ' + l.id);
  }
});

test('現算現驗不是假設：矩陣被改成不符規律時，會被如實標出（不硬湊）；驗證閘門沒過則整層不輸出', () => {
  const g = generateTwentyFiveGrid('1974-06-28');
  const bad = clone(g) as TwentyFiveGridResult; bad.elements[0][1] = '木';
  assert.equal(buildFullLines(bad), null, '元素被改＝驗證閘門不過＝不輸出');
  const unverified = clone(g) as TwentyFiveGridResult; unverified.verified = false;
  assert.equal(buildFullLines(unverified), null);
  assert.equal(buildFullLines(null as unknown as TwentyFiveGridResult), null);
  const L = buildFullLines(g)!; const broken = L.map((l, i) => (i === 0 ? { ...l, elements: ['木', '木', '土', '金', '水'] as typeof l.elements, complete: false } : l));
  assert.ok(summarizeFullLines(broken, g.commonSum).failing.includes('row-1'));
});

test('不改引擎結果：前後深比對相同', () => {
  const g = generateTwentyFiveGrid('2020-09-02'); const before = JSON.stringify(g);
  buildFullLines(g); buildFullLines(g);
  assert.equal(JSON.stringify(g), before);
});

test('版面：宮格卡片有五格一組的線選擇器（預設第一橫線、不需點選就亮出一組）；十二道線與其測試編號不改名；三密碼仍在宮格卡之後', () => {
  const page = readFileSync('app/twenty-five-grid/page.tsx', 'utf8');
  assert.ok(page.includes("useState('row-1')") && page.includes('<LinePatternBar'));
  assert.ok(page.includes("data-testid={'grid25-line-' + l.id}") && page.includes('展開 12 條線加總') && page.includes('收起 12 條線'));
  assert.ok(page.indexOf('<LifeCodesSection') > page.indexOf('data-testid="grid25-result"'));
  const bar = readFileSync('app/twenty-five-grid/LinePatternBar.tsx', 'utf8');
  for (const id of ['grid25-fl-formula', 'grid25-fl-kind-', 'grid25-fl-total']) assert.ok(bar.includes(id), id);
  const css = readFileSync('app/twenty-five-grid/grid25.module.css', 'utf8');
  const block = css.slice(css.indexOf('單一焦點版面'), css.indexOf('生命三密碼：三層'));
  assert.ok(block.length > 500);
  assert.ok(!/animation|@keyframes|filter:\s*blur|drop-shadow/i.test(block), '新版面不加動畫與光暈');
  assert.ok(/prefers-reduced-motion: reduce[^}]*zoneBtn/.test(block), '新增的轉場在減少動態時關閉');
  for (const m of block.matchAll(/box-shadow:([^;]+);/g)) assert.ok(m[1].trim().startsWith('inset'), '只用內陰影，不做外發光：' + m[1]);
});

test('分區收合：其餘分區預設收起；問阿修羅會自動展開並捲到阿修羅區；貫通層 BLOCKED 時整區不出現（不是顯示錯誤字）', () => {
  const page = readFileSync('app/twenty-five-grid/page.tsx', 'utf8');
  assert.ok(/useState\(\{ cycle: false, cross: false, bazi: false, teacher: false, asura: false \}\)/.test(page));
  assert.ok(page.includes('askAsura(') && (page.includes('scrollIntoView') || page.includes('scrollGridIntoView')));
  const zone = readFileSync('app/twenty-five-grid/Zone.tsx', 'utf8');
  assert.ok(zone.includes('inert={!open}') && zone.includes('aria-expanded={open}'));
  assert.ok(/twelve && twelve\.status === 'OK'/.test(page));
  const life = readFileSync('app/twenty-five-grid/LifeCodesSection.tsx', 'utf8');
  assert.ok(life.includes("resolveSkillScene(result, 'life-codes')") && life.includes("hub.status !== 'OK') return null"));
});

test('貫通層接線：頁面不再直接呼叫十二核心／三主題建構函式；三主題的數字記號與直接呼叫逐字相同', () => {
  const page = readFileSync('app/twenty-five-grid/page.tsx', 'utf8');
  assert.ok(!/buildTwentyFiveGridTwelveCore\(|buildAsuraThreeThemes\(/.test(page));
  assert.ok(page.includes("resolveSkillScene(ok.result, 'twelve-core')") && page.includes("resolveSkillScene(ok.result, 'three-themes')"));
  for (const d of DATES) {
    const g = generateTwentyFiveGrid(d);
    const direct = buildAsuraThreeThemes(g); const hub = resolveSkillScene(g, 'three-themes');
    assert.equal(direct.status, 'OK'); assert.equal(hub.status, 'OK');
    if (direct.status !== 'OK' || hub.status !== 'OK') return;
    for (const t of direct.themes) {
      const hl: Array<{ text: string }> = hub.lines.filter((x) => x.tag === t.title);
      assert.deepEqual(hl.map((x) => x.text), t.lines.map((x) => x.text), d + ' ' + t.title);
      assert.equal(/數字 (\d+)/.exec(hl[0].text)?.[1], t.number, d + ' ' + t.title + ' 數字記號');
    }
  }
});

console.log('\n天地人二十五宮格 全線（五格一組）' + passed + ' 項全過');
