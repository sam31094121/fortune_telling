#!/usr/bin/env node
/**
 * 寶石捷連線戰鬥畫面「只准阿拉伯數字」自動檢查。
 * 走過已渲染的戰鬥 DOM：可見文字節點、::before / ::after 的 content、按鈕可見標籤。
 * 允許：0-9 與 . / + - × % : 及空白、unicode 減號 −。
 * 略過：aria-label、title、hidden、sr-only、clip-path:inset(50%)、1px 裁切、SVG <title>。
 * 用法：BASE=http://127.0.0.1:PORT node tests/beast-match3-no-text.cjs
 *       可選 VIEWPORTS=360,390  PHASES=idle,attack,result,help
 */
const runtime = require('./browser-runtime.cjs');
const { chromium } = runtime.loadPlaywright();
const fs = require('node:fs');
const path = require('node:path');

const BASE = runtime.resolveBase();
const OUT = runtime.resolveOut('/dev/shm/gem-layout-r4-shots/no-text');
const CHROME = runtime.resolveChrome();
fs.mkdirSync(OUT, { recursive: true });

const ALL_VP = [
  { name: '360', width: 360, height: 780, isMobile: true },
  { name: '390', width: 390, height: 844, isMobile: true },
  { name: '1280', width: 1280, height: 800, isMobile: false },
  { name: '844x390', width: 844, height: 390, isMobile: true, landscape: true },
];
const wantVp = (process.env.VIEWPORTS || '360,390,1280,844x390').split(',');
const VIEWPORTS = ALL_VP.filter((v) => wantVp.includes(v.name));
const PHASES = (process.env.PHASES || 'idle,help,attack,result').split(',');

const SCAN_FN = () => {
  const ALLOWED = /^[0-9.\/*+\-×%:\s−]*$/;
  const root = document.querySelector('section[data-mode]') || document.querySelector('[data-testid="match3-board"]')?.closest('section') || document.querySelector('[data-testid="match3-board"]');
  if (!root) return { ok: false, errors: [{ kind: 'missing-root', text: 'no battle root' }] };

  const skipped = (el) => {
    if (!el || el.nodeType !== 1) return true;
    if (el.tagName === 'TITLE' && el.closest('svg')) return true;
    if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.tagName === 'NOSCRIPT') return true;
    if (el.closest('[data-testid="match3-drag-coach"]')) return true;
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden') return true;
    const clip = st.clipPath || st.webkitClipPath || '';
    if (/inset\(\s*50%/.test(clip)) return true;
    if (st.clip && /rect\(\s*(0|1px)/.test(st.clip) && (parseFloat(st.width) <= 1 || parseFloat(st.height) <= 1)) return true;
    const r = el.getBoundingClientRect();
    if ((r.width <= 1 && r.height <= 1) || el.getClientRects().length === 0) return true;
    return false;
  };
  const ancestorSkipped = (el) => {
    let p = el;
    while (p) {
      if (skipped(p)) return true;
      if (p === root) break;
      p = p.parentElement;
    }
    return false;
  };

  const hits = [];
  const add = (kind, text, el) => {
    const t = String(text).replace(/\s+/g, ' ').trim();
    if (!t || ALLOWED.test(t)) return;
    const tag = el?.tagName?.toLowerCase() || '';
    const testid = el?.getAttribute?.('data-testid') || '';
    const cls = (typeof el?.className === 'string' ? el.className : '') .slice(0, 80);
    hits.push({ kind, text: t.slice(0, 80), tag, testid, cls });
  };

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (!n.nodeValue || !n.nodeValue.trim()) continue;
    const el = n.parentElement;
    if (!el || ancestorSkipped(el)) continue;
    add('text', n.nodeValue, el);
  }

  for (const el of root.querySelectorAll('*')) {
    if (ancestorSkipped(el)) continue;
    for (const pseudo of ['::before', '::after']) {
      const st = getComputedStyle(el, pseudo);
      let c = st.content;
      if (!c || c === 'none' || c === 'normal' || c === '""' || c === "''") continue;
      if (/^url\(/i.test(c)) continue;
      const parts = [];
      const re = /"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|attr\(\s*([A-Za-z_:][\w:.-]*)\s*\)/g;
      let m;
      let matched = false;
      while ((m = re.exec(c))) {
        matched = true;
        if (m[1] != null) parts.push(m[1].replace(/\\"/g, '"'));
        else if (m[2] != null) parts.push(m[2].replace(/\\'/g, "'"));
        else if (m[3]) parts.push(el.getAttribute(m[3]) || '');
      }
      if (!matched) continue;
      add('pseudo' + pseudo, parts.join(''), el);
    }
    if (el.tagName === 'BUTTON' || el.getAttribute('role') === 'button' || el.tagName === 'A') {
      const bits = [];
      const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let tn;
      while ((tn = tw.nextNode())) {
        if (!tn.nodeValue || !tn.nodeValue.trim()) continue;
        if (tn.parentElement && ancestorSkipped(tn.parentElement)) continue;
        bits.push(tn.nodeValue);
      }
      add('button', bits.join(' '), el);
    }
  }
  return { ok: hits.length === 0, errors: hits, root: root.getAttribute('data-mode') || root.tagName };
};

async function enterBattle(page, base) {
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror:' + String(e)));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push('console:' + msg.text()); });
  await page.goto(new URL('/beast-game/match3-hard', base).toString(), { waitUntil: 'domcontentloaded', timeout: 90000 });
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
  await page.waitForTimeout(600);
  return errors;
}

function findPath(cells, n) {
  const map = new Map(cells.map((c) => [`${c.r},${c.c}`, c]));
  // 困難模式可斜連：上下左右與四個斜角都算相鄰。
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const start of cells) {
    const path = [start];
    const used = new Set([`${start.r},${start.c}`]);
    const dfs = () => {
      if (path.length >= n) return true;
      const last = path[path.length - 1];
      for (const [dr, dc] of dirs) {
        const k = `${last.r + dr},${last.c + dc}`;
        const nxt = map.get(k);
        if (!nxt || used.has(k) || !start.el || !nxt.el || nxt.el !== start.el) continue;
        used.add(k); path.push(nxt);
        if (dfs()) return true;
        path.pop(); used.delete(k);
      }
      return false;
    };
    if (dfs()) return path.slice();
  }
  return null;
}

async function measure(page) {
  return page.evaluate(() => {
    const board = document.querySelector('[data-testid="match3-board"]');
    const wrap = document.querySelector('[data-mode]');
    const cells = [...document.querySelectorAll('[data-testid="match3-board"] [data-r]')];
    const rows = new Set(cells.map((c) => c.getAttribute('data-r'))).size;
    const cols = new Set(cells.map((c) => c.getAttribute('data-c'))).size;
    const orbs = cells.map((c) => c.getBoundingClientRect());
    const minOrb = orbs.reduce((m, r) => Math.min(m, r.width, r.height), 99);
    const wrapEl = document.querySelector('section[data-mode]') || document.querySelector('[data-mode]');
    const foes = wrapEl?.querySelector('[data-testid="match3-enemies"]') || [...(wrapEl?.querySelectorAll('div') || [])].find((el) => /(?:^|\s)[^\s]*foes/.test(el.className) && el.querySelector('[data-testid="match3-enemy"]'));
    const team = wrapEl?.querySelector('[data-testid="match3-team"]') || [...(wrapEl?.querySelectorAll('div') || [])].find((el) => /(?:^|\s)[^\s]*team/.test(el.className) && el.querySelector('[data-testid="match3-ally"]'));
    const boardR = board?.getBoundingClientRect();
    const teamR = team?.getBoundingClientRect();
    const foesR = foes?.getBoundingClientRect();
    const clipped = (el) => {
      const r = el.getBoundingClientRect();
      const vw = window.innerWidth, vh = window.innerHeight;
      return r.width > 4 && r.height > 4 && (r.left < -2 || r.top < -2 || r.right > vw + 2 || r.bottom > vh + 2);
    };
    const units = [...document.querySelectorAll('[data-testid="match3-enemy"], [data-testid="match3-ally"]')];
    const overlapPairs = [];
    if (boardR && teamR) {
      const x = Math.max(0, Math.min(boardR.right, teamR.right) - Math.max(boardR.left, teamR.left));
      const y = Math.max(0, Math.min(boardR.bottom, teamR.bottom) - Math.max(boardR.top, teamR.top));
      if (x > 8 && y > 8) overlapPairs.push('board-team');
    }
    const chip = document.querySelector('[data-testid="match3-revive-chip"]');
    const mid = [...document.querySelectorAll('[data-testid="match3-ally"]')][2];
    if (chip && mid) {
      const a = chip.getBoundingClientRect(), b = mid.getBoundingClientRect();
      const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
      const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      if (x > 4 && y > 4) overlapPairs.push('chip-mid-ally');
    }
    const forfeit = [...document.querySelectorAll('[data-testid="match3-forfeit-bar"]')].find((el) => {
      const st = getComputedStyle(el);
      return st.display !== 'none' && st.visibility !== 'hidden' && el.getClientRects().length;
    });
    if (forfeit && boardR && window.innerWidth > window.innerHeight) {
      const a = forfeit.getBoundingClientRect();
      const x = Math.max(0, Math.min(a.right, boardR.right) - Math.max(a.left, boardR.left));
      const y = Math.max(0, Math.min(a.bottom, boardR.bottom) - Math.max(a.top, boardR.top));
      if (x > 8 && y > 8) overlapPairs.push('forfeit-board');
    }
    const asura = document.querySelector('[data-asura-body]');
    const asuraScale = asura ? parseFloat(getComputedStyle(asura).scale || getComputedStyle(asura).transform) : null;
    return {
      rows, cols, minOrb: Math.round(minOrb * 10) / 10,
      foeHeight: foesR ? Math.round(foesR.height * 10) / 10 : 0,
      teamHeight: teamR ? Math.round(teamR.height * 10) / 10 : 0,
      gapBoardTeam: boardR && teamR ? Math.round((teamR.top - boardR.bottom) * 10) / 10 : null,
      gapFoesBoard: boardR && foesR ? Math.round((boardR.top - foesR.bottom) * 10) / 10 : null,
      clippedUnits: units.filter(clipped).length,
      overlap: overlapPairs.length,
      overlapPairs,
      landscapePlay: window.innerWidth > window.innerHeight,
      asuraScale,
      visualGap: (orbs.length && document.querySelector('[data-testid="match3-ally"]')) ? Math.round((Math.min(...[...document.querySelectorAll('[data-testid="match3-ally"]')].map((e) => e.getBoundingClientRect().top)) - Math.max(...orbs.map((r) => r.bottom))) * 10) / 10 : null,
    };
  });
}

async function dragAttack(page, context) {
  let chain = null;
  for (let attempt = 0; attempt < 8 && !chain; attempt++) {
    const cells = await page.locator('[data-testid="match3-board"] [data-r]').evaluateAll((es) =>
      es.map((e) => ({ r: +e.dataset.r, c: +e.dataset.c, el: e.dataset.el })),
    );
    chain = findPath(cells, 6) || findPath(cells, 5) || findPath(cells, 4) || findPath(cells, 3);
    if (!chain) await page.waitForTimeout(400);
  }
  if (!chain) throw new Error('no 3+ path on board');
  const points = [];
  for (const p of chain) {
    const b = await page.locator(`[data-testid="match3-board"] [data-r="${p.r}"][data-c="${p.c}"]`).boundingBox();
    if (!b) throw new Error('missing cell box');
    points.push({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
  }
  const touch = await context.newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [points[0]] });
  for (const p of points.slice(1)) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] });
    await page.waitForTimeout(40);
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  // wait briefly for weapon / lock-on to appear
  for (let i = 0; i < 20; i++) {
    const ready = await page.evaluate(() => !!(
      document.querySelector('[data-attack-lock], [data-testid="match3-hit-damage"], [data-testid="match3-flying-weapon"], svg.flyingWeapon, [class*="flyingWeapon"]')
    ));
    if (ready) return chain.length;
    await page.waitForTimeout(80);
  }
  return chain.length;
}

async function openHelp(page) {
  const btn = page.locator('[data-testid="match3-help"], [aria-label="玩法與操作"]').first();
  if (await btn.count()) {
    await btn.click();
    await page.waitForTimeout(300);
    return true;
  }
  return false;
}

async function closeHelp(page) {
  const btn = page.locator('[data-testid="match3-help"][aria-expanded="true"], [aria-label="玩法與操作"][aria-expanded="true"]').first();
  if (await btn.count()) {
    await btn.click();
    await page.waitForTimeout(200);
  }
}

async function openResult(page) {
  const forfeit = page.locator('[data-testid="match3-forfeit"]').locator('visible=true').first();
  await forfeit.click();
  const confirm = page.locator('[data-testid="match3-forfeit-confirm"]:visible').first();
  await confirm.waitFor({ state: 'visible', timeout: 5000 });
  // 未出手的確認會回選卡，無法用來驗收結算。只讀伺服器版本衍生的標示。
  const acted = await page.getByTestId('match3-leave-note').first().getAttribute('data-acted');
  if (acted !== 'true') throw new Error('尚無伺服器確認的出手，確認後將回選卡，無法測試結算');
  await confirm.click();
  await page.waitForSelector('[data-testid="match3-next"], [data-battle-result-banner], .result, [class*="result"]', { timeout: 20000 });
  await page.waitForTimeout(500);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: fs.existsSync(CHROME) ? CHROME : undefined,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const report = [];
  let failed = 0;
  try {
    for (const vp of VIEWPORTS) {
      const rec = { vp: vp.name, phases: {}, errors: [] };
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: !!vp.isMobile,
        hasTouch: true,
        deviceScaleFactor: 1,
        isLandscape: !!vp.landscape,
      });
      const page = await context.newPage();
      const badRes = [];
      page.on('response', (r) => { if (r.status() >= 400) badRes.push(r.status() + ' ' + r.url()); });
      try {
        rec.console = await enterBattle(page, BASE);
        rec.badRes = badRes;
        if (PHASES.includes('idle')) {
          rec.metrics = await measure(page);
          rec.phases.idle = await page.evaluate(SCAN_FN);
          await page.screenshot({ path: path.join(OUT, `idle-${vp.name}.jpg`), type: 'jpeg', quality: 80, animations: 'disabled' }).catch(() => {});
        }
        if (PHASES.includes('help')) {
          rec.helpOpened = await openHelp(page);
          rec.phases.help = await page.evaluate(SCAN_FN);
          await page.screenshot({ path: path.join(OUT, `help-${vp.name}.jpg`), type: 'jpeg', quality: 70, animations: 'disabled' }).catch(() => {});
          await closeHelp(page);
        }
        if (PHASES.includes('attack')) {
          try {
            rec.chainLen = await dragAttack(page, context);
            rec.phases.attack = await page.evaluate(SCAN_FN);
            await page.screenshot({ path: path.join(OUT, `attack-${vp.name}.jpg`), type: 'jpeg', quality: 70, animations: 'allow' }).catch(() => {});
            await page.waitForTimeout(1800);
          } catch (e) {
            rec.phases.attack = { ok: false, errors: [{ kind: 'attack-fail', text: String(e) }] };
          }
        }
        if (PHASES.includes('result')) {
          if (!PHASES.includes('attack')) rec.chainLen = await dragAttack(page, context);
          await openResult(page);
          rec.phases.result = await page.evaluate(SCAN_FN);
          await page.screenshot({ path: path.join(OUT, `result-${vp.name}.jpg`), type: 'jpeg', quality: 80, animations: 'disabled' }).catch(() => {});
        }
        const ignRes = (u) => /favicon|\/pwa\//i.test(u);
        rec.consoleAfter = rec.console.filter((x) => !/favicon|\/pwa\/icon|hydration|Download the React DevTools|Failed to load resource/i.test(x));
        rec.failedNet = badRes.filter((u) => !ignRes(u));
        const textFail = Object.values(rec.phases).some((p) => p && p.ok === false);
        const layoutFail = rec.metrics && (rec.metrics.overlap > 0 || rec.metrics.clippedUnits > 0);
        rec.ok = !textFail && !layoutFail && rec.consoleAfter.length === 0 && rec.failedNet.length === 0;
        if (!rec.ok) failed++;
        report.push(rec);
        console.log(JSON.stringify({
          vp: rec.vp,
          ok: rec.ok,
          console: rec.consoleAfter.length,
          overlap: rec.metrics?.overlap,
          clip: rec.metrics?.clippedUnits,
          gapBoardTeam: rec.metrics?.gapBoardTeam, visualGap: rec.metrics?.visualGap,
          minOrb: rec.metrics?.minOrb, failedNet: rec.failedNet, consoleAfter: rec.consoleAfter.length,
          overlapPairs: rec.metrics?.overlapPairs,
          phases: Object.fromEntries(Object.entries(rec.phases).map(([k, v]) => [k, { ok: v.ok, n: (v.errors || []).length, sample: (v.errors || []).slice(0, 8) }])),
        }));
      } catch (e) {
        failed++;
        rec.ok = false;
        rec.fail = String(e);
        report.push(rec);
        console.log(JSON.stringify({ vp: vp.name, ok: false, fail: String(e) }));
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  if (failed) {
    console.error('FAIL', failed, 'viewport(s)');
    process.exit(1);
  }
  console.log('PASS', VIEWPORTS.length, 'viewports');
})().catch((e) => { console.error(e); process.exit(1); });
