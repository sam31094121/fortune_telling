/**
 * 鬼魅阿修羅解說卡測試
 * 執行：npm run test:asura-explain-card
 * 不改既有公式；失敗就回報原因。
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GHOST_ASURA_CITATIONS } from '../components/classical-citations';
import { CLASSICAL_PAGE_CITATIONS } from '../lib/classical-page-citations';
import { getClassicalPassageSource } from '../lib/iching-wikisource-source-gate';
import { buildAsuraExplainCard } from '../lib/asura-explain/build-card';
import {
  displaySegmentsForExactQuote,
  displaySegmentsForQuote,
  listRegisteredQuoteDisplaySegmentIds,
} from '../lib/asura-explain/quote-display-segments';
import {
  ASURA_EXPLAIN_HONESTY,
  ASURA_EXPLAIN_NO_CLASSIC,
  ASURA_EXPLAIN_OPENING,
  ASURA_EXPLAIN_SOURCE_HEADING,
  ASURA_EXPLAIN_UNAVAILABLE,
  ASURA_EXPLAIN_WESTERN_LABEL,
  type AsuraExplainCardInput,
} from '../lib/asura-explain/types';
import {
  AsuraExplainWordingError,
  assertAsuraExplainWording,
  lookupRegisteredExplainSource,
  validateAsuraExplainCard,
} from '../lib/asura-explain/validate';

const root = process.cwd();
let checks = 0;
const ok = (condition: unknown, message: string) => {
  assert(condition, message);
  checks += 1;
};
const eq = (actual: unknown, expected: unknown, message: string) => {
  assert.deepEqual(actual, expected, message);
  checks += 1;
};

const ghost = GHOST_ASURA_CITATIONS[0];
const ghostQuote = ghost.quote;
const iching = getClassicalPassageSource('1-0');
ok(iching, '易經閘門必須找得到 1-0');
const ichingQuote = iching!.經;

function sourced(sourceId: string, text: string) {
  return { sourceId, text };
}

function validInput(overrides: Partial<AsuraExplainCardInput> = {}): AsuraExplainCardInput {
  return {
    opening: ASURA_EXPLAIN_OPENING,
    conclusion: sourced('ghost-asura-1', ghostQuote),
    sources: [{ id: 'ghost-asura-1', quote: ghostQuote }],
    ...overrides,
  };
}

function blockedClassic(view: ReturnType<typeof buildAsuraExplainCard>, label: string) {
  eq(view.status, 'blocked', `${label}不得成立`);
  if (view.status === 'blocked') {
    eq(view.message, ASURA_EXPLAIN_NO_CLASSIC, `${label}只顯示誠實句`);
  }
}

// 1. 合法卡片通過
{
  const view = buildAsuraExplainCard(validInput());
  eq(view.status, 'ready', '合法卡片必須成立');
  if (view.status === 'ready') {
    ok(view.firstLine.startsWith('我直接講：'), '第一行必須以我直接講：開頭');
    ok(view.firstLine.includes(ghostQuote), '第一行必須接結論');
    eq(view.sourceHeading, ASURA_EXPLAIN_SOURCE_HEADING, '來源標題固定為權威古籍來源');
    eq(view.sources[0].quote, ghostQuote, '原文必須與登記逐字相同');
    eq(view.sources[0].url, ghost.href, '連結必須來自登記');
    eq(view.honesty, null, '古籍模式 honesty 由內部固定為空');
  }
  const checked = validateAsuraExplainCard(validInput());
  eq(checked.ok, true, '合法輸入必須通過驗證');
}

{
  const view = buildAsuraExplainCard(validInput({
    conclusion: sourced('1-0', ichingQuote),
    sources: [{ id: '1-0', quote: ichingQuote }],
  }));
  eq(view.status, 'ready', '易經 450 段合法卡片必須成立');
}

// 顯示用斷句：各段相接必須等於登記原文，不得改字
{
  const tongren = getClassicalPassageSource('13-0');
  ok(tongren, '易經閘門必須找得到 13-0');
  const tongrenQuote = tongren!.經;
  eq(tongrenQuote, '同人于野亨利渉大川利君子貞', '同人卦辭必須與登記原文逐字相同');
  const segments = displaySegmentsForQuote('13-0', tongrenQuote);
  ok(segments, '同人卦辭必須有顯示用斷句');
  eq(segments?.join(''), tongrenQuote, '斷句相接必須等於登記原文');
  eq(segments, ['同人于野', '亨', '利渉大川', '利君子貞'], '同人斷句位置固定');
  eq(displaySegmentsForExactQuote(tongrenQuote)?.join(''), tongrenQuote, '依原文查找的斷句也必須拼回原文');
  eq(displaySegmentsForQuote('13-0', `${tongrenQuote}改一字`), null, '原文不符時不得套用斷句');
  eq(displaySegmentsForQuote('ghost-asura-1', ghostQuote), null, '未登記斷句的原文維持原本換行');
  eq(displaySegmentsForExactQuote(ghostQuote), null, '未登記斷句的原文不得被誤套');
  for (const id of listRegisteredQuoteDisplaySegmentIds()) {
    const hit = lookupRegisteredExplainSource(id);
    ok(hit, `斷句來源 ${id} 必須已登記`);
    const quote = hit?.quotes[0] ?? '';
    const registered = displaySegmentsForQuote(id, quote);
    ok(registered, `${id} 斷句必須對得上登記原文`);
    eq(registered?.join(''), quote, `${id} 斷句相接必須等於登記原文`);
  }
  const view = buildAsuraExplainCard(validInput({
    conclusion: sourced('13-0', tongrenQuote),
    sources: [{ id: '13-0', quote: tongrenQuote }],
  }));
  eq(view.status, 'ready', '同人卦辭卡片必須成立');
  if (view.status === 'ready') {
    eq(view.sources[0].quote, tongrenQuote, '畫面原文必須仍與登記逐字相同');
    eq(view.conclusion, tongrenQuote, '結論必須仍是登記原文');
    ok(view.firstLine.startsWith('我直接講：'), '第一行必須以我直接講：開頭');
  }
  const component = fs.readFileSync(path.join(root, 'components/asura-explain/AsuraExplainCard.tsx'), 'utf8');
  ok(component.includes('data-quote-segment'), '元件必須用顯示用段落包住斷句');
  ok(component.includes('<wbr'), '段落之間必須留下可換行點');
  ok(!component.includes('同人于野，'), '元件不得把標點寫進原文');
}

{
  const view = buildAsuraExplainCard(validInput({
    body: [sourced('ghost-asura-1', ghostQuote)],
  }));
  eq(view.status, 'ready', '正文引用登記原文必須成立');
  if (view.status === 'ready') {
    eq(view.body[0], ghostQuote, '正文必須照印登記原文');
  }
}

// 2. 缺原文失敗
{
  blockedClassic(buildAsuraExplainCard(validInput({
    sources: [{ id: 'ghost-asura-1', quote: '' }],
  })), '缺原文');
}

{
  blockedClassic(buildAsuraExplainCard(validInput({
    sources: [{ id: 'zhouyi-xici-shang', quote: '天行健' }],
  })), '頁尾登記沒有原文');
}

// 3. 正文含「可能」失敗，且不得把原文送出
{
  let threw = false;
  try {
    assertAsuraExplainWording('此事可能成立');
  } catch (error) {
    threw = error instanceof AsuraExplainWordingError;
  }
  ok(threw, '可能必須丟錯');

  const view = buildAsuraExplainCard(validInput({
    conclusion: sourced('ghost-asura-1', '此事可能成立'),
  }));
  eq(view.status, 'blocked', '含可能的卡片不得成立');
  if (view.status === 'blocked') {
    ok(!JSON.stringify(view).includes('此事可能成立'), '禁詞原文不得出現在輸出');
    ok(
      view.message === ASURA_EXPLAIN_UNAVAILABLE || view.message === ASURA_EXPLAIN_NO_CLASSIC,
      '禁詞失敗只顯示狀態句',
    );
  }
}

// 4. 開頭不是我直接講：
{
  const view = buildAsuraExplainCard({
    ...validInput(),
    opening: '我直接講：' as typeof ASURA_EXPLAIN_OPENING,
  });
  eq(view.status, 'ready', '正確開頭仍通過');

  const bad = validateAsuraExplainCard({
    ...validInput(),
    opening: '我直接講' as typeof ASURA_EXPLAIN_OPENING,
  });
  eq(bad.ok, false, '開頭不是我直接講：必須失敗');
  if (!bad.ok) eq(bad.reason, 'opening', '開頭失敗原因');
}

// 5. 來源 id 未登記
{
  blockedClassic(buildAsuraExplainCard(validInput({
    sources: [{ id: 'not-registered-source', quote: ghostQuote }],
  })), '未登記來源');
}

// 6. 原文不符
{
  blockedClassic(buildAsuraExplainCard(validInput({
    sources: [{ id: 'ghost-asura-1', quote: `${ghostQuote}改一字` }],
  })), '原文不符');
}

// 7. 不可能、可能性不誤擋
{
  assertAsuraExplainWording('此事不可能含糊');
  assertAsuraExplainWording('此處只談可能性邊界');
  const view = buildAsuraExplainCard(validInput());
  eq(view.status, 'ready', '登記原文卡片不得被不可能／可能性規則誤擋');
}

// 8. 西方來源標西方經典
{
  const western = lookupRegisteredExplainSource('ptolemy-tetrabiblos');
  ok(western, '西方來源 id 必須登記');
  eq(western?.tradition, 'western-classic', '托勒密必須標西方經典傳統');
  eq(western?.translations.length, 0, '登記表目前沒有白話譯文欄');
  const component = fs.readFileSync(path.join(root, 'components/asura-explain/AsuraExplainCard.tsx'), 'utf8');
  ok(component.includes('ASURA_EXPLAIN_WESTERN_LABEL'), '元件必須使用西方經典標籤常數');
  eq(ASURA_EXPLAIN_WESTERN_LABEL, '西方經典', '西方標籤文字固定');
  const blockedWestern = buildAsuraExplainCard(validInput({
    sources: [{ id: 'ptolemy-tetrabiblos', quote: 'placeholder', tradition: 'western-classic' }],
  }));
  eq(blockedWestern.status, 'blocked', '西方登記目前沒有原文，不得假裝可講');
}

// 9. 沒有來源時顯示誠實句
{
  blockedClassic(buildAsuraExplainCard({
    opening: ASURA_EXPLAIN_OPENING,
    conclusion: sourced('ghost-asura-1', ghostQuote),
    sources: [] as unknown as AsuraExplainCardInput['sources'],
  }), '沒有來源');
  blockedClassic(buildAsuraExplainCard(null), '空輸入');
}

// 10. 自由文字結論、空結論、自由文字正文、自訂 honesty
{
  blockedClassic(buildAsuraExplainCard(validInput({
    conclusion: sourced('ghost-asura-1', '你今年一定會發財，保證中大獎！'),
  })), '自由文字結論');

  blockedClassic(buildAsuraExplainCard(validInput({
    conclusion: sourced('ghost-asura-1', ''),
  })), '空結論');

  blockedClassic(buildAsuraExplainCard(validInput({
    conclusion: sourced('ghost-asura-1', '   '),
  })), '空白結論');

  blockedClassic(buildAsuraExplainCard(validInput({
    body: [sourced('ghost-asura-1', '你今年一定會發財，保證中大獎！')],
  })), '自由文字正文');

  const customHonesty = {
    ...validInput(),
    honesty: '自訂保證一定發財',
  } as AsuraExplainCardInput;
  const honestyView = buildAsuraExplainCard(customHonesty);
  eq(honestyView.status, 'blocked', '呼叫端不得傳入自訂 honesty');
  if (honestyView.status === 'blocked') {
    ok(!JSON.stringify(honestyView).includes('自訂保證一定發財'), '自訂 honesty 不得上畫面');
  }
  const honestyCheck = validateAsuraExplainCard(customHonesty);
  eq(honestyCheck.ok, false, '自訂 honesty 驗證必須失敗');
  if (!honestyCheck.ok) eq(honestyCheck.reason, 'caller-honesty', '自訂 honesty 失敗原因');
}

// 現代技法只能顯示內部選定的既有 honesty
{
  const honesty = CLASSICAL_PAGE_CITATIONS.nameology.honesty;
  ok(honesty, '姓名學 honesty 必須存在');
  eq(ASURA_EXPLAIN_HONESTY['name-scoring'], honesty, '姓名學 honesty 必須取自既有登記');
  const view = buildAsuraExplainCard({
    opening: ASURA_EXPLAIN_OPENING,
    conclusion: sourced('ghost-asura-1', ghostQuote),
    method: 'name-scoring',
    sources: [{ id: 'ghost-asura-1', quote: ghostQuote }],
  });
  eq(view.status, 'ready', '現代技法由內部帶既有 honesty 時可成立');
  if (view.status === 'ready') {
    eq(view.honesty, honesty, '現代技法只顯示既有 honesty');
    eq(view.conclusion, ghostQuote, '現代技法結論仍必須是登記原文');
  }
}

function hexLuminance(hex: string): number {
  const raw = hex.replace('#', '');
  const n = raw.length === 3 ? raw.split('').map((ch) => ch + ch).join('') : raw;
  const rgb = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
  const lin = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function resolveChromeExecutable(): string {
  const fromEnv = String(process.env.CHROME_PATH ?? '').trim();
  if (fromEnv) {
    if (fs.existsSync(fromEnv)) return fromEnv;
    throw new Error(`找不到 Chrome：環境變數 CHROME_PATH=${fromEnv} 指向的檔案不存在`);
  }
  const candidates = [
    '/usr/local/bin/google-chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(`找不到 Chrome。已依序檢查：${candidates.join('、')}。可設定 CHROME_PATH。`);
}

async function assertComputedFontWeights(): Promise<void> {
  const css = fs.readFileSync(path.join(root, 'components/asura-explain/AsuraExplainCard.module.css'), 'utf8');
  const playwrightPath = path.join(root, 'scripts/card-preview/node_modules/playwright');
  ok(fs.existsSync(playwrightPath), '字重實測需要既有 playwright');
  const { chromium } = require(playwrightPath) as {
    chromium: {
      launch: (options: { executablePath?: string; args: string[] }) => Promise<{
        newPage: (options: { viewport: { width: number; height: number } }) => Promise<{
          setContent: (html: string, options: { waitUntil: 'load' }) => Promise<void>;
          evaluate: <T>(fn: (() => T) | string) => Promise<T>;
        }>;
        close: () => Promise<void>;
      }>;
    };
  };
  const html = `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8" /><style>
html,body{margin:0;background:#120e16}
*,*::before,*::after{box-sizing:border-box}
${css.replace(/^\./gm, '.')}
</style></head><body>
<article class="card" data-asura-explain="ready">
  <p class="firstLine"><span>我直接講：</span><span>東方，</span><span class="element" data-element-label="木">木</span></p>
  <p class="bodyLine"><span>正文</span></p>
  <p class="honesty"><span>現代技法說明</span></p>
  <section class="sources">
    <div class="sourceHead">
      <h2 class="sourceHeading">權威古籍來源</h2>
      <button type="button" class="toggle">展開來源</button>
    </div>
    <div class="sourceBody sourceBodyOpen">
      <article class="sourceItem" data-tradition="western-classic">
        <p class="westernLabel">西方經典</p>
        <p class="sourceTitle">書名</p>
        <p class="sourceLine">卷篇</p>
        <blockquote class="quote"><span class="quoteSegment" data-quote-segment=""><span>原文</span></span></blockquote>
        <p class="sourceLine">版本</p>
        <a class="sourceLink" href="https://example.com">https://example.com</a>
      </article>
    </div>
  </section>
</article>
<article class="card" data-asura-explain="blocked">
  <p class="blocked">暫時無法取得</p>
</article>
</body></html>`;

  const browser = await chromium.launch({
    executablePath: resolveChromeExecutable(),
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent(html, { waitUntil: 'load' });
    const report = await page.evaluate(() => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const fails: Array<{ text: string; weight: string }> = [];
      let count = 0;
      let node = walker.nextNode();
      while (node) {
        const text = (node.textContent ?? '').trim();
        const parent = node.parentElement;
        if (text && parent) {
          count += 1;
          const weight = getComputedStyle(parent).fontWeight;
          const numeric = weight === 'bold' ? 700 : Number(weight);
          if (!Number.isFinite(numeric) || numeric < 600) {
            fails.push({ text, weight });
          }
        }
        node = walker.nextNode();
      }
      const first = document.querySelector('.firstLine');
      const body = document.querySelector('.bodyLine');
      const honesty = document.querySelector('.honesty');
      return {
        count,
        fails,
        firstColor: first ? getComputedStyle(first).color : '',
        bodyColor: body ? getComputedStyle(body).color : '',
        honestyColor: honesty ? getComputedStyle(honesty).color : '',
      };
    });
    ok(report.count > 0, '必須量到文字節點');
    eq(report.fails, [], `每個文字節點的 computed font-weight 都必須 ≥ 600：${JSON.stringify(report.fails)}`);
    eq(report.bodyColor, report.firstColor, '正文顏色不得比第一行更淺');
    eq(report.honestyColor, report.firstColor, 'honesty 顏色不得比第一行更淺');
    ok(hexLuminance('#f7edd6') >= hexLuminance('#ead9b4'), '第一行基準色必須不淺於舊正文色');
  } finally {
    await browser.close();
  }
}

async function assertTongrenQuoteWrapsAtSegments(): Promise<void> {
  const css = fs.readFileSync(path.join(root, 'components/asura-explain/AsuraExplainCard.module.css'), 'utf8');
  const playwrightPath = path.join(root, 'scripts/card-preview/node_modules/playwright');
  const { chromium } = require(playwrightPath) as {
    chromium: {
      launch: (options: { executablePath?: string; args: string[] }) => Promise<{
        newPage: (options: { viewport: { width: number; height: number } }) => Promise<{
          setContent: (html: string, options: { waitUntil: 'load' }) => Promise<void>;
          evaluate: <T>(fn: (() => T) | string) => Promise<T>;
        }>;
        close: () => Promise<void>;
      }>;
    };
  };
  const quote = '同人于野亨利渉大川利君子貞';
  const segments = displaySegmentsForQuote('13-0', quote);
  ok(segments, '換行實測需要同人斷句');
  const segmented = (segments ?? [])
    .map((part, idx) => `${idx > 0 ? '<wbr>' : ''}<span class="quoteSegment" data-quote-segment="">${part}</span>`)
    .join('');
  const html = `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8" /><style>
html,body{margin:0;background:#120e16}
*,*::before,*::after{box-sizing:border-box}
${css.replace(/^\./gm, '.')}
</style></head><body>
<article class="card" data-asura-explain="ready">
  <p class="firstLine"><span>我直接講：</span>${segmented}</p>
  <section class="sources">
    <div class="sourceBody sourceBodyOpen">
      <article class="sourceItem">
        <blockquote class="quote">${segmented}</blockquote>
      </article>
    </div>
  </section>
</article>
</body></html>`;

  const browser = await chromium.launch({
    executablePath: resolveChromeExecutable(),
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    for (const viewport of [
      { width: 320, height: 740 },
      { width: 360, height: 800 },
      { width: 390, height: 844 },
    ]) {
      const page = await browser.newPage({ viewport });
      await page.setContent(html, { waitUntil: 'load' });
      const report = await page.evaluate(`((expectedSegments) => {
        const quoteEl = document.querySelector('blockquote.quote');
        const firstEl = document.querySelector('.firstLine');
        const card = document.querySelector('.card');
        const quoteLines = [];
        const firstLines = [];
        const collect = (el, lines) => {
          if (!el) return;
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let node = walker.nextNode();
          const chars = [];
          while (node) {
            const text = node.textContent || '';
            for (let i = 0; i < text.length; i += 1) {
              const range = document.createRange();
              range.setStart(node, i);
              range.setEnd(node, i + 1);
              const box = range.getBoundingClientRect();
              if (box.width === 0 && box.height === 0) continue;
              chars.push({ ch: text[i], top: Math.round(box.top) });
            }
            node = walker.nextNode();
          }
          let currentTop = null;
          for (const item of chars) {
            if (currentTop === null || Math.abs(item.top - currentTop) > 4) {
              currentTop = item.top;
              lines.push(item.ch);
            } else {
              lines[lines.length - 1] += item.ch;
            }
          }
        };
        collect(quoteEl, quoteLines);
        collect(firstEl, firstLines);
        const breaksOnlyAtSegments = (lines, skipPrefix) => {
          const joined = lines.join('');
          const body = skipPrefix && joined.startsWith(skipPrefix) ? joined.slice(skipPrefix.length) : joined;
          if (body !== expectedSegments.join('')) return false;
          let cursor = 0;
          let rebuilt = '';
          let seenContent = false;
          for (const line of lines) {
            const piece = skipPrefix && !seenContent && line.startsWith(skipPrefix)
              ? line.slice(skipPrefix.length)
              : line;
            if (!piece) continue;
            seenContent = true;
            let offset = 0;
            while (offset < piece.length) {
              const next = expectedSegments[cursor];
              if (!next || !piece.startsWith(next, offset)) return false;
              rebuilt += next;
              offset += next.length;
              cursor += 1;
            }
          }
          return rebuilt === expectedSegments.join('');
        };
        return {
          quoteText: quoteEl ? quoteEl.textContent : '',
          firstText: firstEl ? firstEl.textContent : '',
          quoteLines,
          firstLines,
          quoteOverflow: quoteEl ? quoteEl.scrollWidth - quoteEl.clientWidth : 99,
          firstOverflow: firstEl ? firstEl.scrollWidth - firstEl.clientWidth : 99,
          cardOverflow: card ? card.scrollWidth - card.clientWidth : 99,
          pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          quoteBreaksOk: breaksOnlyAtSegments(quoteLines, ''),
          firstBreaksOk: breaksOnlyAtSegments(firstLines, '我直接講：'),
        };
      })(${JSON.stringify([...(segments ?? [])])})`) as {
        quoteText: string;
        firstText: string;
        quoteLines: string[];
        firstLines: string[];
        quoteOverflow: number;
        firstOverflow: number;
        cardOverflow: number;
        pageOverflow: number;
        quoteBreaksOk: boolean;
        firstBreaksOk: boolean;
      };
      eq(report.quoteText, quote, `${viewport.width}px 原文必須保持不變`);
      eq(report.firstText, `我直接講：${quote}`, `${viewport.width}px 第一行文字必須保持不變`);
      ok(report.quoteBreaksOk, `${viewport.width}px 原文只能在斷句處換行：${JSON.stringify(report.quoteLines)}`);
      ok(report.firstBreaksOk, `${viewport.width}px 第一行只能在斷句處換行：${JSON.stringify(report.firstLines)}`);
      ok(report.quoteOverflow <= 0, `${viewport.width}px 原文不得水平溢出`);
      ok(report.firstOverflow <= 0, `${viewport.width}px 第一行不得水平溢出`);
      ok(report.cardOverflow <= 0, `${viewport.width}px 卡片不得水平溢出`);
      ok(report.pageOverflow <= 0, `${viewport.width}px 頁面不得水平溢出`);
    }
  } finally {
    await browser.close();
  }
}

assertComputedFontWeights()
  .then(() => assertTongrenQuoteWrapsAtSegments())
  .then(() => {
    console.log(`asura-explain-card tests passed: ${checks}`);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
