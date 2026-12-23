const { chromium } = require('C:/Users/DRAGON/Desktop/命理/_stickiness-verify/node_modules/playwright-core');
const OUT = 'C:/Users/DRAGON/Desktop/命理/_t46_tmp/shots';
async function fill(page, hourKnown = true) {
  await page.getByLabel('民國年').fill('79');
  await page.getByLabel('月份').fill('6');
  await page.getByLabel('日期').fill('15');
  await page.getByRole('button', { name: /男性/ }).first().click();
  if (hourKnown) {
    await page.getByRole('button', { name: /我知道出生時辰/ }).click();
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: /^午時/ }).first().click();
    await page.waitForTimeout(300);
  }
  await page.locator('button[type=submit]').first().click();
  await page.waitForTimeout(600);
  const confirmBtn = page.locator('xpath=//nonexistent');
  if (await confirmBtn.count()) await confirmBtn.click().catch(()=>{});
}
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  await page.goto('http://localhost:8888/dual-chart', { waitUntil: 'networkidle' });
  await fill(page);
  await page.waitForSelector('[data-current-year]', { timeout: 40000, state: 'attached' });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const desc = e => ({ tag: e.tagName, dc: e.getAttribute('data-current-year'), el: e.getAttribute('data-current-year-element'), txt: e.textContent.trim().slice(0, 60), color: getComputedStyle(e).color, childColors: [...new Set([...e.querySelectorAll('*')].map(c => getComputedStyle(c).color + (c.hasAttribute('data-element') ? '[el=' + c.getAttribute('data-element') + ']' : '')))].slice(0, 12) });
    const cur = [...document.querySelectorAll('[data-current-year]')].map(desc);
    const els = [...document.querySelectorAll('[data-element], .pillarElement')].filter(e => e.offsetWidth || e.offsetHeight).map(e => ({ tag: e.tagName, el: e.getAttribute('data-element'), cls: String(e.getAttribute('class')).slice(0, 50), txt: e.textContent.trim().slice(0, 12), color: getComputedStyle(e).color }));
    // find text nodes that are exactly 金木水火土
    const labels = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n; while ((n = walker.nextNode())) { const t = n.textContent.trim(); if (/^[金木水火土]$/.test(t)) { const p = n.parentElement; if (p.offsetWidth || p.offsetHeight) labels.push({ t, tag: p.tagName, cls: String(p.getAttribute('class')).slice(0, 50), color: getComputedStyle(p).color, ctx: (p.parentElement.textContent || '').trim().slice(0, 30) }); } }
    const tables = [...document.querySelectorAll('table[class*=annualGrid]')].map(t => t.textContent.trim().slice(0, 120));
    return { cur, els, labels, tables, scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log('errors', JSON.stringify(errors));
  const tables = page.locator('table[class*=annualGrid]');
  await tables.first().scrollIntoViewIfNeeded();
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
