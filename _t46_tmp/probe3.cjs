const { chromium } = require('C:/Users/DRAGON/Desktop/命理/_stickiness-verify/node_modules/playwright-core');
const fs = require('fs');
const OUT = 'C:/Users/DRAGON/Desktop/命理/_t46_tmp/shots';
fs.mkdirSync(OUT, { recursive: true });
async function fill(page) {
  await page.getByLabel('民國年').fill('79');
  await page.getByLabel('月份').fill('6');
  await page.getByLabel('日期').fill('15');
  await page.getByRole('button', { name: /男性/ }).first().click();
  await page.getByRole('button', { name: /我知道出生時辰/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /午時/ }).first().click();
  await page.waitForTimeout(200);
  await page.locator('button[type=submit]').first().click();
  await page.waitForTimeout(800);
  const confirmBtn = page.locator('button').filter({ hasText: /確認|確定|直接排盤|繼續/ }).first();
  if (await confirmBtn.count()) await confirmBtn.click().catch(()=>{});
}
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('http://localhost:8888/dual-chart', { waitUntil: 'networkidle' });
  await fill(page);
  await page.waitForSelector('table[class*=annualGrid]', { timeout: 40000 });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const cur = [...document.querySelectorAll('[data-current-year]')].map(e => ({ tag: e.tagName, dc: e.getAttribute('data-current-year'), txt: e.textContent.trim().slice(0, 80), bg: getComputedStyle(e).backgroundImage.slice(0, 80), color: getComputedStyle(e).color }));
    const els = [...document.querySelectorAll('[data-element]')].map(e => ({ tag: e.tagName, el: e.getAttribute('data-element'), cls: String(e.className).slice(0, 60), txt: e.textContent.trim().slice(0, 20), color: getComputedStyle(e).color, fill: getComputedStyle(e).fill, visible: !!(e.offsetWidth || e.offsetHeight) }));
    return { cur, els: els.filter(e => e.visible).slice(0, 80), scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log('errors', JSON.stringify(errors));
  await page.screenshot({ path: OUT + '/dual-full-1280.png', fullPage: true });
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
