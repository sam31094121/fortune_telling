#!/usr/bin/env node
/**
 * R7 修圖自動審查：在截圖上取阿修羅卡盒四角與邊（不含底邊與棋盤相接處）
 * 相對戰場底色 --ink #14121a 的色差，以及盒角「內外」色差。
 * 門檻：盒角對底色 Euclidean RGB < CORNER_BG_MAX（預設 22），
 * 盒角內 6px 對盒外 6px < CROSS_MAX（預設 22）。
 * 同時確認戰鬥畫面不渲染 orb-drop-credited / orb-drop-scoreboard。
 */
const { chromium } = require('/workspace/accept-boss-v4/node_modules/playwright');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const BASE = process.env.BASE || 'http://127.0.0.1:3145';
const OUT = process.env.OUT || '/dev/shm/gem-layout-r7-shots/edge';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const CORNER_BG_MAX = Number(process.env.CORNER_BG_MAX || 22);
const CROSS_MAX = Number(process.env.CROSS_MAX || 22);
const INK = { r: 0x14, g: 0x12, b: 0x1a };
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
  await page.waitForSelector('[data-testid="match3-enemy"][data-asura-body="true"]', { timeout: 15000 });
  await page.waitForTimeout(400);
  return errors;
}

function vis(el) {
  return !!(el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && el.getClientRects().length);
}

async function layout(page) {
  return page.evaluate(() => {
    const wrap = document.querySelector('section[data-mode]');
    const art = document.querySelector('[data-asura-body="true"] [data-testid="match3-enemy-art"]');
    const unit = document.querySelector('[data-asura-body="true"] [data-testid="match3-enemy-unit"]');
    const board = document.querySelector('[data-testid="match3-board"]');
    const credited = document.querySelector('[data-testid="orb-drop-credited"]');
    const scoreboard = document.querySelector('[data-testid="orb-drop-scoreboard"]');
    const visible = (el) => !!(el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && el.getClientRects().length);
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };
    // bg reference: a point in the wrap, left of the foes row, under the header, not on a beast
    const wr = wrap ? wrap.getBoundingClientRect() : null;
    const foes = document.querySelector('[data-testid="match3-enemies"]');
    const fr = foes ? foes.getBoundingClientRect() : null;
    const head = wrap ? wrap.querySelector('header') : null;
    const hr = head ? head.getBoundingClientRect() : null;
    let bg = wr ? { x: wr.left + 8, y: (hr ? hr.bottom + 8 : wr.top + 48) } : null;
    if (fr && bg) {
      // prefer a strip just left of the enemy cluster if there is gap, else just below header in left margin
      bg = { x: Math.max(wr.left + 4, Math.min(fr.left - 6, wr.left + 16)), y: Math.max((hr ? hr.bottom + 6 : wr.top + 40), fr.top + 4) };
    }
    return {
      wrap: box(wrap),
      art: box(art),
      unit: box(unit),
      board: box(board),
      bg,
      creditedVisible: visible(credited),
      scoreboardVisible: visible(scoreboard),
      ink: getComputedStyle(wrap || document.documentElement).getPropertyValue('--ink').trim(),
      landscape: !!(wrap && wrap.getAttribute('data-landscape-play') === 'true'),
    };
  });
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

async function meanPatch(raw, w, h, x, y, rad = 1) {
  let r = 0, g = 0, b = 0, n = 0;
  const x0 = Math.round(x), y0 = Math.round(y);
  for (let dy = -rad; dy <= rad; dy++) {
    for (let dx = -rad; dx <= rad; dx++) {
      const xx = clamp(x0 + dx, 0, w - 1);
      const yy = clamp(y0 + dy, 0, h - 1);
      const i = (yy * w + xx) * 3;
      r += raw[i]; g += raw[i + 1]; b += raw[i + 2]; n++;
    }
  }
  return { r: r / n, g: g / n, b: b / n };
}

function dist(a, b) {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

async function analyzeShot(pngBuf, info, dpr) {
  const img = sharp(pngBuf);
  const meta = await img.metadata();
  const { data, info: inf } = await img.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = inf.width, h = inf.height;
  const s = dpr || 1;
  const art = info.art;
  if (!art) return { error: 'no-art' };
  const bgPt = info.bg || { x: 8, y: 40 };
  const bg = await meanPatch(data, w, h, bgPt.x * s, bgPt.y * s, 2);
  const inkDist = dist(bg, INK);

  const corners = [
    { name: 'tl', x: art.left, y: art.top, inx: 1, iny: 1 },
    { name: 'tr', x: art.right - 1, y: art.top, inx: -1, iny: 1 },
    { name: 'bl', x: art.left, y: art.bottom - 1, inx: 1, iny: -1 },
    { name: 'br', x: art.right - 1, y: art.bottom - 1, inx: -1, iny: -1, skipGate: !!info.landscape },
  ];
  const edges = [
    { name: 'mid-top', x: art.left + art.width / 2, y: art.top, inx: 0, iny: 1 },
    { name: 'mid-left', x: art.left, y: art.top + art.height / 2, inx: 1, iny: 0 },
    { name: 'mid-right', x: art.right - 1, y: art.top + art.height / 2, inx: -1, iny: 0, skipGate: !!info.landscape },
    // mid-bottom（直向）與 mid-right／br（橫向接棋盤側）為相接帶，只記錄不閘門。
    { name: 'mid-bottom', x: art.left + art.width / 2, y: art.bottom - 1, inx: 0, iny: -1, skipGate: true },
  ];

  const samples = [];
  for (const p of [...corners, ...edges]) {
    const at = await meanPatch(data, w, h, p.x * s, p.y * s, 1);
    const inside = await meanPatch(data, w, h, (p.x + p.inx * 6) * s, (p.y + p.iny * 6) * s, 1);
    const outside = await meanPatch(data, w, h, (p.x - p.inx * 6) * s, (p.y - p.iny * 6) * s, 1);
    const rec = {
      name: p.name,
      skipGate: !!p.skipGate,
      at: { r: +at.r.toFixed(1), g: +at.g.toFixed(1), b: +at.b.toFixed(1) },
      dBg: +dist(at, bg).toFixed(2),
      dInk: +dist(at, INK).toFixed(2),
      cross: +dist(inside, outside).toFixed(2),
    };
    const isCorner = ['tl','tr','bl','br'].includes(p.name);
    // 四角：盒角須接近戰場底，且內外 6px 色差小（無直角裁切）。
    // 中段邊：只閘 dBg（矩形盒邊須已淡入底色）；cross 會吃到獸身輪廓，只記錄。
    rec.ok = p.skipGate ? true : (rec.dBg <= CORNER_BG_MAX && (!isCorner || rec.cross <= CROSS_MAX));
    samples.push(rec);
  }
  const gated = samples.filter((x) => !x.skipGate);
  const maxDBg = Math.max(...gated.map((x) => x.dBg));
  const maxCross = Math.max(...gated.map((x) => x.cross));
  return {
    meta: { w, h },
    bg: { r: +bg.r.toFixed(1), g: +bg.g.toFixed(1), b: +bg.b.toFixed(1), dInk: +inkDist.toFixed(2) },
    samples,
    maxDBg,
    maxCross,
    ok: gated.every((x) => x.ok),
  };
}

(async () => {
  const failed = [];
  const report = [];
  for (const vp of VIEWPORTS) {
    let browser;
    try {
      browser = await chromium.launch({ executablePath: CHROME, args: ['--disable-dev-shm-usage', '--no-sandbox', '--renderer-process-limit=1'] });
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: !!vp.isMobile,
        hasTouch: !!vp.isMobile,
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      const errors = await enterBattle(page, BASE);
      for (const phase of ['idle', 'attack']) {
        if (phase === 'attack') {
          await page.evaluate(() => {
            const wrap = document.querySelector('section[data-mode]');
            if (wrap) wrap.setAttribute('data-attack-lock', 'true');
          });
          await page.waitForTimeout(200);
        }
        const info = await layout(page);
        const png = await page.screenshot({ type: 'png' });
        fs.writeFileSync(path.join(OUT, `edge-${vp.name}-${phase}.png`), png);
        const color = await analyzeShot(png, info, 1);
        const chipsOk = !info.creditedVisible && !info.scoreboardVisible;
        const consoleOk = errors.length === 0;
        const ok = consoleOk && chipsOk && color.ok;
        report.push({ vp: vp.name, phase, ok, console: errors, chipsOk, creditedVisible: info.creditedVisible, scoreboardVisible: info.scoreboardVisible, ink: info.ink, maxDBg: color.maxDBg, maxCross: color.maxCross, color });
        console.log(JSON.stringify({ vp: vp.name, phase, ok, consoleOk, chipsOk, maxDBg: color.maxDBg, maxCross: color.maxCross, samples: color.samples, bg: color.bg, ink: info.ink }, null, 2));
        if (!ok) failed.push({ vp: vp.name, phase, errors, chipsOk, color });
      }
      await context.close();
      await browser.close();
      browser = null;
    } catch (e) {
      if (browser) await browser.close().catch(() => {});
      failed.push({ vp: vp.name, phase: 'enter', error: String((e && e.message) || e) });
      console.error('edge-color error', vp.name, e);
    }
  }
  const summaryPath = path.join(OUT, 'edge-report.json');
  fs.writeFileSync(summaryPath, JSON.stringify({ threshold: { CORNER_BG_MAX, CROSS_MAX }, report, failed: failed.length }, null, 2));
  if (failed.length) {
    console.error('asura-edge-color FAILED', failed.map((f) => (f.vp + '/' + (f.phase || 'enter'))).join(','));
    process.exit(1);
  }
  console.log('beast-match3-asura-edge-color.cjs ok', VIEWPORTS.map((v) => v.name).join(','), 'threshold', CORNER_BG_MAX, CROSS_MAX);
})().catch((e) => { console.error(e); process.exit(1); });
