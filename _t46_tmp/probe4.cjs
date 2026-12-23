const { chromium } = require('C:/Users/DRAGON/Desktop/命理/_stickiness-verify/node_modules/playwright-core');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto('http://localhost:8888/dual-chart', { waitUntil: 'networkidle' });
  const labels = await page.evaluate(() => [...document.querySelectorAll('input,select,button')].map(e => ({ tag: e.tagName, type: e.getAttribute('type'), id: e.id, name: e.getAttribute('name'), aria: e.getAttribute('aria-label'), ph: e.getAttribute('placeholder'), txt: (e.textContent || '').trim().slice(0, 30), label: e.id ? (document.querySelector('label[for="' + e.id + '"]') || {}).textContent : undefined })));
  console.log(JSON.stringify(labels));
  await page.screenshot({ path: 'C:/Users/DRAGON/Desktop/命理/_t46_tmp/shots/dual-form.png', fullPage: true });
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
