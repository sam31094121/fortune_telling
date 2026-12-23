const { chromium } = require('C:/Users/DRAGON/Desktop/命理/_stickiness-verify/node_modules/playwright-core');
const OUT = 'C:/Users/DRAGON/Desktop/命理/_t46_tmp/shots';
async function fill(page) {
  await page.getByLabel('民國年').fill('79');
  await page.getByLabel('月份').fill('6');
  await page.getByLabel('日期').fill('15');
  await page.getByRole('button', { name: /男性/ }).first().click();
  await page.getByRole('button', { name: /我知道出生時辰/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /^午時/ }).first().click();
  await page.waitForTimeout(300);
  await page.locator('button[type=submit]').first().click();
}
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto('http://localhost:8888/dual-chart', { waitUntil: 'networkidle' });
  await fill(page);
  await page.waitForSelector('[data-current-year]', { timeout: 40000, state: 'attached' });
  await page.waitForTimeout(1500);
  const labels = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.pillarElement, [data-element-label], .shenshaImagery small').forEach(e => { if (e.offsetWidth || e.offsetHeight) out.push({ cls: String(e.getAttribute('class')).slice(0, 40), el: e.getAttribute('data-element') || e.getAttribute('data-element-label'), txt: e.textContent.trim().slice(0, 10), color: getComputedStyle(e).color }); });
    return out;
  });
  console.log(JSON.stringify(labels));
  const t = page.locator('table[class*=annualGrid]').nth(1);
  await t.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await t.screenshot({ path: OUT + '/dual-annual-1280.png' });
  // neighbour tables
  const side = page.locator('[class*=baziSidebar]').first();
  await side.screenshot({ path: OUT + '/dual-sidebar-1280.png' });
  const flow = page.locator('[data-flow-year="2026"]').first();
  if (await flow.count()) { await flow.scrollIntoViewIfNeeded(); await flow.screenshot({ path: OUT + '/dual-flow-2026-1280.png' }); }
  const strip = page.locator('[aria-label="流年一句話"]').first();
  if (await strip.count()) { await strip.scrollIntoViewIfNeeded(); await strip.screenshot({ path: OUT + '/dual-strip-1280.png' }); }
  // open 流年神煞 fold if collapsed
  const fold = page.locator('summary').filter({ hasText: '流年神煞' }).first();
  if (await fold.count()) { await fold.click().catch(()=>{}); await page.waitForTimeout(500); const sec = page.locator('[aria-label="流年神煞內容"]').first(); await sec.scrollIntoViewIfNeeded(); await sec.screenshot({ path: OUT + '/dual-flowsection-1280.png' }); }
  // print preview bazi
  await page.getByRole('button', { name: '列印八字' }).click();
  await page.waitForTimeout(1500);
  const pl = await page.evaluate(() => [...document.querySelectorAll('.pillarElement')].filter(e => e.offsetWidth || e.offsetHeight).map(e => e.getAttribute('data-element') + ':' + getComputedStyle(e).color));
  console.log('print pillarElement', JSON.stringify(pl), 'print current', await page.locator('[data-current-year]').count());
  const pt = page.locator('table[class*=annualGrid]').nth(1);
  if (await pt.count()) { await pt.scrollIntoViewIfNeeded(); await pt.screenshot({ path: OUT + '/dual-print-annual-1280.png' }); }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
