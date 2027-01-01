const { chromium } = require('../scripts/card-preview/node_modules/playwright');
const assert = require('node:assert/strict');

const BASE = process.env.HOME_TRUST_BASE || 'http://localhost:8888';
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';
const VIEWPORTS = [
  { name: 'phone-360', width: 360, height: 800 },
  { name: 'phone-390', width: 390, height: 844 },
  { name: 'desktop', width: 1280, height: 800 },
];

function snapshot(counts) {
  return { ok: true, epoch: 'home-20261108-v2', ...counts };
}

async function waitForButtonEnabled(button) {
  for (let i = 0; i < 200; i++) {
    if (await button.isEnabled()) return;
    await button.page().waitForTimeout(50);
  }
  throw new Error('按鈕仍在送出中');
}

async function waitForCountsReady(strip) {
  const agree = strip.locator('.home-ai-feedback-stat--like .top-feedback-count');
  const button = strip.getByRole('button', { name: '我認同', exact: true });
  for (let i = 0; i < 200; i++) {
    const agreeText = ((await agree.textContent()) || '').trim();
    if (/^\d+$/.test(agreeText) && await button.isEnabled()) return button;
    await strip.page().waitForTimeout(50);
  }
  throw new Error('信任數字尚未就緒：' + await strip.innerText());
}

async function assertStatusText(page, expected) {
  const notes = page.locator('[data-home-trust-status]');
  await notes.first().waitFor({ timeout: 8000 });
  const count = await notes.count();
  assert.ok(count >= 2, '信任卡與瀏覽卡都應有狀態列');
  for (let i = 0; i < count; i++) {
    const note = notes.nth(i);
    const info = await note.evaluate((el) => {
      const cs = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return {
        text: (el.textContent || '').trim(),
        fontSize: parseFloat(cs.fontSize),
        fontWeight: Number(cs.fontWeight),
        whiteSpace: cs.whiteSpace,
        overflow: cs.overflow,
        textOverflow: cs.textOverflow,
        height: rect.height,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
      };
    });
    assert.equal(info.text, expected);
    assert.ok(info.fontSize >= 14, '狀態文字至少 14px，實際 ' + info.fontSize);
    assert.ok(info.fontWeight >= 600, '狀態文字應為粗體，實際 ' + info.fontWeight);
    assert.equal(info.whiteSpace, 'nowrap');
    assert.notEqual(info.textOverflow, 'ellipsis');
    assert.ok(info.scrollWidth <= info.clientWidth + 1, '狀態文字不可橫向溢出：' + JSON.stringify(info));
    assert.ok(info.scrollHeight <= info.clientHeight + 1, '狀態文字不可被裁切：' + JSON.stringify(info));
    assert.ok(Math.abs(info.height - 26) <= 1.5, '狀態列高度應固定為 26px，實際 ' + info.height);
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const viewport of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        userAgent: viewport.width < 800 ? IPHONE_UA : undefined,
        isMobile: viewport.width < 800,
        hasTouch: viewport.width < 800,
        serviceWorkers: 'block',
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(String(error)));

      let mode = 'hold';
      let releaseHold = () => {};
      const holdGate = new Promise(resolve => { releaseHold = resolve; });
      const counts = { agreeCount: 4, disagreeCount: 1, viewCount: 10, revision: 15 };
      await page.route(/\/api\/home-trust(?:\/[^?]*)?(?:\?.*)?$/, async route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (mode === 'hold') {
          await holdGate;
        }
        if (mode === 'down') {
          return route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ ok: false, message: '暫時無法取得，請稍後重試。' }),
          });
        }
        if (mode === 'limit' && path.endsWith('/agree')) {
          return route.fulfill({
            status: 429,
            contentType: 'application/json',
            body: JSON.stringify({ ok: false, message: '操作太頻繁，請稍後再試。' }),
          });
        }
        if (request.method() === 'GET' && path === '/api/home-trust') {
          return route.fulfill({ json: snapshot(counts) });
        }
        const kind = path.split('/').at(-1);
        if (kind === 'agree' || kind === 'disagree' || kind === 'view') {
          counts[kind + 'Count'] += 1;
          counts.revision += 1;
          return route.fulfill({ json: { ...snapshot(counts), applied: true } });
        }
        return route.fulfill({ json: { success: true } });
      });

      await page.addInitScript(() => {
        window.localStorage.setItem('home-trust-fallback-v1', JSON.stringify({
          cachedServer: { epoch: 'home-20261108-v2', agreeCount: 4, disagreeCount: 1, viewCount: 10, revision: 15 },
          localAgree: 0, localDisagree: 0, localView: 0, lastVote: null,
          appliedEventIds: [], pendingVotes: [], pendingFeedback: [],
        }));
      });

      await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 120000 });
      const strip = page.locator('#home-trust-strip');
      await strip.scrollIntoViewIfNeeded();
      await strip.getByText('確認中・此裝置紀錄').first().waitFor({ timeout: 8000 });
      await assertStatusText(page, '確認中・此裝置紀錄');
      const checkingHeight = await strip.locator('[data-home-trust-status]').first().evaluate(el => el.getBoundingClientRect().height);

      mode = 'cloud';
      releaseHold();
      await waitForCountsReady(strip);
      const afterReady = await strip.locator('[data-home-trust-status]').first().evaluate(el => el.getBoundingClientRect().height);
      assert.ok(Math.abs(afterReady - checkingHeight) <= 1.5, viewport.name + ' 狀態切換後高度不可跳動');

      mode = 'limit';
      const agree = await waitForCountsReady(strip);
      const heightBeforeLimit = await strip.evaluate(el => el.getBoundingClientRect().height);
      await agree.click();
      await waitForButtonEnabled(agree);
      await strip.getByText('操作太頻繁，請稍後再試。').first().waitFor({ timeout: 5000 });
      assert.equal(await agree.isEnabled(), true, '429 後按鈕不可卡住');
      const heightAfterLimit = await strip.evaluate(el => el.getBoundingClientRect().height);
      assert.ok(Math.abs(heightAfterLimit - heightBeforeLimit) <= 1.5, viewport.name + ' 顯示 429 提示後信任區高度不可改變');
      await agree.click();
      await waitForButtonEnabled(agree);
      await strip.getByText('操作太頻繁，請稍後再試。').first().waitFor({ timeout: 5000 });
      assert.equal(await agree.isEnabled(), true, '再次 429 後按鈕仍可按');

      mode = 'down';
      await page.reload({ waitUntil: 'domcontentloaded' });
      const downStrip = page.locator('#home-trust-strip');
      await downStrip.scrollIntoViewIfNeeded();
      await downStrip.getByText('暫時離線，僅顯示此裝置紀錄').first().waitFor({ timeout: 8000 });
      await assertStatusText(page, '暫時離線，僅顯示此裝置紀錄');

      assert.deepEqual(errors, [], viewport.name + ' 不應出現頁面錯誤');
      await context.close();
    }
    console.log(JSON.stringify({ passed: true }));
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
