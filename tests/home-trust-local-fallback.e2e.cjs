const { chromium } = require('../scripts/card-preview/node_modules/playwright');
const assert = require('node:assert/strict');

const BASE = process.env.HOME_TRUST_BASE || 'http://localhost:8888';
const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone-390', width: 390, height: 844 },
  { name: 'phone-360', width: 360, height: 740 },
];

function snapshot(counts) {
  return { ok: true, epoch: 'home-20261108-v2', ...counts };
}

async function withPage(browser, viewport, handler) {
  const page = await browser.newPage({ viewport, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  try {
    await handler(page, errors);
  } finally {
    await page.close();
  }
}

async function openHome(page) {
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  const strip = page.locator('#home-trust-strip');
  await strip.scrollIntoViewIfNeeded();
  return strip;
}

async function waitForEnabled(strip, label) {
  const button = strip.getByRole('button', { name: label, exact: true });
  for (let i = 0; i < 200; i++) {
    if (await button.isEnabled()) return button;
    await strip.page().waitForTimeout(50);
  }
  throw new Error(label + ' 仍無法操作：' + await strip.innerText());
}

async function assertNoOverflow(page) {
  const overflow = await page.evaluate(() => {
    const strip = document.querySelector('#home-trust-strip');
    if (!strip) return { missing: true };
    const rect = strip.getBoundingClientRect();
    return {
      missing: false,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      stripRight: rect.right,
      stripLeft: rect.left,
    };
  });
  assert.equal(overflow.missing, false, '首頁信任區應存在');
  assert.ok(overflow.scrollWidth <= overflow.clientWidth + 1, '頁面不可橫向溢出');
  assert.ok(overflow.stripLeft >= -1, '信任區不可超出左緣');
  assert.ok(overflow.stripRight <= overflow.clientWidth + 1, '信任區不可超出右緣');
}

function isIgnorableConsole(text) {
  return /Failed to load resource|net::ERR_|503 \(Service Unavailable\)|Download the React DevTools/i.test(text);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const report = [];
  try {
    for (const viewport of VIEWPORTS) {
      await withPage(browser, viewport, async (page, errors) => {
        let mode = 'cloud';
        const counts = { agreeCount: 4, disagreeCount: 1, viewCount: 10, revision: 15 };
        await page.route(/\/api\/home-trust(?:\/[^?]*)?(?:\?.*)?$/, async route => {
          const request = route.request();
          const path = new URL(request.url()).pathname;
          if (mode === 'down') {
            return route.fulfill({
              status: 503,
              contentType: 'application/json',
              body: JSON.stringify({ ok: false, message: '暫時無法取得，請稍後重試。' }),
            });
          }
          if (request.method() === 'GET' && path === '/api/home-trust') {
            return route.fulfill({ json: snapshot(counts) });
          }
          if (path.endsWith('/feedback')) {
            return route.fulfill({ json: { success: true, message: '回饋已收到，感謝你的意見。' } });
          }
          const kind = path.split('/').at(-1);
          counts[kind + 'Count'] += 1;
          counts.revision += 1;
          return route.fulfill({ json: { ...snapshot(counts), applied: true } });
        });

        const strip = await openHome(page);
        const agree = await waitForEnabled(strip, '我認同');
        await agree.click();
        await page.waitForTimeout(200);
        const afterCloudAgree = await strip.innerText();
        assert.match(afterCloudAgree, /認同/);
        const cached = await page.evaluate(() => window.localStorage.getItem('home-trust-fallback-v1'));
        assert.ok(cached, '雲端成功後應寫入快取');
        const cachedJson = JSON.parse(cached);
        assert.equal(cachedJson.cachedServer.agreeCount, counts.agreeCount);

        mode = 'down';
        await page.reload({ waitUntil: 'domcontentloaded' });
        const downStrip = await openHome(page);
        const downText = await downStrip.innerText();
        assert.doesNotMatch(downText, /暫時無法取得|503|Supabase|API|localStorage|env/i);
        const downAgree = await waitForEnabled(downStrip, '我認同');
        const beforeAgree = Number((await downStrip.locator('.home-ai-feedback-stat--like .top-feedback-count').innerText()).trim());
        await downAgree.click();
        await page.waitForTimeout(200);
        const afterAgree = Number((await downStrip.locator('.home-ai-feedback-stat--like .top-feedback-count').innerText()).trim());
        assert.equal(afterAgree, beforeAgree + 1);

        const downDisagree = await waitForEnabled(downStrip, '我不認同');
        const beforeDisagree = Number((await downStrip.locator('.home-ai-feedback-stat--disagree .top-feedback-count').innerText()).trim());
        await downDisagree.click();
        await page.waitForTimeout(200);
        const afterDisagree = Number((await downStrip.locator('.home-ai-feedback-stat--disagree .top-feedback-count').innerText()).trim());
        assert.equal(afterDisagree, beforeDisagree + 1);

        await page.reload({ waitUntil: 'domcontentloaded' });
        const reloadStrip = await openHome(page);
        await waitForEnabled(reloadStrip, '我認同');
        assert.equal(Number((await reloadStrip.locator('.home-ai-feedback-stat--like .top-feedback-count').innerText()).trim()), afterAgree);
        assert.equal(Number((await reloadStrip.locator('.home-ai-feedback-stat--disagree .top-feedback-count').innerText()).trim()), afterDisagree);
        const viewCount = Number((await reloadStrip.locator('[data-visitor-counter-count]').innerText()).trim());
        assert.ok(viewCount >= 1, '備援瀏覽次數應可顯示');

        await reloadStrip.getByRole('button', { name: '意見回饋', exact: true }).click();
        await page.getByPlaceholder('想告訴我們哪裡可以更好嗎？可以直接寫。').fill('畫面清楚，謝謝');
        await page.getByRole('button', { name: '送出', exact: true }).click();
        await page.getByText('收到，謝謝你願意留下意見。').waitFor({ timeout: 5000 });
        const storedFeedback = await page.evaluate(() => window.localStorage.getItem('home-trust-fallback-v1'));
        assert.match(storedFeedback, /畫面清楚，謝謝/);

        mode = 'cloud';
        counts.agreeCount = 30;
        counts.disagreeCount = 6;
        counts.viewCount = 80;
        counts.revision = 116;
        await page.reload({ waitUntil: 'domcontentloaded' });
        const recovered = await openHome(page);
        await waitForEnabled(recovered, '我認同');
        await page.waitForTimeout(300);
        assert.equal(Number((await recovered.locator('.home-ai-feedback-stat--like .top-feedback-count').innerText()).trim()), 30);
        assert.equal(Number((await recovered.locator('.home-ai-feedback-stat--disagree .top-feedback-count').innerText()).trim()), 6);
        const recoveredView = Number((await recovered.locator('[data-visitor-counter-count]').innerText()).trim());
        assert.ok(recoveredView === 80 || recoveredView === 81, '恢復後應回到伺服器瀏覽次數，允許本次瀏覽加一');

        await assertNoOverflow(page);
        const realErrors = errors.filter(text => !isIgnorableConsole(text));
        assert.deepEqual(realErrors, [], viewport.name + ' 不應出現頁面錯誤');
        report.push({ viewport: viewport.name, cloudThenFallbackThenRecover: true, viewCount, recoveredView });
      });
    }

    await withPage(browser, VIEWPORTS[1], async (page, errors) => {
      await page.route(/\/api\/home-trust(?:\/[^?]*)?(?:\?.*)?$/, async route => route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ ok: false, message: '暫時無法取得，請稍後重試。' }),
      }));
      const strip = await openHome(page);
      await waitForEnabled(strip, '我認同');
      const text = await strip.innerText();
      assert.doesNotMatch(text, /暫時無法取得|載入中/);
      assert.equal(Number((await strip.locator('.home-ai-feedback-stat--like .top-feedback-count').innerText()).trim()), 0);
      assert.equal(Number((await strip.locator('.home-ai-feedback-stat--disagree .top-feedback-count').innerText()).trim()), 0);
      const viewCount = Number((await strip.locator('[data-visitor-counter-count]').innerText()).trim());
      assert.equal(viewCount, 1);
      await assertNoOverflow(page);
      const realErrors = errors.filter(text => !isIgnorableConsole(text));
      assert.deepEqual(realErrors, [], '無快取備援不應出現頁面錯誤');
      report.push({ viewport: 'phone-390-clean-start', viewCount, agreeCount: 0, disagreeCount: 0 });
    });

    console.log(JSON.stringify({ passed: true, report }, null, 2));
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
