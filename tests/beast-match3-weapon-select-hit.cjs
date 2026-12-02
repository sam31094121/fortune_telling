#!/usr/bin/env node
/**
 * r9 武器選取／彈道落點／命中結算精度（真實伺服端寶器流程，開發用 revive-preview 試玩頁，正式站沒有此頁）。
 *  1) 選取：pointerdown 後下一幀就看到 data-pressed＋data-tap 波紋；放開後只有被按的那一把 data-selected，其他可用的降飽和。
 *  2) 落點：每發飛行中逐幀比對落點與目標卡當下中心（live bounding rect），命中當幀誤差 ≤ AIM_TOL（預設 1.5px）。
 *  3) 結算：連點 3 發 → 3 個獨立動畫、3 筆結算（FIFO、各一次）；結算時間＝命中當幀（≤ 40ms），命中前傷害數字不可見、敵方 HP 不可先變。
 */
const { chromium } = require('/workspace/accept-boss-v4/node_modules/playwright');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.env.BASE || 'http://127.0.0.1:3145';
const OUT = process.env.OUT || '/dev/shm/gem-r9-weapon';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const TOL = Number(process.env.AIM_TOL || 1.5);
const SHOTS = Number(process.env.SHOTS || 3);
fs.mkdirSync(OUT, { recursive: true });
const ALL_VP = [
  { name: '360', width: 360, height: 780, isMobile: true },
  { name: '390', width: 390, height: 844, isMobile: true },
  { name: '1280', width: 1280, height: 800, isMobile: false },
  { name: '844x390', width: 844, height: 390, isMobile: true },
];
const wantVp = (process.env.VIEWPORTS || '360,390,1280,844x390').split(',');
const VIEWPORTS = ALL_VP.filter((v) => wantVp.includes(v.name));
const PAGE = process.env.PAGE_PATH || '/beast-game/revive-preview?els=FIRE,EARTH,WATER,SPACE,AIR&count=9';

const RECORDER = () => {
  const w = window;
  w.__m3TreasureLog = [];
  const rec = w.__r9 = { flights: {}, hp: [], violations: [], selectFrame: null };
  const center = (anim, id) => {
    const host = anim.parentElement;
    const n = host && host.querySelector(`[data-testid="match3-enemy"][data-id="${CSS.escape(id)}"]`);
    if (!n) return null;
    const b = anim.getBoundingClientRect(), r = n.getBoundingClientRect();
    return { x: r.left + r.width / 2 - b.left, y: r.top + r.height / 2 - b.top };
  };
  const mo = new MutationObserver((list) => {
    const t = performance.now();
    for (const m of list) {
      if (m.type === 'childList') {
        for (const n of m.addedNodes) if (n.nodeType === 1 && n.matches('[data-testid="treasure-animation"]')) {
          const id = n.dataset.flightId;
          rec.flights[id] ||= { id, mountT: t, target: n.dataset.targetId, kelu: n.dataset.kelu === 'true', intent: n.dataset.intent === 'true', maxErr: 0, impactErr: null, impactedAt: null, damage: Number(n.dataset.damage || 0), node: true };
        }
      } else if (m.type === 'attributes') {
        const el = m.target;
        if (m.attributeName === 'data-impacted' && el.matches('[data-testid="treasure-animation"]')) {
          const f = rec.flights[el.dataset.flightId]; if (!f) continue;
          const c = center(el, el.dataset.targetId);
          f.impactedAt = Number(el.dataset.impactedAt); f.frameLag = Number(el.dataset.impactedAt) - Number(el.dataset.impactFrame);
          if (c) f.impactErr = Math.hypot(c.x - Number(el.dataset.impactX), c.y - Number(el.dataset.impactY));
          f.targetHit = !!el.parentElement.querySelector(`[data-testid="match3-enemy"][data-id="${CSS.escape(el.dataset.targetId)}"][data-treasure-hit="true"]`);
        }
        if ((m.attributeName === 'data-impact-x' || m.attributeName === 'data-impact-y') && el.matches('[data-testid="treasure-animation"]') && el.dataset.impacted !== 'true') {
          // 元件每一幀重瞄後（同一幀、繪製前）比對：落點／落點標記 vs 目標卡當下中心。
          const f = rec.flights[el.dataset.flightId]; if (!f) continue;
          const c = center(el, el.dataset.targetId);
          if (c) f.maxErr = Math.max(f.maxErr, Math.hypot(c.x - Number(el.dataset.impactX), c.y - Number(el.dataset.impactY)));
          const lock = el.parentElement.querySelector(`[data-testid="match3-enemy"][data-id="${CSS.escape(el.dataset.targetId)}"]`);
          const lm = el.querySelector('[data-testid="treasure-landing"]');
          if (lm && lock) { const r = lock.getBoundingClientRect(), q = lm.getBoundingClientRect(); f.landDelta = Math.max(f.landDelta || 0, Math.abs((q.left + q.width / 2) - (r.left + r.width / 2)), Math.abs((q.top + q.height / 2) - (r.top + r.height / 2))); }
        }
        if (m.attributeName === 'aria-valuenow' && el.matches('[data-testid="match3-enemy-hpbar"]')) {
          const foe = el.closest('[data-testid="match3-enemy"]');
          rec.hp.push({ t, id: foe && foe.dataset.id, hp: Number(el.getAttribute('aria-valuenow')), old: Number(m.oldValue) });
        }
      }
    }
  });
  mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeOldValue: true, attributeFilter: ['data-impacted', 'data-impact-x', 'data-impact-y', 'aria-valuenow'] });
  const frame = () => {
    for (const a of document.querySelectorAll('[data-testid="treasure-animation"]')) {
      const f = rec.flights[a.dataset.flightId]; if (!f) continue;
      const impacted = a.dataset.impacted === 'true';
      const lock = a.parentElement.querySelector(`[data-testid="match3-enemy"][data-id="${CSS.escape(a.dataset.targetId)}"]`);
      if (!impacted) {
        const dmg = a.querySelector('[data-testid="treasure-damage"]');
        if (dmg && !f.intent && performance.now() - f.mountT < Number(a.dataset.impactMs || 828) - 34) {
          const op = Number(getComputedStyle(dmg).opacity);
          if (op > 0.05) rec.violations.push(`damage numeral visible before impact ${f.id} op=${op}`);
        }
        if (lock && lock.dataset.treasureLock !== 'true') f.lockMissing = (f.lockMissing || 0) + 1;
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const summary = [];
  let failed = 0;
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.isMobile, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    const ignore = /pwa\/|favicon|Failed to load resource/i;
    page.on('pageerror', (e) => errors.push('pageerror:' + String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !ignore.test(m.text())) errors.push('console:' + m.text()); });
    const fails = [];
    try {
      await page.goto(new URL(PAGE, BASE).toString(), { waitUntil: 'domcontentloaded', timeout: 120000 });
      const btnSel = '[data-testid="orb-treasures"] button[data-treasure]:not([disabled]):not([data-r9-skip])';
      await page.waitForFunction(() => { const bs = [...document.querySelectorAll('[data-testid="orb-treasures"] button[data-treasure]')]; bs.forEach((b) => { if (b.dataset.treasure === 'AIR' && b.dataset.variant === '4') b.setAttribute('data-r9-skip', ''); }); return bs.some((b) => !b.disabled && !b.hasAttribute('data-r9-skip')); }, null, { timeout: 120000 });
      await page.locator(btnSel).first().waitFor({ state: 'visible', timeout: 120000 });
      await page.waitForTimeout(1500);
      await page.evaluate(RECORDER);
      const btn = page.locator(btnSel).first();
      const key = await btn.evaluate((b) => b.dataset.treasure + ':' + b.dataset.variant);
      const box = await btn.boundingBox();
      // 1) 選取回饋：按下後下一幀
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      const sel = await btn.evaluate((b) => new Promise((res) => requestAnimationFrame(() => { const cs = getComputedStyle(b); res({ pressed: b.dataset.pressed, tap: b.dataset.tap, anim: cs.animationName, transform: cs.transform }); })));
      await page.mouse.up();
      if (sel.pressed !== 'true' || !sel.tap || !/r9-tap/.test(sel.anim)) fails.push('press feedback not within 1 frame ' + JSON.stringify(sel));
      await page.waitForTimeout(16);
      const selState = await page.evaluate((k) => {
        const all = [...document.querySelectorAll('[data-testid="orb-treasures"] button[data-treasure]')];
        const on = all.filter((b) => b.dataset.selected === 'true').map((b) => b.dataset.treasure + ':' + b.dataset.variant);
        const me = all.find((b) => b.dataset.treasure + ':' + b.dataset.variant === k);
        const other = all.find((b) => b !== me && !b.disabled);
        return { on, meShadow: me && getComputedStyle(me).boxShadow, otherFilter: other ? getComputedStyle(other).filter : 'none-available' };
      }, key);
      if (selState.on.length !== 1 || selState.on[0] !== key) fails.push('selected weapon not unique/correct ' + JSON.stringify(selState.on));
      if (!/inset/.test(selState.meShadow || '')) fails.push('selected weapon has no inset ring');
      if (!/saturate/.test(selState.otherFilter)) fails.push('other weapons not dimmed ' + selState.otherFilter);
      // 3) 連點（第 1 發已送出，再補 SHOTS-1 發）
      for (let i = 1; i < SHOTS; i++) { await page.waitForTimeout(90); await btn.click({ timeout: 3000 }).catch(() => {}); }
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(OUT, `${vp.name}-flight.png`) });
      await page.waitForFunction((n) => (window.__m3TreasureLog || []).length >= n, process.env.STRICT_SHOTS === '0' ? 1 : SHOTS, { timeout: 20000 }).catch(() => {});
      if (process.env.STRICT_SHOTS === '0') await page.waitForTimeout(3000);
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, `${vp.name}-after.png`) });
      await page.waitForTimeout(2200);
      const rec = await page.evaluate(() => ({ flights: Object.values(window.__r9.flights), hp: window.__r9.hp, violations: window.__r9.violations, log: window.__m3TreasureLog, live: document.querySelectorAll('[data-testid="treasure-animation"]').length, marks: document.querySelectorAll('[data-treasure-lock],[data-treasure-hit]').length }));
      const flights = rec.flights.filter((f) => !f.kelu && !f.intent);
      const ids = rec.log.map((l) => l.id);
      if (new Set(ids).size !== ids.length) fails.push('duplicate settlement ' + ids.join(','));
      // STRICT_SHOTS=0：連發到敵方全滅時，之後的請求會被伺服端拒絕（正常）；此時要求「每個已確認的飛行都各自結算一次、全部清掉」。
      if (rec.log.length !== flights.length) fails.push(`settlements ${rec.log.length} != confirmed flights ${flights.length}`);
      if (process.env.STRICT_SHOTS !== '0' && flights.length !== SHOTS) fails.push(`flights ${flights.length} != shots ${SHOTS}`);
      if (!flights.length) fails.push('no confirmed flight');
      const seq = ids.map((id) => Number(id.split(':treasure:')[1]));
      if (seq.some((n, i) => i && n <= seq[i - 1])) fails.push('settlement not FIFO ' + seq.join(','));
      for (const l of rec.log) {
        const f = flights.find((x) => x.id === l.id);
        if (!f) { fails.push('settlement without own flight ' + l.id); continue; }
        if (f.impactedAt == null) { fails.push('flight never impacted ' + f.id); continue; }
        const d = l.t - f.impactedAt;
        if (d < -1 || d > 40) fails.push(`settle not at impact ${f.id} dt=${d.toFixed(1)}ms`);
        if (f.impactErr == null || f.impactErr > TOL) fails.push(`impact error ${f.id} ${f.impactErr}`);
        if (!f.targetHit) fails.push('target not flashed at impact ' + f.id);
        if ((f.landDelta || 0) > TOL + 0.5) fails.push(`landing mark off target ${f.id} ${f.landDelta}`);
        if (f.maxErr > TOL) fails.push(`in-flight aim error ${f.id} ${f.maxErr}`);
        if (f.lockMissing) fails.push(`lock mark missing ${f.lockMissing} frames ${f.id}`);
      }
      const firstImpact = Math.min(...flights.map((f) => f.impactedAt ?? Infinity));
      const lastSettle = Math.max(...rec.log.map((l) => l.t));
      for (const h of rec.hp) {
        if (h.hp === h.old) continue;
        // 最後一發結算 600ms 之後的變化屬於勝負演出（擊倒收尾），不算寶器結算。
        if (h.t > lastSettle + 600) continue;
        if (h.t < firstImpact - 1) fails.push(`HP changed before first impact ${h.id} ${h.old}->${h.hp}`);
        const near = rec.log.some((l) => h.t >= l.t - 1 && h.t - l.t < 250); // React 提交 HP 條的延遲（擊倒演出負載下 dev 約 60–110ms）
        if (!near) fails.push(`HP change not tied to a settlement ${h.id} ${h.old}->${h.hp} t=${h.t.toFixed(0)}`);
      }
      fails.push(...rec.violations.slice(0, 5));
      if (rec.live) fails.push('flights not cleared ' + rec.live);
      if (rec.marks) fails.push('lock/hit marks left ' + rec.marks);
      if (errors.length) fails.push(...errors.slice(0, 5));
      summary.push({ vp: vp.name, flightIds: flights.map((f) => f.id).join(','), key, shots: SHOTS, settle: rec.log.length, maxFlightErr: Math.max(...flights.map((f) => f.maxErr)).toFixed(2), impactErr: flights.map((f) => (f.impactErr ?? -1).toFixed(2)).join('/'), settleDt: rec.log.map((l) => { const f = flights.find((x) => x.id === l.id); return f && f.impactedAt != null ? (l.t - f.impactedAt).toFixed(1) : 'na'; }).join('/'), hpChanges: rec.hp.filter((h) => h.hp !== h.old).length, hpLog: rec.hp.filter((h) => h.hp !== h.old).map((h) => h.id + ':' + h.old + '>' + h.hp + '@' + h.t.toFixed(0)).join(' '), settleLog: rec.log.map((l) => l.targetId + ':' + l.damage + '@' + l.t.toFixed(0)).join(' '), frameLag: flights.map((f) => f.frameLag ?? -1).join('/'), fails });
    } catch (e) {
      fails.push('exception ' + String(e).slice(0, 300));
      fails.push('state ' + await page.evaluate(() => location.href + ' | ' + JSON.stringify([...document.querySelectorAll('[data-testid="orb-treasures"] button')].map((b) => [b.dataset.treasure, b.disabled])) + ' | ' + document.body.innerText.slice(0, 160)).catch((x) => String(x)));
      fails.push(...errors.slice(0, 3));
      summary.push({ vp: vp.name, fails });
      await page.screenshot({ path: path.join(OUT, `${vp.name}-error.png`) }).catch(() => {});
    }
    if (fails.length) failed++;
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
  for (const s of summary) console.log(`${s.fails.length ? 'FAIL' : 'PASS'} ${s.vp} ${JSON.stringify({ ...s, fails: undefined })}${s.fails.length ? '\n   ' + s.fails.join('\n   ') : ''}`);
  console.log(failed ? `weapon-select-hit: ${failed} viewport(s) FAILED` : 'weapon-select-hit: all PASS');
  process.exit(failed ? 1 : 0);
})();
