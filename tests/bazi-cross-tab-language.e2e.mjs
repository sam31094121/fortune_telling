/**
 * 跨分頁語言：/bazi 開在一個分頁，另一分頁用網站語言選單切換。
 * 四柱表標題與頁面其他文字都必須跟著既有 InterfaceLanguage storage 訂閱更新。
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(path.dirname(fileURLToPath(import.meta.url)), '../scripts/card-preview/node_modules/playwright'));

const BASE = process.env.RETOUCH_BASE || 'http://127.0.0.1:8899';
const LANGS = ['zh-Hant', 'zh-Hans', 'en', 'ja', 'ko'];
const EXPECTED = {
  'zh-Hant': {
    heads: ['年柱', '月柱', '日柱', '時柱'],
    page: '先排準，再解讀。',
    htmlLang: 'zh-Hant',
  },
  'zh-Hans': {
    heads: ['年柱', '月柱', '日柱', '时柱'],
    page: '先排准，再解读。',
    htmlLang: 'zh-Hans',
  },
  en: {
    heads: ['Year pillar', 'Month pillar', 'Day pillar', 'Hour pillar'],
    page: 'Get the chart right first, then read it.',
    htmlLang: 'en-US',
  },
  ja: {
    heads: ['年柱', '月柱', '日柱', '時柱'],
    page: 'まず正確に命盤を作り、それから読み解きます。',
    htmlLang: 'ja',
  },
  ko: {
    heads: ['연주(年柱)', '월주(月柱)', '일주(日柱)', '시주(時柱)'],
    page: '먼저 정확하게 세우고, 그다음에 풀이합니다.',
    htmlLang: 'ko',
  },
};

async function fillBirth(page) {
  const friend = page.getByRole('button', { name: /親朋好友|亲朋好友|Friend or family|親しい人|가족/ });
  if (await friend.count()) await friend.first().click();
  const name = page.locator('input').first();
  if (await name.count()) await name.fill('親朋好友');
  await page.locator('input[aria-label="民國年"], input[aria-label="民国年"], input[aria-label="Year (ROC or Gregorian)"], input[aria-label="연도(민국 또는 서기)"], input[aria-label="年"]').first().fill('79');
  await page.locator('input[aria-label="月份"], input[aria-label="Month"], input[aria-label="월"], input[aria-label="月"]').first().fill('1');
  await page.locator('input[aria-label="日期"], input[aria-label="Day"], input[aria-label="일"], input[aria-label="日"]').first().fill('1');
  await page.getByRole('button', { name: /女性|Female|여성|女性/ }).first().click();
  await page.getByRole('button', { name: /我知道出生時辰|我知道出生时辰|I know the birth time|出生時刻を知っている|출생 시간을 알고/ }).first().click();
  const hourBtn = page.getByRole('button', { name: /午時|午时|Wu \(午\)|お\(午\)|午の刻|오\(午\)시|午/ }).first();
  await hourBtn.waitFor();
  await hourBtn.click();
}

async function switchLang(page, value) {
  const trigger = page.locator('[data-language-picker] button').first();
  await trigger.click();
  await page.locator(`[data-language-option="${value}"]`).click();
}

async function readBazi(page) {
  return page.evaluate(() => {
    const table = document.querySelector('[data-bazi-pillar-table="true"]');
    const heads = [...(table?.querySelectorAll('th') || [])].map((th) => (th.textContent || '').replace(/\s+/g, ' ').trim());
    return {
      heads,
      htmlLang: document.documentElement.lang,
      body: document.body.innerText,
      wbr: Boolean(table?.querySelector('wbr')),
    };
  });
}

async function waitForLanguage(page, lang) {
  const expected = EXPECTED[lang];
  const deadline = Date.now() + 15000;
  let last = null;
  while (Date.now() < deadline) {
    last = await readBazi(page);
    const headsOk = expected.heads.every((head, index) => last.heads[index] === head);
    const pageOk = last.body.includes(expected.page);
    if (headsOk && pageOk && last.htmlLang === expected.htmlLang) return last;
    await page.waitForTimeout(200);
  }
  throw new Error(`語言未跟上 ${lang}: ${JSON.stringify({ heads: last?.heads, htmlLang: last?.htmlLang, pageFound: last?.body?.includes(expected.page), snippet: last?.body?.slice(0, 180) })}`);
}

const pairs = [];
for (const from of LANGS) {
  for (const to of LANGS) {
    if (from === to) continue;
    if (from === 'ko' || to === 'ko') pairs.push([from, to]);
  }
}

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const bazi = await context.newPage();
bazi.setDefaultTimeout(120000);
await bazi.goto(`${BASE}/bazi`, { waitUntil: 'domcontentloaded' });
await fillBirth(bazi);
await bazi.getByRole('button', { name: /立即開始|立即开始|開始分析|查看今日結果|重新分析|Start now|Get started|지금 시작하기|始める/ }).click();
await bazi.locator('[data-bazi-five-card="true"]').waitFor();
const fullBtn = bazi.getByRole('button', { name: /完整傳統八字命盤|完整命盤|完整命盘|Full traditional Ba Zi chart|전체 전통 사주팔자 명반|伝統的な八字命盤の全体|Full chart/ });
if (await fullBtn.count()) {
  await fullBtn.first().click();
  await bazi.locator('[data-bazi-pillar-table="true"]').waitFor();
}

const home = await context.newPage();
home.setDefaultTimeout(60000);
await home.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await home.locator('[data-language-picker]').waitFor();

const results = [];
for (const [from, to] of pairs) {
  await switchLang(home, from);
  await waitForLanguage(bazi, from);
  await switchLang(home, to);
  const after = await waitForLanguage(bazi, to);
  results.push({ from, to, heads: after.heads, htmlLang: after.htmlLang, ok: true });
  console.log(`PASS ${from} → ${to}  heads=${after.heads.join('|')}`);
}

await browser.close();
console.log(JSON.stringify({ pairs: results.length, results }, null, 2));
