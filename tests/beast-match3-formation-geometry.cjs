#!/usr/bin/env node
/**
 * R6 幾何：後三前二可見盒兩兩不相交、獸身不蓋他人血脈線；
 * 阿修羅卡底與棋盤相接（直向：底對頂；橫向 landscape-play：右對左），容差 ~1px、不相交。
 * 靜止與攻擊鎖定（data-attack-lock）兩態，涵蓋 360/384/390/412 與 844x390，以及 1280。
 * R8：敵數 5→1 本體都在、1–4 面積大於 5、相接保持、棋盤頂／側不跳（手機列高 reserve）。
 */
const { chromium } = require('/workspace/accept-boss-v4/node_modules/playwright');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, f);
const { boxFromRect, pairwiseOverlaps, artHitsForeignHp, asuraBoardJoin, minGap } = require('../lib/beast-game/match3/formation-geometry.ts');

const BASE = process.env.BASE || 'http://127.0.0.1:3145';
const OUT = process.env.OUT || '/dev/shm/gem-layout-r6-shots/geometry';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const JOIN_TOL = Number(process.env.JOIN_TOL || 1.5);
fs.mkdirSync(OUT, { recursive: true });

const ALL_VP = [
  { name: '360', width: 360, height: 780, isMobile: true },
  { name: '384', width: 384, height: 832, isMobile: true },
  { name: '390', width: 390, height: 844, isMobile: true },
  { name: '412', width: 412, height: 915, isMobile: true },
  { name: '1280', width: 1280, height: 800, isMobile: false },
  { name: '844x390', width: 844, height: 390, isMobile: true, landscape: true },
];
const wantVp = (process.env.VIEWPORTS || '360,384,390,412,1280,844x390').split(',');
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

function analyze(raw, joinTol) {
  const arts = raw.arts.map(boxFromRect);
  const units = raw.units.map(boxFromRect);
  const hps = raw.hps.map(boxFromRect);
  const asura = boxFromRect(raw.asura);
  const board = boxFromRect(raw.board);
  const artPairs = pairwiseOverlaps(arts);
  const unitPairs = pairwiseOverlaps(units);
  const hpHits = artHitsForeignHp(arts, hps);
  const join = asuraBoardJoin(asura, board, raw.joinMode, joinTol);
  const minArtGap = arts.length >= 2
    ? Math.min(...arts.flatMap((a, i) => arts.slice(i + 1).map((b) => minGap(a, b))))
    : 0;
  return { artPairs, unitPairs, hpHits, join, minArtGap, joinMode: raw.joinMode, count: arts.length };
}

async function measure(page) {
  const raw = await page.evaluate(() => {
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };
    const enemies = [...document.querySelectorAll('[data-testid="match3-enemy"]')];
    const arts = enemies.map((e) => {
      const art = e.querySelector('[data-testid="match3-enemy-art"]') || e;
      return box(art);
    });
    const units = enemies.map((e) => box(e.querySelector('[data-testid="match3-enemy-unit"]') || e));
    const hps = enemies.map((e) => {
      const hp = e.querySelector('[data-testid="match3-enemy-hpbar"]');
      return hp ? box(hp) : { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
    });
    const asuraBtn = document.querySelector('[data-testid="match3-enemy"][data-asura-body="true"]');
    const asuraUnit = asuraBtn && (asuraBtn.querySelector('[data-testid="match3-enemy-unit"]') || asuraBtn);
    const board = document.querySelector('[data-testid="match3-board"]');
    const wrap = document.querySelector('[data-landscape-play]');
    const landscape = wrap && wrap.getAttribute('data-landscape-play') === 'true';
    return {
      arts, units, hps,
      asura: asuraUnit ? box(asuraUnit) : null,
      board: board ? box(board) : null,
      joinMode: landscape ? 'horizontal' : 'vertical',
      landscape: !!landscape,
      enemyCount: enemies.length,
    };
  });
  if (!raw.asura || !raw.board || raw.enemyCount < 1) {
    return { ok: false, reason: 'missing units (need asura body at this enemy count)', raw: { enemyCount: raw.enemyCount, hasAsura: !!raw.asura, hasBoard: !!raw.board } };
  }
  const idle = analyze(raw, JOIN_TOL);
  const idleOk = idle.artPairs.length === 0 && idle.unitPairs.length === 0 && idle.hpHits.length === 0 && idle.join.ok;

  // attack-lock (corner marks / z-index) — remeasure all locked
  await page.evaluate(() => {
    document.querySelectorAll('[data-testid="match3-enemy"]').forEach((el) => el.setAttribute('data-attack-lock', 'true'));
  });
  await page.waitForTimeout(80);
  const rawAtk = await page.evaluate(() => {
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };
    const enemies = [...document.querySelectorAll('[data-testid="match3-enemy"]')];
    const arts = enemies.map((e) => box(e.querySelector('[data-testid="match3-enemy-art"]') || e));
    const units = enemies.map((e) => box(e.querySelector('[data-testid="match3-enemy-unit"]') || e));
    const hps = enemies.map((e) => {
      const hp = e.querySelector('[data-testid="match3-enemy-hpbar"]');
      return hp ? box(hp) : { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
    });
    const asuraBtn = document.querySelector('[data-testid="match3-enemy"][data-asura-body="true"]');
    const asuraUnit = asuraBtn && (asuraBtn.querySelector('[data-testid="match3-enemy-unit"]') || asuraBtn);
    const board = document.querySelector('[data-testid="match3-board"]');
    const wrap = document.querySelector('[data-landscape-play]');
    const landscape = wrap && wrap.getAttribute('data-landscape-play') === 'true';
    return {
      arts, units, hps,
      asura: asuraUnit ? box(asuraUnit) : null,
      board: board ? box(board) : null,
      joinMode: landscape ? 'horizontal' : 'vertical',
    };
  });
  await page.evaluate(() => {
    document.querySelectorAll('[data-testid="match3-enemy"][data-attack-lock="true"]').forEach((el) => {
      if (!el.getAttribute('data-id')) el.removeAttribute('data-attack-lock');
    });
    // leave natural locks; clear only the ones we forced if they weren't originally locked — simpler: remove all we set if not targeting
    document.querySelectorAll('[data-testid="match3-enemy"]').forEach((el) => {
      if (el.getAttribute('data-target') !== '1') el.removeAttribute('data-attack-lock');
    });
  });
  const atk = analyze(rawAtk, JOIN_TOL);
  const atkOk = atk.artPairs.length === 0 && atk.unitPairs.length === 0 && atk.hpHits.length === 0 && atk.join.ok;
  return {
    ok: idleOk && atkOk,
    idle, atk,
    asura: raw.asura,
    board: raw.board,
    joinMode: raw.joinMode,
    enemyCount: raw.enemyCount,
    asuraArea: raw.asura ? raw.asura.width * raw.asura.height : 0,
  };
}

(async () => {
  const failed = [];
  const results = [];
  for (const vp of VIEWPORTS) {
    const args = ['--disable-dev-shm-usage', '--no-sandbox', '--renderer-process-limit=1'];
    let browser = await chromium.launch({ executablePath: CHROME, args });
    let context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: !!vp.isMobile,
      hasTouch: !!vp.isMobile,
      deviceScaleFactor: 1,
    });
    let page = await context.newPage();
    let errors = [];
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        errors = await enterBattle(page, BASE);
        break;
      } catch (e) {
        const msg = String((e && e.message) || e);
        if (!/crashed|closed|Target/i.test(msg) || attempt === 3) throw e;
        await context.close().catch(() => {});
        await browser.close().catch(() => {});
        await new Promise((r) => setTimeout(r, 4000));
        browser = await chromium.launch({ executablePath: CHROME, args });
        context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          isMobile: !!vp.isMobile,
          hasTouch: !!vp.isMobile,
          deviceScaleFactor: 1,
        });
        page = await context.newPage();
      }
    }
    if (process.env.DEBUG_LAYOUT) {
      const lay = await page.evaluate(() => {
        const asura = document.querySelector('[data-testid="match3-enemy"][data-asura-body="true"]');
        const foes = document.querySelector('[data-testid="match3-enemies"]');
        const unit = asura && asura.querySelector('[data-testid="match3-enemy-unit"]');
        const art = asura && asura.querySelector('[data-testid="match3-enemy-art"]');
        const wrap = document.querySelector('[data-mode]');
        const cs = asura ? getComputedStyle(asura) : null;
        const fs = foes ? getComputedStyle(foes) : null;
        return {
          wrap: wrap ? { box: wrap.getBoundingClientRect(), mode: wrap.getAttribute('data-mode'), land: wrap.getAttribute('data-landscape-play'), display: getComputedStyle(wrap).display, maxWidth: getComputedStyle(wrap).maxWidth, width: getComputedStyle(wrap).width } : null,
          foes: foes ? { box: foes.getBoundingClientRect(), grid: fs.gridTemplateColumns, rows: fs.gridTemplateRows, justItems: fs.justifyItems, width: fs.width, formation: foes.getAttribute('data-formation') } : null,
          asura: asura ? { box: asura.getBoundingClientRect(), width: cs.width, maxWidth: cs.maxWidth, justifySelf: cs.justifySelf, alignSelf: cs.alignSelf, gridColumn: cs.gridColumn, gridRow: cs.gridRow, rank: asura.getAttribute('data-rank') } : null,
          unit: unit ? { box: unit.getBoundingClientRect(), width: getComputedStyle(unit).width, position: getComputedStyle(unit).position } : null,
          art: art ? { box: art.getBoundingClientRect(), width: getComputedStyle(art).width, maxWidth: getComputedStyle(art).maxWidth, height: getComputedStyle(art).height } : null,
        };
      });
      console.log('DEBUG_LAYOUT', JSON.stringify(lay, null, 2));
    }
    let result;
    try {
      result = await measure(page);
      await page.screenshot({ path: path.join(OUT, `geo-${vp.name}.jpg`), type: 'jpeg', quality: 70 });
      const area5 = result.asuraArea || 0;
      const board0 = result.board;
      const counts = [{ n: result.enemyCount, ok: result.ok, area: area5, join: result.idle && result.idle.join, boardJump: 0, boardJumpX: 0 }];
      for (let down = 1; down <= 4; down++) {
        await page.evaluate((k) => {
          const d = window.__m3Debug;
          if (!d || !d.foeHp) throw new Error('no __m3Debug.foeHp');
          d.foeHp(k - 1, 0);
        }, down);
        await page.waitForFunction((n) => document.querySelectorAll('[data-testid="match3-enemy"]').length === n, 5 - down, { timeout: 8000 }).catch(() => {});
        // Wait for --foe-row-reserve layout to settle so board.top matches the opening measurement (avoid mid-grid reflow).
        const targetTop = board0 && board0.top;
        if (targetTop != null) {
          await page.waitForFunction((t) => {
            const b = document.querySelector('[data-testid="match3-board"]');
            if (!b) return false;
            return Math.abs(b.getBoundingClientRect().top - t) <= 2;
          }, targetTop, { timeout: 2500 }).catch(() => {});
        }
        await page.waitForTimeout(200);
        const c = await measure(page);
        const n = c.enemyCount;
        const boardJump = (c.board && board0) ? Math.abs(c.board.top - board0.top) : 99;
        const boardJumpX = (c.board && board0) ? Math.abs(c.board.left - board0.left) : 99;
        const jumpOk = vp.landscape ? (boardJumpX <= 2 || boardJump <= 2) : boardJump <= 2;
        const enlarged = n < 5 ? (c.asuraArea > area5 * 1.02) : true;
        const goldShell = await page.evaluate(() => {
          const asura = document.querySelector('[data-testid="match3-enemy"][data-asura-body="true"]');
          const shell = asura && asura.querySelector('.fusedShell, [class*="fusedShell"]');
          if (!asura) return { present: false };
          const cs = getComputedStyle(asura);
          const shellCs = shell ? getComputedStyle(shell) : null;
          return {
            present: true,
            border: cs.border,
            bg: cs.backgroundColor,
            shellDisplay: shellCs ? shellCs.display : 'none',
          };
        });
        const frameless = !goldShell.present ? false : ((goldShell.shellDisplay === 'none' || !goldShell.shellDisplay) && (!goldShell.border || /0px/.test(goldShell.border)));
        const countOk = !!(c.ok && c.asura && jumpOk && enlarged && frameless);
        counts.push({ n, ok: countOk, area: c.asuraArea, area5, enlarged, boardJump, boardJumpX, jumpOk, frameless, join: c.idle && c.idle.join, reason: c.reason, goldShell });
        await page.screenshot({ path: path.join(OUT, `geo-${vp.name}-count-${n}.jpg`), type: 'jpeg', quality: 70 }).catch(() => {});
        if (!countOk) {
          result = Object.assign({}, result, { ok: false, reason: `count-${n}: ${c.reason || (!c.asura && 'no asura') || (!jumpOk && 'board jump') || (!enlarged && 'not enlarged') || (!frameless && 'gold frame') || 'fail'}` });
        }
      }
      result.counts = counts;
    } catch (e) {
      result = { ok: false, reason: String((e && e.message) || e) };
      await page.screenshot({ path: path.join(OUT, `geo-fail-${vp.name}.jpg`), type: 'jpeg', quality: 70 }).catch(() => {});
    }
    const consoleOk = errors.length === 0;
    const ok = consoleOk && result && result.ok;
    const row = {
      vp: vp.name,
      ok,
      console: errors,
      joinMode: result && result.joinMode,
      idleJoin: result && result.idle && result.idle.join,
      atkJoin: result && result.atk && result.atk.join,
      minArtGap: result && result.idle && result.idle.minArtGap,
      artPairs: result && result.idle && result.idle.artPairs,
      unitPairs: result && result.idle && result.idle.unitPairs,
      hpHits: result && result.idle && result.idle.hpHits,
      atkArtPairs: result && result.atk && result.atk.artPairs,
      atkHpHits: result && result.atk && result.atk.hpHits,
      asura: result && result.asura,
      board: result && result.board,
      counts: result && result.counts,
      reason: result && result.reason,
    };
    console.log(JSON.stringify(row, null, 2));
    results.push(row);
    if (!ok) failed.push(row);
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  if (failed.length) {
    console.error('formation-geometry FAILED', failed.map((f) => f.vp).join(','));
    process.exit(1);
  }
  console.log('beast-match3-formation-geometry.cjs ok', VIEWPORTS.map((v) => v.name).join(','));
})().catch((e) => { console.error(e); process.exit(1); });
