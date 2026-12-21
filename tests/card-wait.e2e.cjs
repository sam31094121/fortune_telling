// Run with Playwright available via NODE_PATH and local Chrome. No customer profile.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = 'http://localhost:8888';
const cards = '/tarot /red-luan-heartbeat /numerology /ghost-asura /insight /match /music /zodiac /bazi /nameology /nameology?mode=bazi /dual-chart /star-beasts /3D /nine-grid /twenty-five-grid'.split(' ');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function check(browser, path, width) {
  const mobile = width === 390;
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 900 }, isMobile: mobile,
    hasTouch: mobile, serviceWorkers: 'block',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(35000);
  let armed = false;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  let delayed = false;
  let responseAt = 0;
  const target = path.split('?')[0];
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== base || request.method() !== 'GET' || /guestbook|counter|home-trust|visitor/.test(url.pathname)) return route.abort();
    if (armed && url.pathname === target) {
      delayed = true;
      await Promise.all([sleep(1500), Promise.race([gate, sleep(4200)])]);
    }
    await route.continue().catch(() => {});
  });
  page.on('response', response => {
    if (armed && new URL(response.url()).pathname === target) responseAt = Date.now();
  });
  try {
    console.log('START',width,path);
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('.home-feature-stack') && !document.documentElement.hasAttribute('data-card-opening'));
    await page.waitForLoadState('load');
    if (['/ghost-asura', '/star-beasts'].includes(path)) {
      // Lazy cards can move after home artwork and translated text settle.
      await page.waitForFunction(route => {
        const stack = document.querySelector('.home-feature-stack');
        if (!stack) return false;
        if (stack.querySelector('a[href="' + route + '"]')) return true;
        stack.querySelectorAll(':scope > div')[route === '/ghost-asura' ? 0 : 1]?.scrollIntoView({ block: 'center', behavior: 'instant' });
        return false;
      }, path, { polling: 400 });
    }
    const link = page.locator('.home-feature-stack a[href="' + path + '"]');
    await link.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await page.evaluate(() => {
      document.addEventListener('click', () => {
        const t = performance.now();
        window.samples = [];
        function sample() {
          const el = document.querySelector('[data-card-wait]');
          window.samples.push([Math.round(performance.now() - t), !!el?.offsetWidth]);
          if (performance.now() - t < 1300) requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      }, { capture: true, once: true });
    });
    armed = true;
    const action = link[mobile ? 'tap' : 'click']({ noWaitAfter: true, timeout: 15000 }).catch(error => error);
    await page.waitForFunction(() => window.samples?.length, null, {timeout: 16000, polling: 50});
    await sleep(800);
    const samples = await page.evaluate(() => window.samples);
    assert.ok(samples?.length && samples.every(([, visible]) => visible), 'feedback missing');
    if (process.env.WAIT_SHOTS && path === '/tarot') {
      await page.screenshot({ path: process.env.WAIT_SHOTS + '/wait-' + width + '.png' });
    }
    release();
    const failure = await action;
    if (failure) throw failure;
    await page.waitForFunction(route => location.pathname === route && !document.querySelector('.home-feature-stack,[data-testid=route-loading]') &&
      !document.querySelector('[data-card-wait]')?.offsetWidth && document.body.innerText.trim().length > 5, target, {timeout: 60000});
    assert.ok(delayed && responseAt, 'no delayed request');
    assert.doesNotMatch(await page.locator('body').innerText(), /SYSTEM RECOVERING|Application error|Internal Server Error/);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.equal(overflow, 0);
    console.log('PASS', width, path, 'first/last sample ms', samples[0][0], samples.at(-1)[0], 'response to content ms', Date.now()-responseAt, 'overflow', overflow);
  } catch (error) {
    console.log('FAIL', width, path, error.message.slice(0,130));
    process.exitCode = 1;
  } finally {
    release();
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const path of cards.filter(path => !process.env.WAIT_ONLY || process.env.WAIT_ONLY.split(' ').includes(path))) {
      await Promise.all([390,1440].map(width => check(browser, path, width)));
    }
  } finally { await browser.close(); }
})();
