#!/usr/bin/env node
/**
 * 連發命中精度：四個尺寸各打三發獨立彈道，落點必須對準該敵獸當下中心（live bounding rect）。
 * 用 ?m3debug=1 的 spawnFlights（只播彈道，不改傷害公式）。
 */
const { chromium } = require('/workspace/accept-boss-v4/node_modules/playwright');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.env.BASE || 'http://127.0.0.1:3145';
const OUT = process.env.OUT || '/dev/shm/gem-layout-r5-shots/rapid-fire';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const TOL = Number(process.env.AIM_TOL || 12);
fs.mkdirSync(OUT, { recursive: true });

const ALL_VP = [
  { name: '360', width: 360, height: 780, isMobile: true },
  { name: '390', width: 390, height: 844, isMobile: true },
  { name: '1280', width: 1280, height: 800, isMobile: false },
  { name: '844x390', width: 844, height: 390, isMobile: true, landscape: true },
];
const wantVp = (process.env.VIEWPORTS || '360,390,1280,844x390').split(',');
const VIEWPORTS = ALL_VP.filter((v) => wantVp.includes(v.name));

async function enterBattle(page, base) {
  const errors = [];
  const ignore = /pwa\/|favicon|Failed to load resource/i;
  page.on('pageerror', (e) => errors.push('pageerror:' + String(e)));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !ignore.test(msg.text())) errors.push('console:' + msg.text());
  });
  await page.goto(new URL('/beast-game/match3-hard?m3debug=1', base).toString(), { waitUntil: 'domcontentloaded', timeout: 90000 });
  const clickIf = async (sel, timeout = 8000) => {
    try {
      const loc = page.locator(sel).first();
      await loc.waitFor({ state: 'visible', timeout });
      if (!(await loc.isEnabled())) return false;
      await loc.click({ timeout: 5000 });
      return true;
    } catch { return false; }
  };
  const boardSel = '[data-testid="match3-board"] [data-r]';
  for (let i = 0; i < 50; i++) {
    if (await page.locator(boardSel).count()) break;
    if (await page.locator('[data-testid="play-guest"]').count() && !(await page.locator('[data-testid="pick-hero"]').count()) && !(await page.locator('[data-testid="start-battle"]').count())) {
      await clickIf('[data-testid="play-guest"]:not([disabled])', 3000);
      await page.waitForTimeout(400);
      continue;
    }
    if (await page.locator('[data-testid="pick-hero"]').count()) {
      try { await page.locator('[data-testid="pick-hero"]').first().click({ timeout: 3000 }); } catch {}
      await clickIf('[data-testid="confirm-hero"]:not([disabled])', 5000);
      await page.waitForTimeout(400);
      continue;
    }
    const start = page.locator('[data-testid="start-battle"]');
    if (await start.count()) {
      if ((await page.locator('[data-testid="pick-card"][aria-pressed="true"]').count()) < 5) {
        const cards = page.locator('[data-testid="pick-card"]:not([aria-pressed="true"])');
        const n = await cards.count();
        for (let k = 0; k < n && (await page.locator('[data-testid="pick-card"][aria-pressed="true"]').count()) < 5; k++) {
          try { await cards.nth(k).click({ timeout: 2000 }); } catch {}
        }
      }
      if (await start.first().isEnabled()) {
        await start.first().click();
        await page.waitForTimeout(800);
        continue;
      }
    }
    await page.waitForTimeout(400);
  }
  await page.waitForSelector(boardSel, { timeout: 45000 });
  const url = page.url();
  if (!/[?&]m3debug=1/.test(url)) {
    const next = url.includes('?') ? url + '&m3debug=1' : url + '?m3debug=1';
    await page.evaluate((u) => { history.replaceState(null, '', u); }, next);
    // hook only mounts when search is 1 at effect time; remount via navigation if missing
  }
  await page.waitForFunction(() => window.__m3Debug && typeof window.__m3Debug.spawnFlights === 'function', { timeout: 15000 }).catch(() => {});
  if (!(await page.evaluate(() => !!(window.__m3Debug && window.__m3Debug.spawnFlights)))) {
    await page.goto(url.includes('?') ? url.replace(/#.*$/, '') + (url.includes('m3debug') ? '' : (url.includes('?') ? '&' : '?') + 'm3debug=1') : url + '?m3debug=1', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector(boardSel, { timeout: 45000 });
    await page.waitForFunction(() => window.__m3Debug && typeof window.__m3Debug.spawnFlights === 'function', { timeout: 20000 });
  }
  await page.waitForTimeout(400);
  return errors;
}

async function measure(page) {
  return page.evaluate((tol) => {
    const host = document.querySelector('section[data-mode]');
    const trails = [...document.querySelectorAll('[data-testid="weapon-trail"]')];
    const impacts = [...document.querySelectorAll('[data-testid="weapon-impact"]')];
    const ids = impacts.map((el) => el.getAttribute('data-flight-id'));
    const unique = new Set(ids);
    const reports = impacts.map((el) => {
      const tid = el.getAttribute('data-target-id');
      const enemy = host && tid ? host.querySelector(`[data-testid="match3-enemy"][data-id="${tid}"]`) : null;
      const hr = host.getBoundingClientRect();
      const ix = Number(el.getAttribute('data-impact-x'));
      const iy = Number(el.getAttribute('data-impact-y'));
      let cx = null, cy = null, dist = null;
      if (enemy) {
        const r = enemy.getBoundingClientRect();
        cx = r.left + r.width / 2 - hr.left;
        cy = r.top + r.height / 2 - hr.top;
        dist = Math.hypot(ix - cx, iy - cy);
      }
      return { flightId: el.getAttribute('data-flight-id'), targetId: tid, ix, iy, cx, cy, dist, ok: dist != null && dist <= tol };
    });
    const focus = document.querySelector('[data-testid="orb-attack-focus"]');
    const focusVisible = !!(focus && getComputedStyle(focus).display !== 'none' && focus.getClientRects().length);
    const headForfeit = [...document.querySelectorAll('[data-testid="match3-forfeit-bar"][data-place="head"]')].some((el) => getComputedStyle(el).display !== 'none');
    const boardForfeit = [...document.querySelectorAll('[data-testid="match3-forfeit-bar"][data-place="board"]')].some((el) => getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0);
    const visible = (el) => !!(el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && el.getClientRects().length);
    const creditedVisible = visible(document.querySelector('[data-testid="orb-drop-credited"]'));
    const scoreboardVisible = visible(document.querySelector('[data-testid="orb-drop-scoreboard"]'));
    return {
      trailCount: trails.length,
      impactCount: impacts.length,
      uniqueFlights: unique.size,
      reports,
      allAccurate: reports.length > 0 && reports.every((r) => r.ok),
      focusVisible,
      headForfeit,
      boardForfeit,
      creditedVisible,
      scoreboardVisible,
    };
  }, TOL);
}

(async () => {
  const failed = [];
  for (const vp of VIEWPORTS) {
    let browser = await chromium.launch({ executablePath: CHROME, args: ['--disable-dev-shm-usage', '--no-sandbox', '--renderer-process-limit=1'] });
    let context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: !!vp.isMobile,
      hasTouch: !!vp.isMobile,
      deviceScaleFactor: 1,
    });
    let page = await context.newPage();
    let errors;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        errors = await enterBattle(page, BASE);
        break;
      } catch (e) {
        const msg = String((e && e.message) || e);
        if (!/crashed|closed|Target/i.test(msg) || attempt === 3) throw e;
        await context.close().catch(() => {});
        await browser.close().catch(() => {});
        await new Promise((r) => setTimeout(r, 5000));
        browser = await chromium.launch({ executablePath: CHROME, args: ['--disable-dev-shm-usage', '--no-sandbox', '--renderer-process-limit=1'] });
        context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          isMobile: !!vp.isMobile,
          hasTouch: !!vp.isMobile,
          deviceScaleFactor: 1,
        });
        page = await context.newPage();
      }
    }
    await page.evaluate(() => window.__m3Debug && window.__m3Debug.fillEnergy && window.__m3Debug.fillEnergy());
    await page.waitForTimeout(200);
    const ids = await page.evaluate(() => {
      const allies = [...document.querySelectorAll('[data-testid="match3-ally"]')].map((el) => el.getAttribute('data-id')).filter(Boolean);
      const foes = [...document.querySelectorAll('[data-testid="match3-enemy"]')].map((el) => ({ id: el.getAttribute('data-id'), asura: el.hasAttribute('data-asura-body') || el.getAttribute('data-asura-body') === 'true' })).filter((x) => x.id);
      return { allies, foes };
    });
    if (ids.allies.length < 3 || ids.foes.length < 3) {
      failed.push({ vp: vp.name, reason: 'not enough units', ids });
      await page.screenshot({ path: path.join(OUT, `fail-units-${vp.name}.jpg`), type: 'jpeg', quality: 70 });
      await context.close();
      continue;
    }
    const pairs = [
      { sourceId: ids.allies[0], targetId: ids.foes[0].id },
      { sourceId: ids.allies[1], targetId: ids.foes[1].id },
      { sourceId: ids.allies[2], targetId: ids.foes.find((f) => f.asura)?.id || ids.foes[2].id },
    ];
    const spawned = await page.evaluate((ps) => window.__m3Debug.spawnFlights(ps), pairs);
    await page.waitForTimeout(750);
    let result = await measure(page);
    // resize / orientation-style relayout: bump size then measure again against live rects
    await page.setViewportSize({ width: vp.width, height: Math.max(320, vp.height - 20) });
    await page.waitForTimeout(250);
    const afterResize = await measure(page);
    await page.screenshot({ path: path.join(OUT, `rapid-${vp.name}.jpg`), type: 'jpeg', quality: 70 });
    const consoleOk = errors.length === 0;
    const ok = consoleOk && spawned && spawned.length === 3 && result.trailCount >= 3 && result.impactCount >= 3
      && result.uniqueFlights >= 3 && result.allAccurate && !result.focusVisible && !result.boardForfeit
      && result.headForfeit && afterResize.allAccurate
      && !result.creditedVisible && !result.scoreboardVisible;
    console.log(JSON.stringify({ vp: vp.name, ok, spawned: spawned && spawned.length, console: errors, result, afterResize }, null, 2));
    if (!ok) failed.push({ vp: vp.name, errors, spawned, result, afterResize });
    await context.close();
    await browser.close();
  }
  if (failed.length) {
    console.error('rapid-fire FAILED', failed.map((f) => f.vp).join(','));
    process.exit(1);
  }
  console.log('beast-match3-rapid-fire.cjs ok', VIEWPORTS.map((v) => v.name).join(','));
})().catch((e) => { console.error(e); process.exit(1); });
