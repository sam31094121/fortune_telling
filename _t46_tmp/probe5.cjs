const { chromium } = require('C:/Users/DRAGON/Desktop/命理/_stickiness-verify/node_modules/playwright-core');
const OUT = 'C:/Users/DRAGON/Desktop/命理/_t46_tmp/shots';
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto('http://localhost:8888/dual-chart', { waitUntil: 'networkidle' });
  await page.getByLabel('民國年').fill('79');
  await page.getByLabel('月份').fill('6');
  await page.getByLabel('日期').fill('15');
  await page.getByRole('button', { name: /男性/ }).first().click();
  await page.getByRole('button', { name: /我知道出生時辰/ }).click();
  await page.waitForTimeout(500);
  const btns = await page.evaluate(() => [...document.querySelectorAll('button')].map(e => (e.textContent || '').trim().slice(0, 25)));
  console.log(JSON.stringify(btns));
  await page.screenshot({ path: OUT + '/dual-hour.png', fullPage: true });
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
