/** 寶石捷連線：重整重開 49 顆、錯誤頁中文按鈕與提示不重疊。 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const base = process.env.MATCH3_E2E_BASE || 'http://127.0.0.1:8888';
const chrome = process.env.CHROME || '/usr/bin/google-chrome';
const outDir = process.env.OUT || '/opt/cursor/artifacts/match3-orb-guest-recover';
mkdirSync(outDir, { recursive: true });
const port = 9500 + Math.floor(Math.random() * 80);
const profileDir = mkdtempSync(path.join(os.tmpdir(), 'match3-orb-guest-recover-'));
const browser = spawn(chrome, ['--headless=new', '--mute-audio', '--no-first-run', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${profileDir}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitTarget() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch {}
    await sleep(200);
  }
  throw new Error('headless Chrome did not start');
}

const target = await waitTarget();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push('pageerror:' + (m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text));
  if (m.method === 'Fetch.requestPaused') {
    send('Fetch.fulfillRequest', {
      requestId: m.params.requestId,
      responseCode: 400,
      responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
      body: Buffer.from(JSON.stringify({ error: '暫時無法確認親友戰局，請返回選卡重試。' })).toString('base64'),
    }).catch(() => {});
  }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const key = ++id;
  const timer = setTimeout(() => { pending.delete(key); reject(new Error('timeout ' + method)); }, method === 'Page.navigate' || method === 'Page.reload' ? 90000 : 30000);
  pending.set(key, (value) => { clearTimeout(timer); value.error ? reject(new Error(JSON.stringify(value.error))) : resolve(value.result); });
  ws.send(JSON.stringify({ id: key, method, params }));
});
const js = async (expression) => {
  const value = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (value.exceptionDetails) throw new Error(JSON.stringify(value.exceptionDetails));
  return value.result?.value;
};
const wait = async (expression, timeout = 60000) => {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (await js(`Boolean(${expression})`)) return; await sleep(150); }
  const dump = await js(`({url:location.href,text:(document.body&&document.body.innerText||'').slice(0,240)})`);
  throw new Error('Wait failed: ' + expression + ' :: ' + JSON.stringify(dump));
};
const clickSel = async (sel) => {
  await js(`document.querySelector(${JSON.stringify(sel)})?.scrollIntoView({block:'center', inline:'nearest'})`);
  await sleep(80);
  const box = await js(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  assert(box, 'missing ' + sel);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 });
};
const shot = async (name) => {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  const file = path.join(outDir, name + '.png');
  writeFileSync(file, Buffer.from(data, 'base64'));
  return file;
};
const overlapCount = () => js(`(() => {
  const notice = document.querySelector('[data-testid="resume-notice"]');
  const err = document.querySelector('[data-testid="orb-init-error"] .initErrorText, [data-testid="orb-init-error"] p');
  if (!notice || !err) return 0;
  const a = notice.getBoundingClientRect(), b = err.getBoundingClientRect();
  const hit = !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
  return hit ? 1 : 0;
})()`);

async function setViewport(width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
}

async function enterGuestBattle() {
  await send('Page.navigate', { url: base + '/beast-game/match3-hard' });
  await wait(`document.querySelector('[data-testid="play-guest"], [data-testid="match3-board"], [data-testid="pick-hero"], [data-testid="start-battle"]')`);
  if (await js(`document.querySelectorAll('[data-testid="match3-board"] [data-r]').length === 49 && document.querySelector('[data-battle-revealed="true"]')`)) return;
  if (await js(`sessionStorage.getItem('m3-campaign-last-owner')==='guest' || sessionStorage.getItem('m3-campaign-last-owner')==='self'`)) {
    await wait(`document.querySelectorAll('[data-testid="match3-board"] [data-r]').length === 49 || document.querySelector('[data-testid="pick-hero"], [data-testid="start-battle"], [data-testid="orb-init-error"]')`);
    if (await js(`document.querySelectorAll('[data-testid="match3-board"] [data-r]').length === 49`)) {
      await wait(`document.querySelector('[data-battle-revealed="true"]')`);
      return;
    }
  }
  if (await js(`!!document.querySelector('[data-testid="play-guest"]')`)) {
    await wait(`document.querySelector('[data-testid="play-guest"]:not([disabled])')`);
    await clickSel('[data-testid="play-guest"]');
    await wait(`document.querySelector('[data-testid="pick-hero"], [data-testid="start-battle"], [data-testid="match3-board"]')`);
  }
  if (await js(`!!document.querySelector('[data-testid="pick-hero"]')`)) {
    await clickSel('[data-testid="pick-hero"]');
    await wait(`document.querySelector('[data-testid="confirm-hero"]:not([disabled])')`);
    await clickSel('[data-testid="confirm-hero"]');
  }
  await wait(`document.querySelector('[data-testid="start-battle"], [data-testid="match3-board"]')`);
  if (await js(`document.querySelectorAll('[data-testid="match3-board"] [data-r]').length === 49`)) return;
  if (await js(`document.querySelector('[data-testid="start-battle"]')?.disabled`)) {
    const cards = await js(`document.querySelectorAll('[data-testid="pick-card"]').length`);
    for (let i = 0; i < Math.min(4, cards); i++) await clickSel(`[data-testid="pick-card"]:nth-of-type(${i + 1})`);
  }
  if (await js(`!!document.querySelector('[data-testid="start-battle"]:not([disabled])')`)) await clickSel('[data-testid="start-battle"]');
  await wait(`document.querySelectorAll('[data-testid="match3-board"] [data-r]').length === 49 && document.querySelector('[data-battle-revealed="true"]')`, 25000);
}

const shots = [];
try {
  await send('Page.enable');
  await send('Runtime.enable');

  for (const vp of [{ w: 390, h: 844 }, { w: 360, h: 740 }]) {
    await setViewport(vp.w, vp.h);
    await enterGuestBattle();
    await send('Page.reload', { ignoreCache: true });
    await wait(`document.querySelectorAll('[data-testid="match3-board"] [data-r]').length === 49 && document.querySelector('[data-battle-revealed="true"]')`, 25000);
    const after = await js(`({
      cells: document.querySelectorAll('[data-testid="match3-board"] [data-r]').length,
      revealed: document.querySelector('[data-battle-revealed="true"]') != null,
      error: document.body.innerText.includes('暫時無法確認親友戰局'),
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
    })`);
    assert.equal(after.revealed, true, vp.w + ' refresh board must be visible');
    assert.equal(after.cells, 49, vp.w + ' refresh must restore 49 orbs');
    assert.equal(after.error, false, vp.w + ' refresh must not show guest-orb error');
    assert.equal(after.overflow, false, vp.w + ' refresh must not overflow horizontally');
    shots.push(await shot(`refresh-board-${vp.w}x${vp.h}`));
  }

  await send('Fetch.enable', { patterns: [{ urlPattern: '*api/beast-game/orb-guest*', requestStage: 'Request' }] });

  for (const vp of [{ w: 390, h: 844 }, { w: 360, h: 740 }]) {
    await setViewport(vp.w, vp.h);
    await send('Page.navigate', { url: base + '/beast-game/match3-hard' });
    await wait(`document.querySelector('[data-testid="play-guest"], [data-testid="orb-init-error"], [data-testid="pick-hero"], [data-testid="start-battle"]')`);
    if (await js(`!!document.querySelector('[data-testid="play-guest"]')`)) {
      await wait(`document.querySelector('[data-testid="play-guest"]:not([disabled]), [data-testid="orb-init-error"]')`);
      if (await js(`!!document.querySelector('[data-testid="play-guest"]:not([disabled])')`)) await clickSel('[data-testid="play-guest"]');
    }
    await wait(`document.querySelector('[data-testid="pick-hero"], [data-testid="start-battle"], [data-testid="orb-init-error"]')`);
    if (await js(`!!document.querySelector('[data-testid="pick-hero"]')`)) {
      await clickSel('[data-testid="pick-hero"]');
      await wait(`document.querySelector('[data-testid="confirm-hero"]:not([disabled])')`);
      await clickSel('[data-testid="confirm-hero"]');
      await wait(`document.querySelector('[data-testid="start-battle"]:not([disabled])')`);
      await clickSel('[data-testid="start-battle"]');
    } else if (await js(`!!document.querySelector('[data-testid="start-battle"]:not([disabled])')`)) {
      await clickSel('[data-testid="start-battle"]');
    }
    await wait(`document.querySelector('[data-testid="orb-init-error"]')`, 20000);
    await sleep(400);
    const ui = await js(`({
      retry: document.querySelector('[data-testid="orb-reconnect"]')?.innerText || '',
      back: document.querySelector('[data-testid="orb-return-cards"]')?.innerText || '',
      notice: !!document.querySelector('[data-testid="resume-notice"]'),
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      error: document.querySelector('[data-testid="orb-init-error"]')?.innerText || '',
    })`);
    assert.match(ui.retry, /重新開戰/);
    assert.match(ui.back, /返回選卡/);
    assert.equal(await overlapCount(), 0, vp.w + ' resume notice must not overlap error');
    assert.equal(ui.overflow, false, vp.w + ' error page must not overflow');
    shots.push(await shot(`error-layout-${vp.w}x${vp.h}`));
    await clickSel('[data-testid="orb-reconnect"]');
    await wait(`document.querySelector('[data-testid="orb-init-error"]')`);
    await clickSel('[data-testid="orb-return-cards"]');
    await wait(`document.querySelector('[data-testid="team-picker"], [data-testid="match3-hero-choice"], [data-testid="play-guest"]')`, 15000);
  }

  await send('Fetch.disable');
  const veteran = {
    version: 1, wins: 0, heroId: 'beast_g_baihu', heroChoiceUsed: false,
    teamIds: ['beast_g_baihu', 'beast_a01', 'beast_a02', 'beast_a03', 'beast_a04'],
    rewards: [], receipts: [],
    shared: { availableIds: ['beast_g_baihu', 'beast_a01', 'beast_a02', 'beast_a03', 'beast_a04'], cards: [], stats: {}, selectedEntries: [] },
  };
  await setViewport(390, 844);
  await send('Page.navigate', { url: base + '/beast-game/match3-hard' });
  await wait(`document.querySelector('[data-testid="play-self"], [data-testid="play-guest"]')`);
  await js(`(() => {
    localStorage.setItem('match3-hard-campaign-self-v1', ${JSON.stringify(JSON.stringify(veteran))});
    localStorage.setItem('tdh_beast_wallet_v1', 'a'.repeat(64));
    localStorage.setItem('tdh_beast_collection_v1', JSON.stringify({ cards: [{ id: 'keep-e2e', cardId: 'beast_a01' }], history: [], sharedCultivation: true }));
    sessionStorage.setItem('m3-campaign-last-owner', 'self');
  })()`);
  await send('Page.reload', { ignoreCache: true });
  await wait(`document.querySelectorAll('[data-testid="match3-board"] [data-r]').length === 49 && document.querySelector('[data-battle-revealed="true"]')`, 30000);
  const selfAfter = await js(`({
    cells: document.querySelectorAll('[data-testid="match3-board"] [data-r]').length,
    error: document.body.innerText.includes('暫時無法確認親友戰局'),
    wins: JSON.parse(localStorage.getItem('match3-hard-campaign-self-v1') || '{}').wins,
    collection: localStorage.getItem('tdh_beast_collection_v1'),
  })`);
  assert.equal(selfAfter.cells, 49, 'self fallback refresh must restore 49 orbs');
  assert.equal(selfAfter.error, false, 'self fallback must not show guest-orb error');
  assert.equal(selfAfter.wins, 0, 'self fallback must keep stage progress');
  assert.match(selfAfter.collection || '', /keep-e2e/);
  shots.push(await shot('self-fallback-refresh-390x844'));

  assert.equal(errors.length, 0, 'pageerror: ' + errors.join(' | '));
  console.log(JSON.stringify({ ok: true, shots, errors }, null, 2));
} finally {
  try { ws.close(); } catch {}
  browser.kill('SIGKILL');
}
