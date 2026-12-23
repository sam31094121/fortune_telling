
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
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /午時/ }).first().click();
  await page.waitForTimeout(200);
  await page.locator('button[type=submit]').first().click();
  await page.waitForTimeout(600);
  const confirmBtn = page.locator('button').filter({ hasText: /確認|確定|直接排盤|繼續/ }).first();
  if (await confirmBtn.count()) await confirmBtn.click().catch(()=>{});
  await page.waitForSelector('[class*=seasonStar]', { timeout: 25000 });
  const star = page.locator('[class*=seasonStar]').first();
  await star.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const info = await page.evaluate(() => {
    const f = document.querySelector('[class*=seasonStar]');
    const texts = [...f.querySelectorAll('text')].map(t => ({ txt: t.textContent, cls: t.getAttribute('class'), ff: getComputedStyle(t).fontFamily, fs: t.getAttribute('font-size') }));
    return { count: texts.length, texts };
  });
  console.log(JSON.stringify(info));
  await star.screenshot({ path: 'C:/Users/DRAGON/Desktop/命理/_t44_tmp/dual-star-before.png' });
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
