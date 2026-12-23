
const { chromium } = require('C:/Users/DRAGON/Desktop/命理/_stickiness-verify/node_modules/playwright-core');
async function fill(page) {
  await page.getByLabel('民國年').fill('79');
  await page.getByLabel('月份').fill('7');
  await page.getByLabel('日期').fill('15');
  await page.getByRole('button', { name: /男性/ }).first().click();
  await page.getByRole('button', { name: /我知道出生時辰/ }).click();
  await page.waitForTimeout(500);
  const hours = await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetWidth).map(b => (b.innerText||'').trim().replace(/\s+/g,' ').slice(0,20)));
  console.log('hours', JSON.stringify(hours));
  const h = page.getByRole('button', { name: /午時/ }).first();
  if (await h.count()) await h.click();
  await page.waitForTimeout(300);
}
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  for (const path of ['/bazi', '/dual-chart']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto('http://localhost:8888' + path, { waitUntil: 'networkidle' });
    await fill(page);
    await page.locator('button[type=submit]').first().click();
    await page.waitForTimeout(1500);
    // possible confirm dialog
    const btns = await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetWidth).map(b => (b.innerText||'').trim().replace(/\s+/g,' ').slice(0,24)));
    console.log('after submit', path, JSON.stringify(btns));
    const confirm = page.getByRole('button', { name: /確認|確定|開始排盤|繼續/ }).first();
    if (await confirm.count()) { await confirm.click().catch(()=>{}); }
    await page.waitForTimeout(12000);
    const found = await page.evaluate(() => ({
      seasonStar: document.querySelectorAll('[class*=seasonStar]').length,
      orbit: [...document.querySelectorAll('button')].filter(b => /五行詳細分析/.test(b.getAttribute('aria-label')||'')).length,
      texts: [...document.querySelectorAll('[class*=seasonStar] text')].map(t => t.textContent),
      brush: [...document.querySelectorAll('[class*=seasonBrush]')].slice(0,3).map(t => getComputedStyle(t).fontFamily),
    }));
    console.log(path, JSON.stringify(found));
    await page.screenshot({ path: 'C:/Users/DRAGON/Desktop/命理/_t44_tmp/' + path.slice(1) + '-result.png', fullPage: true });
    const star = page.locator('[class*=seasonStar]').first();
    if (await star.count()) await star.screenshot({ path: 'C:/Users/DRAGON/Desktop/命理/_t44_tmp/' + path.slice(1) + '-star.png' });
    await page.close();
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
