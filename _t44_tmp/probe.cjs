
const { chromium } = require('C:/Users/DRAGON/Desktop/命理/_stickiness-verify/node_modules/playwright-core');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  for (const path of ['/bazi', '/dual-chart']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto('http://localhost:8888' + path, { waitUntil: 'networkidle' });
    const info = await page.evaluate(() => [...document.querySelectorAll('input,select,button')].map(e => ({ tag: e.tagName, type: e.getAttribute('type'), name: e.getAttribute('name'), id: e.id, aria: e.getAttribute('aria-label'), text: (e.innerText||'').trim().slice(0,30), vis: !!(e.offsetWidth||e.offsetHeight) })));
    console.log('=====', path); console.log(JSON.stringify(info));
    await page.screenshot({ path: 'C:/Users/DRAGON/Desktop/命理/_t44_tmp/' + path.slice(1) + '-form.png' });
    await page.close();
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
