/** 二十五宮格：生命三密碼顯示區（只讀引擎輸出，不新增公式）守門測試 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateTwentyFiveGrid, pad2, type TwentyFiveGridResult } from '../lib/twenty-five-grid/engine';
import { buildCodeGuide, buildLifeCodes } from '../lib/twenty-five-grid/life-codes';

import { calendarMonth, complete, draftFor, draftParts, editPart, emptyDraft, resolveGridBirthday } from '../lib/twenty-five-grid/birth-calendar';

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed += 1; console.log('  ✓ ' + name); };
test('生日四二二三欄不預填，編輯不移位，國農曆同盤、閏月、跨年與邊界', () => {
  let d = editPart(emptyDraft, 0, '20');
  assert.deepEqual(draftParts(d), ['20','','']);
  assert.equal(complete({ ...d, month:'06', day:'28' }), false);
  d = editPart(d, 0, '2012');
  assert.deepEqual(draftParts(d), ['2012','','']);
  assert.deepEqual(draftParts(editPart(d,0,'201')), ['201','','']);
  d = editPart(d,1,'06');
  assert.equal(complete(d), false);
  d = editPart(d,2,'28');
  assert.equal(complete(d), true);
  const iso = resolveGridBirthday(false,d).date;
  assert.equal(iso, '2012-06-28');
  assert.deepEqual(generateTwentyFiveGrid(iso).firstRow.slice(0,4), [20,12,6,28]);
  const resolve = (date: string, leap = false) => resolveGridBirthday(true, { ...draftFor(date), leap });
  for (const [lunar, leap, solar] of [['1974-05-09',false,'1974-06-28'],['2023-02-01',true,'2023-03-22'],['2023-12-30',false,'2024-02-09']] as const) {
    const value = resolve(lunar, leap);
    assert.equal(value.date, solar);
    assert.equal(value.source?.leap, leap);
    assert.deepEqual(generateTwentyFiveGrid(value.date).matrix, generateTwentyFiveGrid(resolveGridBirthday(false,draftFor(solar)).date).matrix);
  }
  assert.equal(calendarMonth(false, draftFor('2024-02-01')).days.length,29);
  assert.equal(resolveGridBirthday(false,draftFor('2023-02-29')).date,'');
  assert.equal(resolve('2023-02-30',true).date,'');
  assert.equal(resolve('2024-02-01',true).date,'');
  assert.equal(resolve('1911-12-01').date,'');
  assert.match(resolve('2099-12-25').error,/超出/);
  assert.equal(resolveGridBirthday(false,draftFor('1900-01-01')).date,'1900-01-01');
});
test('出生世紀只依驗算過的國曆年，跨世紀與換人均不改原盤', () => {
  for (const [date, century, decade] of [
    ['1900-01-01', 19, 1900], ['1900-12-31', 19, 1900], ['1901-01-01', 20, 1900], ['1974-06-28', 20, 1970],
    ['1979-12-31', 20, 1970], ['1980-01-01', 20, 1980], ['1999-12-31', 20, 1990], ['2000-01-01', 20, 2000],
    ['2000-12-31', 20, 2000], ['2001-01-01', 21, 2000], ['2099-12-31', 21, 2090], ['2023-12-31', 21, 2020],
    ['1974-06-28', 20, 1970],
  ] as const) {
    const g = generateTwentyFiveGrid(date);
    const before = JSON.stringify(g);
    const c = buildLifeCodes(g);
    assert.ok(c);
    assert.ok(c.basis.birth.startsWith(`${date.slice(0, 4)} 年出生｜第 ${century} 世紀・${decade} 年代（${decade}–${decade + 9}）。那時家裡看重的事，今天還影響你的選擇嗎？`));
    assert.equal(JSON.stringify(g), before);
    if (date === '2023-12-31') {
      assert.equal(c.lifeCode.value, 100);
      assert.equal(c.calc.total, '86＋14＝100');
    }
    assert.equal(buildLifeCodes({ ...g, birthDate: '' }), null);
    assert.equal(buildLifeCodes({ ...g, verified: false }), null);
  }
});
test('演示以格位定位，十二線依序與驗算相符；重數、閏日、換人不沿用舊值', () => {
  for (const date of ['1974-06-28', '2006-06-06', '2000-02-29', '1990-03-15']) {
    const grid = generateTwentyFiveGrid(date);
    const guide = buildCodeGuide(grid);
    assert.ok(guide);
    assert.equal(guide.entry.length, 5);
    assert.deepEqual(guide.entry.map(cell => cell.sourceIndex), [0,1,2,3,4]);
    const parts = buildLifeCodes(grid)!.birthCode.slice(0, 4).map(c => c.display);
    assert.equal(parts.join(''), date.replace(/-/g, ''));
    assert.deepEqual(parts, grid.firstRow.slice(0, 4).map(n => String(n).padStart(2,'0')));
    assert.equal(new Set(guide.entry.flatMap(batch => batch.positions)).size, 25);
    guide.entry.forEach((step, i) => {
      assert.equal(step.index, i + 1);
      assert.equal(step.positions.length, 5);
      for (const pos of step.positions) assert.equal(grid.firstRow[step.sourceIndex], grid.matrix.flat()[pos - 1]);
      assert.ok(step.delay > 0);
    });
    assert.deepEqual(guide.birth.map(x => x.positions), [[1],[1,2],[1,2,3],[1,2,3,4],[1,2,3,4,5],[1,2,3,4,5]]);
    assert.deepEqual(guide.lucky[0].positions, [5]);
    assert.ok(guide.lucky[0].formula.endsWith(String(grid.fifth).padStart(2,'0') + ' 水'));
    assert.equal(guide.life.length, 12);
    guide.life.forEach((step, i) => {
      const expected = Array.from({ length: 5 }, (_, k) => i < 5 ? 5*i+k+1 : i < 10 ? 5*k+i-4 : i === 10 ? 6*k+1 : 4*k+5);
      assert.deepEqual(step.positions, expected);
      assert.deepEqual(expected.map(n => grid.matrix.flat()[n-1]), grid.lineSums[i].values);
      assert.ok(step.formula.endsWith('＝' + grid.commonSum));
    });
    assert.equal(buildCodeGuide({ ...grid, verified: false }), null);
  }
});
test('入格使用四段文字座標、第五批從計算格出發，預覽不寫入，只在落點播放可靜音音效', () => {
  const page = readFileSync('app/twenty-five-grid/page.tsx', 'utf8');
  const flight = readFileSync('app/twenty-five-grid/DateFlight.tsx', 'utf8');
  const player = readFileSync('app/twenty-five-grid/CodeGuide.tsx', 'utf8');
  const css = readFileSync('app/twenty-five-grid/grid25.module.css', 'utf8');
  assert.deepEqual(Array.from(flight.matchAll(/data-part="(\d)"/g), m => m[1]), ['1','2','3','4']);
  assert.ok(flight.includes('source.getBoundingClientRect()') && flight.includes('target.getBoundingClientRect()'));
  assert.ok(flight.includes('index > 4') && flight.includes('prefers-reduced-motion: reduce'));
  assert.match(css, /prefers-reduced-motion: no-preference[\s\S]*grid25Ripple/);
  assert.ok(page.includes('if (preview) return;') && page.indexOf('if (preview) return;') < page.indexOf('saveCanonicalBirthProfile(profileNext'));
  const sound = readFileSync('app/twenty-five-grid/useLandingSound.ts', 'utf8');
  assert.doesNotMatch(page + flight + player + sound, /speechSynthesis|createOscillator|new Audio\(/);
  assert.ok(page.includes("event.animationName.includes('grid25Impact')") && page.includes('guide.sound.hit()'));
  assert.ok(sound.includes('if (muted ||') && sound.includes('current.current?.stop()'));
});
console.log('天地人二十五宮格 生命三密碼');
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

test('驗收 1974-06-28：投胎密碼 19・74・06・28・10（木火土金水）、終身生命密碼 137、終身幸運密碼 10（水），全部來自引擎輸出', () => {
  const g = generateTwentyFiveGrid('1974-06-28');
  const c = buildLifeCodes(g);
  assert.ok(c);
  assert.deepEqual(c.birthCode.map((x) => x.display), ['19', '74', '06', '28', '10']);
  assert.deepEqual(c.birthCode.map((x) => x.element), ['木', '火', '土', '金', '水']);
  assert.deepEqual(c.birthCode.map((x) => x.value), g.firstRow);
  assert.match(c.basis.birth, /19、74.*06 月、28 日.*只加一次/);
  assert.match(c.basis.life, /五橫、五直、兩條對角線/);
  assert.match(c.basis.lucky, /第五格 10.*水/);
  assert.equal(c.lifeCode.value, g.commonSum); assert.equal(c.lifeCode.display, '137');
  assert.equal(c.luckyCode.value, g.fifth); assert.equal(c.luckyCode.display, '10'); assert.equal(c.luckyCode.element, '水');
});

test('算式列：19＋74＋06＋28＝127；1＋2＋7＝10；127＋10＝137', () => {
  const c = buildLifeCodes(generateTwentyFiveGrid('1974-06-28'));
  assert.ok(c);
  assert.equal(c.calc.parts, '19＋74＋06＋28＝127');
  assert.equal(c.calc.digits, '1＋2＋7＝10');
  assert.equal(c.calc.total, '127＋10＝137');
});

test('一般性：1900–2099 每月 1 日、15 日、月底與閏日，三密碼都等於引擎欄位，算式自洽', () => {
  let n = 0;
  for (let y = 1900; y <= 2099; y++) for (let m = 1; m <= 12; m++) {
    const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
    for (const d of new Set([1, 15, dim])) {
      const iso = y + '-' + pad2(m) + '-' + pad2(d);
      const g = generateTwentyFiveGrid(iso); const c = buildLifeCodes(g);
      assert.ok(c, iso);
      assert.deepEqual(c.birthCode.map((x) => x.value), g.matrix[0], iso);
      assert.equal(c.lifeCode.value, g.commonSum, iso);
      assert.equal(c.luckyCode.value, g.fifth, iso);
      assert.equal(g.partsSum + g.fifth, g.commonSum, iso);
      n++;
    }
  }
  const leap = buildLifeCodes(generateTwentyFiveGrid('2000-02-29')); assert.ok(leap);
  assert.equal(leap.calc.parts, '20＋00＋02＋29＝51'); assert.equal(leap.calc.digits, '5＋1＝06'); assert.equal(leap.calc.total, '51＋06＝57');
  assert.ok(n > 7000);
});

test('不改引擎結果：同一份結果前後深比對相同', () => {
  const g = generateTwentyFiveGrid('1990-03-15'); const before = JSON.stringify(g);
  buildLifeCodes(g); buildLifeCodes(g);
  assert.equal(JSON.stringify(g), before);
});

test('驗證閘門：旗標被改、矩陣被改、缺引擎欄位時都不顯示（回傳 null，不補算）', () => {
  const g = generateTwentyFiveGrid('1974-06-28');
  const unverified = clone(g) as TwentyFiveGridResult; unverified.verified = false;
  assert.equal(buildLifeCodes(unverified), null);
  const tampered = clone(g) as TwentyFiveGridResult; tampered.matrix[0][1] = 75;
  assert.equal(buildLifeCodes(tampered), null);
  const noSum = clone(g) as unknown as Record<string, unknown>; delete noSum.partsSum;
  assert.equal(buildLifeCodes(noSum as unknown as TwentyFiveGridResult), null);
  assert.equal(buildLifeCodes(null as unknown as TwentyFiveGridResult), null);
});

test('版面與內容：只掛在宮格卡片之後；無意境、吉凶、貴人、阿修羅用語；無動畫、無外發光', () => {
  const page = readFileSync('app/twenty-five-grid/page.tsx', 'utf8');
  assert.ok(page.indexOf('<LifeCodesSection') > page.indexOf('data-testid="grid25-result"'));
  assert.ok(page.indexOf('<LifeCodesSection') < page.indexOf('【五行生命密碼・輪迴因果】'));
  const comp = readFileSync('app/twenty-five-grid/LifeCodesSection.tsx', 'utf8');
  for (const w of ['意境', '吉凶', '貴人']) assert.ok(!comp.includes(w), w);
  assert.match(comp, /<summary>阿修羅命魂解說與依據<\/summary>/);
  assert.equal(comp.replace('<summary>阿修羅命魂解說與依據</summary>', '').includes('阿修羅'), false);
  assert.deepEqual(Array.from(comp.matchAll(/<h3\b[^>]*>([^<]+)<\/h3>/g), m => m[1]), ['投胎出生密碼', '影響生命密碼', '終身幸運密碼']);
  const css = readFileSync('app/twenty-five-grid/grid25.module.css', 'utf8');
  const block = css.slice(css.indexOf('生命三密碼：三層'));
  assert.ok(block.length > 200);
  assert.ok(!/animation|@keyframes|filter:\s*blur|drop-shadow|box-shadow|#fff\b|#ffffff|white/i.test(block), '區塊內不用動畫、發光、純白');
});

test('B 穩定性：傾斜把手的 touch-action 必須蓋過 globals.css 的 a, button { touch-action: manipulation !important }（否則手機上拖把手＝捲頁）', () => {
  const css = readFileSync('app/twenty-five-grid/grid25.module.css', 'utf8');
  const rule = /\.tiltHandle\s*\{[^}]*\}/.exec(css);
  assert.ok(rule && /touch-action:\s*none\s*!important/.test(rule[0]));
  const globals = readFileSync('app/globals.css', 'utf8');
  assert.ok(/a,\s*button,\s*input,[^{]*\{[^}]*touch-action:\s*manipulation\s*!important/.test(globals), '全站規則仍在（本頁不改 globals.css）');
});

test('白話導讀：三個密碼各有一句，位置在標題與數字之間；只說明這個數字是什麼，不含吉凶、好壞、運勢、意境、貴人、阿修羅等字眼', () => {
  const comp = readFileSync('app/twenty-five-grid/LifeCodesSection.tsx', 'utf8');
  const guides = Array.from(comp.matchAll(/data-testid="grid25-code-guide-(birth|life|lucky)">([^<]+)<\/p>/g), (m) => [m[1], m[2]]);
  assert.deepEqual(guides.map((g) => g[0]), ['birth', 'life', 'lucky']);
  for (const [, text] of guides) {
    assert.ok(text.length >= 12 && text.length <= 32, '一句、不寫成文字牆：' + text);
    for (const w of ['吉', '凶', '好壞', '運勢', '意境', '貴人', '阿修羅', '必然', '注定', '保證']) assert.ok(!text.includes(w), text + ' 含 ' + w);
  }
  assert.ok(guides[0][1].includes('入世時帶著的底子') && guides[0][1].includes('第五格'));
  assert.ok(guides[1][1].includes('五格加總'));
  assert.ok(guides[2][1].includes('第五格'));
  const idx = (k: string) => comp.indexOf(k);
  assert.ok(idx('<h3 className={s.codeName}>投胎出生密碼</h3>') < idx('grid25-code-guide-birth') && idx('grid25-code-guide-birth') < idx('<ol className={s.codeCells}>'));
  assert.ok(idx('<h3 className={s.codeName}>影響生命密碼</h3>') < idx('grid25-code-guide-life') && idx('grid25-code-guide-life') < idx('grid25-code-life-value'));
  assert.ok(idx('<h3 className={s.codeName}>終身幸運密碼</h3>') < idx('grid25-code-guide-lucky') && idx('grid25-code-guide-lucky') < idx('grid25-code-lucky-value'));
});

test('版面：上方主焦點五格、下方左右並排影響生命密碼與終身幸運密碼，算式收合；三組 h3 標題與數字測試編號不變', () => {
  const comp = readFileSync('app/twenty-five-grid/LifeCodesSection.tsx', 'utf8');
  assert.ok(comp.indexOf('grid25-code-birth') < comp.indexOf('s.codeDuo') && comp.indexOf('s.codeDuo') < comp.indexOf('grid25-code-life"') && comp.indexOf('grid25-code-life"') < comp.indexOf('grid25-code-lucky"'));
  assert.ok(comp.includes('<details className={s.codeCalcBox}>'));
  for (const id of ['grid25-code-calc-parts', 'grid25-code-calc-digits', 'grid25-code-calc-total', 'grid25-code-life-value', 'grid25-code-lucky-value']) assert.ok(comp.includes(id), id);
  const css = readFileSync('app/twenty-five-grid/grid25.module.css', 'utf8');
  assert.ok(/\.codeDuo\s*\{[^}]*repeat\(2, minmax\(0, 1fr\)\)/.test(css));
});

console.log('\n天地人二十五宮格 生命三密碼 ' + passed + ' 項全過');
