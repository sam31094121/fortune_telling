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

async function readCountText(locator) {
  return ((await locator.textContent()) || '').trim();
}

async function waitForCountsReady(strip) {
  const agree = strip.locator('.home-ai-feedback-stat--like .top-feedback-count');
  const disagree = strip.locator('.home-ai-feedback-stat--disagree .top-feedback-count');
  const view = strip.locator('[data-visitor-counter-count]');
  const button = strip.getByRole('button', { name: '我認同', exact: true });
  for (let i = 0; i < 200; i++) {
    const agreeText = await readCountText(agree);
    const disagreeText = await readCountText(disagree);
    const viewText = await readCountText(view);
    if (/^\d+$/.test(agreeText) && /^\d+$/.test(disagreeText) && /^\d+$/.test(viewText) && await button.isEnabled()) {
      return {
        agree: Number(agreeText),
        disagree: Number(disagreeText),
        view: Number(viewText),
        button,
      };
    }
    await strip.page().waitForTimeout(50);
  }
  throw new Error('信任數字尚未就緒：' + await strip.innerText());
}

async function waitForEnabled(strip, label) {
  await waitForCountsReady(strip);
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
        const readCalls = [];
        const sent = [];
        await page.route('**/api/guestbook', route => route.fulfill({json:{messages:[]}}));
        await page.route(/\/api\/home-trust(?:\/[^?]*)?(?:\?.*)?$/, async route => {
          const request = route.request();
          const path = new URL(request.url()).pathname;
          if (request.method() === 'GET' && path === '/api/home-trust') readCalls.push(Date.now());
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
          sent.push(request.postDataJSON().eventId);
          counts[kind + 'Count'] += 1;
          counts.revision += 1;
          return route.fulfill({ json: { ...snapshot(counts), applied: true } });
        });

        const strip = await openHome(page);
        const ready = await waitForCountsReady(strip);
        const agree = ready.button;
        await agree.click();
        await page.waitForTimeout(200);
        const afterCloudAgree = await strip.innerText();
        assert.match(afterCloudAgree, /認同/);
        assert.doesNotMatch(afterCloudAgree, /暫時離線，僅顯示此裝置紀錄/);
        const cached = await page.evaluate(() => window.localStorage.getItem('home-trust-fallback-v1'));
        assert.ok(cached, '雲端成功後應寫入快取');
        const cachedJson = JSON.parse(cached);
        assert.equal(cachedJson.cachedServer.agreeCount, counts.agreeCount);
        assert.equal(readCalls.length, 1, viewport.name + ' 首次載入應只讀一次全站累計，實際 ' + readCalls.length);

        mode = 'down';
        const readsBeforeReload = readCalls.length;
        await page.reload({ waitUntil: 'domcontentloaded' });
        const downStrip = await openHome(page);
        await waitForCountsReady(downStrip);
        await downStrip.getByText('暫時離線，僅顯示此裝置紀錄').first().waitFor({ timeout: 5000 });
        const downText = await downStrip.innerText();
        assert.doesNotMatch(downText, /暫時無法取得|503|Supabase|API|localStorage|env/i);
        assert.match(downText, /暫時離線，僅顯示此裝置紀錄/);
        assert.equal(readCalls.length - readsBeforeReload, 1, viewport.name + ' 重新載入後讀取次數應共用為一次，實際 ' + (readCalls.length - readsBeforeReload));
        const downReady = await waitForCountsReady(downStrip);
        const downAgree = downReady.button;
        const beforeAgree = downReady.agree;
        await downAgree.click();
        await page.waitForTimeout(200);
        const afterAgreeReady = await waitForCountsReady(downStrip);
        const afterAgree = afterAgreeReady.agree;
        assert.equal(afterAgree, beforeAgree);

        const downDisagree = await waitForEnabled(downStrip, '我不認同');
        const beforeDisagree = (await waitForCountsReady(downStrip)).disagree;
        await downDisagree.click();
        await page.waitForTimeout(200);
        const afterDisagree = (await waitForCountsReady(downStrip)).disagree;
        assert.equal(afterDisagree, beforeDisagree);
        const pending = await page.evaluate(() => JSON.parse(localStorage.getItem('home-trust-fallback-v1')).pendingVotes);
        const votes = pending.filter(p => p.kind !== 'view');
        assert.deepEqual(votes.map(p => p.kind), ['agree','disagree']);

        await page.reload({ waitUntil: 'domcontentloaded' });
        const reloadStrip = await openHome(page);
        const reloaded = await waitForCountsReady(reloadStrip);
        assert.equal(reloaded.agree, afterAgree);
        assert.equal(reloaded.disagree, afterDisagree);
        const viewCount = reloaded.view;
        assert.ok(viewCount >= 1, '備援瀏覽次數應可顯示');

        await reloadStrip.getByRole('button', { name: '意見回饋', exact: true }).click();
        await page.getByPlaceholder('想告訴我們哪裡可以更好嗎？可以直接寫。').fill('畫面清楚，謝謝');
        await page.getByRole('button', { name: '送出', exact: true }).click();
        await page.getByText('目前暫時無法送出，已先存在此裝置，恢復後會自動補送').waitFor({ timeout: 5000 });
        assert.equal(await page.getByText('收到，謝謝你願意留下意見。').count(), 0);
        const storedFeedback = await page.evaluate(() => window.localStorage.getItem('home-trust-fallback-v1'));
        assert.match(storedFeedback, /畫面清楚，謝謝/);
        assert.match(storedFeedback, /clientId/);
        await page.getByRole('button', { name: '關閉', exact: true }).click();

        mode = 'cloud';
        counts.agreeCount = 30;
        counts.disagreeCount = 6;
        counts.viewCount = 80;
        counts.revision = 116;
        const flushed = [];
        await page.route(/\/api\/home-trust\/feedback(?:\?.*)?$/, async route => {
          flushed.push(route.request().postDataJSON());
          return route.fulfill({ json: { success: true, message: '回饋已收到，感謝你的意見。' } });
        });
        await page.reload({ waitUntil: 'domcontentloaded' });
        const recovered = await openHome(page);
        await waitForCountsReady(recovered);
        for (let i = 0; i < 40; i++) {
          const leftoverNow = JSON.parse(await page.evaluate(() => window.localStorage.getItem('home-trust-fallback-v1') || '{}'));
          if ((leftoverNow.pendingFeedback || []).length === 0 && (leftoverNow.pendingVotes || []).length === 0) break;
          await page.waitForTimeout(100);
        }
        const recoveredReady = await waitForCountsReady(recovered);
        const recoveredText = await recovered.innerText();
        assert.doesNotMatch(recoveredText, /暫時離線，僅顯示此裝置紀錄/);
        assert.equal(recoveredReady.agree, counts.agreeCount);
        assert.equal(recoveredReady.disagree, counts.disagreeCount);
        assert.deepEqual([counts.agreeCount,counts.disagreeCount],[31,7]);
        for (const vote of votes) assert.equal(sent.filter(id=>id===vote.eventId).length,1);
        const recoveredView = recoveredReady.view;
        assert.equal(recoveredView, counts.viewCount, '恢復後應回到伺服器瀏覽次數');
        assert.ok(counts.agreeCount >= 30 && counts.disagreeCount >= 6 && counts.viewCount >= 80, '恢復後數字不可低於伺服器累計');
        const leftover = JSON.parse(await page.evaluate(() => window.localStorage.getItem('home-trust-fallback-v1') || '{}'));
        assert.equal((leftover.pendingFeedback || []).length, 0, '恢復後應自動補送並清掉本機意見');
        assert.ok(flushed.length >= 1, '恢復後應補送先前留下的意見');
        assert.ok(flushed[0].clientId, '補送應帶固定客戶端編號');

        await assertNoOverflow(page);
        const realErrors = errors.filter(text => !isIgnorableConsole(text));
        assert.deepEqual(realErrors, [], viewport.name + ' 不應出現頁面錯誤');
        report.push({ viewport: viewport.name, cloudThenFallbackThenRecover: true, viewCount, recoveredView });
      });
    }

    await withPage(browser, VIEWPORTS[1], async (page, errors) => {
      await page.route('**/api/guestbook', route => route.fulfill({json:{messages:[]}}));
      await page.route(/\/api\/home-trust(?:\/[^?]*)?(?:\?.*)?$/, async route => route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ ok: false, message: '暫時無法取得，請稍後重試。' }),
      }));
      const strip = await openHome(page);
      await strip.getByText('暫時離線，僅顯示此裝置紀錄').first().waitFor({ timeout: 5000 });
      const values = strip.locator('.top-feedback-count');
      assert.deepEqual((await values.allTextContents()).map(v=>v.trim()),Array(3).fill('暫時無法取得'));
      assert(await strip.getByRole('button',{name:'我認同',exact:true}).isDisabled());
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('home-trust-fallback-v1')||'{}').pendingVotes?.some(p=>p.kind==='view'));
      const pending = await page.evaluate(()=>JSON.parse(localStorage.getItem('home-trust-fallback-v1')).pendingVotes);
      assert.equal(pending.filter(p=>p.kind==='view').length,1);
      await assertNoOverflow(page);
      const realErrors = errors.filter(text => !isIgnorableConsole(text));
      assert.deepEqual(realErrors, [], '無快取備援不應出現頁面錯誤');
      report.push({ viewport: 'phone-390-clean-start', unconfirmedHidden: true });
    });

    console.log(JSON.stringify({ passed: true, report }, null, 2));
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
