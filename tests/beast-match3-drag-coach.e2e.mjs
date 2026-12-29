/** 寶石捷連線拖曳提示實測：三種視窗、座標不重疊、誤點不扣回合、首次連線後收斂。 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const base = process.env.MATCH3_E2E_BASE || 'http://127.0.0.1:8888';
const chrome = process.env.CHROME || '/usr/bin/google-chrome';
const outDir = process.env.OUT || '/tmp/match3-drag-coach';
mkdirSync(outDir, { recursive: true });
const port = 9400 + Math.floor(Math.random() * 80);
const profile = mkdtempSync(path.join(os.tmpdir(), 'match3-drag-coach-'));
const browser = spawn(chrome, ['--headless=new', '--mute-audio', '--no-first-run', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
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
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console:' + (m.params.args || []).map((a) => a.value || a.description).join(' '));
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const key = ++id;
  const timer = setTimeout(() => { pending.delete(key); reject(new Error('timeout ' + method)); }, 30000);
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
  while (Date.now() < end) { if (await js(`Boolean(${expression})`)) return; await sleep(120); }
  throw new Error('wait failed: ' + expression);
};
const clickSel = async (sel) => {
  await js(`document.querySelector(${JSON.stringify(sel)})?.scrollIntoView({block:'center', inline:'nearest'})`);
  await sleep(60);
  const box = await js(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el || el.disabled) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  if (!box) return false;
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 });
  return true;
};
const shot = async (name) => {
  const png = await send('Page.captureScreenshot', { format: 'png' });
  const file = path.join(outDir, name + '.png');
  writeFileSync(file, Buffer.from(png.data, 'base64'));
  return file;
};

await send('Page.enable');
await send('Runtime.enable');

async function enter(vp) {
  await send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile });
  await send('Page.navigate', { url: `${base}/beast-game/match3-hard` });
  await wait(`document.querySelector('[data-testid="play-guest"], [data-testid="match3-board"]')`);
  for (let i = 0; i < 80; i++) {
    if (await js(`!!document.querySelector('[data-testid="match3-board"] [data-r]')`)) break;
    const body = await js(`(document.body && document.body.innerText || '')`);
    if (body.includes('暫時無法')) throw new Error('entry failed: ' + body.slice(0, 80));
    if (await js(`!!document.querySelector('[data-testid="play-guest"]:not([disabled])')`) && !(await js(`!!document.querySelector('[data-testid="pick-hero"]')`)) && !(await js(`!!document.querySelector('[data-testid="start-battle"]')`))) {
      await clickSel('[data-testid="play-guest"]:not([disabled])');
      await sleep(450);
      continue;
    }
    if (await js(`!!document.querySelector('[data-testid="pick-hero"]')`)) {
      await clickSel('[data-testid="pick-hero"]');
      await sleep(180);
      await clickSel('[data-testid="confirm-hero"]:not([disabled])');
      await sleep(450);
      continue;
    }
    if (await js(`!!document.querySelector('[data-testid="start-battle"]')`)) {
      const picked = await js(`document.querySelectorAll('[data-testid="pick-card"][aria-pressed="true"]').length`);
      if (picked < 4) {
        const cid = await js(`document.querySelector('[data-testid="pick-card"]:not([aria-pressed="true"])')?.getAttribute('data-id')`);
        if (cid) await clickSel(`[data-testid="pick-card"][data-id="${cid}"]`);
        await sleep(100);
        continue;
      }
      if (await js(`!!document.querySelector('[data-testid="start-battle"]:not([disabled])')`)) {
        await clickSel('[data-testid="start-battle"]:not([disabled])');
        await sleep(1100);
      } else await sleep(280);
      continue;
    }
    await sleep(280);
  }
  await wait(`document.querySelector('[data-testid="match3-board"] [data-r]')`, 25000);
  await wait(`document.querySelector('[data-testid="match3-drag-coach"]')`);
  await wait(`(() => { const el = document.querySelector('[data-testid="match3-drag-coach"]'); if (!el) return false; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.visibility === 'visible' && r.width > 8 && r.height > 8; })()`);
  await sleep(700);
}

function overlapExpr() {
  return `(() => {
    const coach = document.querySelector('[data-testid="match3-drag-coach"]');
    if (!coach) return { missing: true };
    const cr = coach.getBoundingClientRect();
    const cs = getComputedStyle(coach);
    const hits = [];
    const check = (sel, kind) => {
      for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        const x = Math.max(0, Math.min(cr.right, r.right) - Math.max(cr.left, r.left));
        const y = Math.max(0, Math.min(cr.bottom, r.bottom) - Math.max(cr.top, r.top));
        if (x > 1 && y > 1) hits.push({ kind, testid: el.getAttribute('data-testid'), x: +x.toFixed(1), y: +y.toFixed(1) });
      }
    };
    check('[data-testid="match3-board"] [data-r]', 'orb');
    check('header button, header a, [data-testid="match3-help"], [data-testid="match3-home"], [data-testid="open-picker"], [data-testid="match3-forfeit"]', 'header');
    check('[data-testid="match3-ally"], [data-testid="match3-ready-energy-orb"], [data-testid="orb-treasures"] button', 'control');
    const board = document.querySelector('[data-testid="match3-board"]')?.getBoundingClientRect();
    const header = document.querySelector('header')?.getBoundingClientRect();
    const energy = [...document.querySelectorAll('[data-testid="match3-ready-energy-orb"]')].map((el) => {
      const r = el.getBoundingClientRect();
      return { t: +r.top.toFixed(1), b: +r.bottom.toFixed(1) };
    });
    const clipped = coach.scrollWidth > coach.clientWidth + 1 || coach.scrollHeight > coach.clientHeight + 1;
    return {
      text: coach.textContent.trim(),
      state: coach.getAttribute('data-coach-state'),
      visibility: cs.visibility,
      visible: cs.visibility === 'visible' && cs.display !== 'none' && cr.width > 8 && cr.height > 8 && Number(cs.opacity) > 0.2,
      opacity: Number(cs.opacity),
      box: { t: +cr.top.toFixed(1), l: +cr.left.toFixed(1), r: +cr.right.toFixed(1), b: +cr.bottom.toFixed(1), w: +cr.width.toFixed(1), h: +cr.height.toFixed(1) },
      boardBottom: board ? +board.bottom.toFixed(1) : null,
      headerBottom: header ? +header.bottom.toFixed(1) : null,
      energyCount: energy.length,
      hits,
      clipped,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      innerH: window.innerHeight,
      round: document.querySelector('[data-testid="match3-round"]')?.textContent || '',
      helpOpen: document.querySelector('[data-testid="match3-help"]')?.getAttribute('aria-expanded') === 'true',
    };
  })()`;
}

async function tapOrb() {
  const box = await js(`(() => { const el = document.querySelector('[data-testid="match3-board"] [data-r]'); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
  await sleep(40);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 });
}

async function dragThree() {
  const chain = await js(`(() => {
    const cells = [...document.querySelectorAll('[data-testid="match3-board"] [data-r]')].map(e => ({ r:+e.dataset.r, c:+e.dataset.c, el:e.dataset.el }));
    const map = new Map(cells.map(c => [c.r + ',' + c.c, c]));
    const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
    const search = (route) => {
      if (route.length >= 3) return route;
      const last = route[route.length - 1];
      for (const [dr, dc] of dirs) {
        const n = map.get((last.r + dr) + ',' + (last.c + dc));
        if (!n || n.el !== route[0].el || route.some(p => p.r === n.r && p.c === n.c)) continue;
        const found = search(route.concat(n));
        if (found) return found;
      }
      return null;
    };
    let best = null;
    for (const c of cells) {
      const found = search([c]);
      if (found && (!best || found.length > best.length)) best = found;
      if (best && best.length >= 5) return best;
    }
    return best;
  })()`);
  assert.ok(chain && chain.length >= 3, 'need a 3-orb chain');
  const points = [];
  for (const p of chain) {
    const b = await js(`(() => { const el = document.querySelector('[data-testid="match3-board"] [data-r="${p.r}"][data-c="${p.c}"]'); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    points.push(b);
  }
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: points[0].x, y: points[0].y, button: 'left', clickCount: 1 });
  for (const p of points.slice(1)) {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y, button: 'left' });
    await sleep(50);
  }
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: points[points.length - 1].x, y: points[points.length - 1].y, button: 'left', clickCount: 1 });
}

const viewports = [
  { name: '390x844', width: 390, height: 844, mobile: true },
  { name: '360x740', width: 360, height: 740, mobile: true },
  { name: '1280x800', width: 1280, height: 800, mobile: false },
];

const report = [];
try {
  for (const vp of viewports) {
    const beforeErrors = errors.length;
    await enter(vp);
    const guide = await js(overlapExpr());
    assert.equal(guide.helpOpen, false, vp.name + ' help should stay closed');
    assert.equal(guide.visible, true, vp.name + ' guide visible without opening help');
    assert.match(guide.text, /按住拖過 3 顆以上相鄰同色珠/);
    assert.equal(guide.hits.length, 0, vp.name + ' guide overlaps ' + JSON.stringify(guide.hits));
    assert.ok(guide.scrollW <= guide.innerW + 1, vp.name + ' horizontal overflow ' + guide.scrollW);
    const guideShot = await shot(`${vp.name}-guide`);

    const roundBefore = guide.round;
    let nudged = false;
    for (let i = 0; i < 4 && !nudged; i++) {
      await tapOrb();
      nudged = await js(`document.querySelector('[data-testid="match3-drag-coach"]')?.getAttribute('data-coach-state') === 'nudge'`);
      if (!nudged) await sleep(250);
    }
    await wait(`document.querySelector('[data-testid="match3-drag-coach"][data-coach-state="nudge"]')`, 3000);
    const nudge = await js(overlapExpr());
    assert.match(nudge.text, /不是單點/);
    assert.equal(nudge.round, roundBefore, vp.name + ' tap must not consume a turn');
    assert.equal(nudge.hits.filter((h) => h.kind !== 'enemy').length, 0, vp.name + ' nudge overlaps ' + JSON.stringify(nudge.hits));
    const nudgeShot = await shot(`${vp.name}-nudge`);
    await sleep(400);
    const still = await js(`document.querySelector('[data-testid="match3-round"]')?.textContent || ''`);
    assert.equal(still, roundBefore, vp.name + ' turn stayed after tap');
    const counter = await js(`!!document.querySelector('[data-testid="match3-counter"], [data-fused-hit="true"]')`);
    assert.equal(counter, false, vp.name + ' tap must not trigger enemy counter');
    await wait(`document.querySelector('[data-testid="match3-drag-coach"]')?.getAttribute('data-coach-state') !== 'nudge'`, 5000);

    await dragThree();
    await wait(`document.querySelector('[data-testid="match3-drag-coach"][data-coach-state="settled"]')`, 8000);
    await wait(`(() => { const el = document.querySelector('[data-testid="match3-drag-coach"]'); if (!el) return false; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.visibility === 'visible' && r.height > 8; })()`, 8000);
    if (vp.mobile) {
      for (let i = 0; i < 10; i++) {
        await wait(`document.querySelector('[data-testid="match3-input-status"]')?.textContent === '可以連線' || document.querySelector('[data-testid="match3-board"]')?.getAttribute('aria-busy') !== 'true'`, 30000);
        const energy = await js(`document.querySelectorAll('[data-testid="match3-ready-energy-orb"]').length`);
        if (energy > 0) break;
        const roundNow = await js(`document.querySelector('[data-testid="match3-round"]')?.textContent || ''`);
        await dragThree();
        await wait(`(document.querySelector('[data-testid="match3-round"]')?.textContent || '') !== ${JSON.stringify(roundNow)} || document.querySelectorAll('[data-testid="match3-ready-energy-orb"]').length > 0`, 15000);
      }
      await wait(`document.querySelectorAll('[data-testid="match3-ready-energy-orb"]').length > 0`, 8000);
      await wait(`document.querySelector('[data-testid="match3-input-status"]')?.textContent === '可以連線' || document.querySelector('[data-testid="match3-board"]')?.getAttribute('aria-busy') !== 'true'`, 30000);
    }
    await sleep(700);
    const settled = await js(overlapExpr());
    assert.equal(settled.state, 'settled');
    if (vp.width <= 390) {
      assert.equal(settled.visibility, 'visible', vp.name + ' settled visibility must stay visible, got ' + JSON.stringify(settled));
      assert.equal(settled.visible, true, vp.name + ' settled hint must remain visible');
      assert.ok(Math.abs(settled.opacity - 0.42) < 0.03, vp.name + ' settled opacity should stay faded at 0.42, got ' + settled.opacity);
      assert.ok(settled.box.t >= settled.boardBottom - 1, vp.name + ' settled hint must stay below the board, got ' + JSON.stringify(settled));
      assert.ok(settled.box.t > settled.headerBottom + 8, vp.name + ' settled hint must not jump to the header, got ' + JSON.stringify(settled));
      assert.equal(settled.hits.length, 0, vp.name + ' settled overlaps ' + JSON.stringify(settled.hits));
      assert.equal(settled.clipped, false, vp.name + ' settled text clipped ' + JSON.stringify(settled));
      assert.ok(settled.energyCount > 0, vp.name + ' settled check requires energy orbs, got ' + JSON.stringify(settled));
      assert.ok(settled.scrollW <= settled.innerW + 1, vp.name + ' settled horizontal overflow ' + settled.scrollW);
    } else {
      assert.equal(settled.visibility, 'visible', vp.name + ' settled visibility must stay visible, got ' + JSON.stringify(settled));
      assert.ok(Math.abs(settled.opacity - 0.42) < 0.03, vp.name + ' settled opacity should stay faded at 0.42, got ' + settled.opacity);
      assert.equal(settled.hits.length, 0, vp.name + ' settled overlaps ' + JSON.stringify(settled.hits));
      assert.equal(settled.clipped, false, vp.name + ' settled text clipped');
      assert.ok(settled.scrollW <= settled.innerW + 1, vp.name + ' settled horizontal overflow ' + settled.scrollW);
    }
    const settledShot = await shot(`${vp.name}-settled`);
    const vpErrors = errors.slice(beforeErrors);
    assert.equal(vpErrors.length, 0, vp.name + ' errors: ' + vpErrors.join(' | '));
    report.push({ vp: vp.name, guide, nudge, settled, shots: { guide: guideShot, nudge: nudgeShot, settled: settledShot } });
  }
  writeFileSync(path.join(outDir, 'report.json'), JSON.stringify({ ok: true, report, errors }, null, 2));
  console.log(JSON.stringify({ ok: true, viewports: report.map((r) => ({ vp: r.vp, guide: r.guide.box, hits: r.guide.hits, settledOpacity: r.settled.opacity })) }, null, 2));
} catch (error) {
  writeFileSync(path.join(outDir, 'report.json'), JSON.stringify({ ok: false, error: String(error), report, errors }, null, 2));
  console.error(error);
  process.exitCode = 1;
} finally {
  ws.close();
  browser.kill();
}
