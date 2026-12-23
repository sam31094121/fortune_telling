
const { chromium } = require('C:/Users/DRAGON/Desktop/命理/_stickiness-verify/node_modules/playwright-core');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto('http://localhost:8888/dual-chart', { waitUntil: 'networkidle' });
  await page.getByLabel('民國年').fill('79');
  await page.getByLabel('月份').fill('6');
  await page.getByLabel('日期').fill('15');
  await page.getByRole('button', { name: /男性/ }).first().click();
  await page.getByRole('button', { name: /我知道出生時辰/ }).click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: /午時/ }).first().click();
  await page.locator('button[type=submit]').first().click();
  await page.waitForSelector('svg[aria-label*="五行相生相剋"]', { timeout: 15000 });
  const svg = page.locator('svg[aria-label*="五行相生相剋"]').first();
  const fig = svg.locator('..');
  await fig.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await fig.screenshot({ path: 'C:/Users/DRAGON/Desktop/命理/_t44_tmp/dual-star-before.png' });
  console.log(await page.evaluate(() => {
    const s = document.querySelector('svg[aria-label*="五行相生相剋"]');
    return { cls: s.parentElement.className, texts: [...s.querySelectorAll('text')].map(t => t.textContent) };
  }));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
