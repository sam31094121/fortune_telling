#!/usr/bin/env node
/**
 * /bazi 五行大卡片：production 實測零重疊、零橫向捲軸、零 Console 錯誤，並輸出四張截圖。
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = (process.env.SCREEN_HEALTH_BASE_URL || 'http://localhost:8888').replace(/\/$/, '');
const ARTIFACT_DIR = process.env.BAZI_LUXURY_ARTIFACT_DIR || '/opt/cursor/artifacts';
mkdirSync(ARTIFACT_DIR, { recursive: true });

function overlap(a, b) {
  const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return x > 1 && y > 1;
}

async function fillChart(page) {
  await page.goto(`${BASE}/bazi`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /親朋好友/ }).click();
  await page.locator('[data-field="name"] input').fill('公開測試');
  await page.locator('input[aria-label="民國年"]').fill('1990');
  await page.locator('input[aria-label="月份"]').fill('05');
  await page.locator('input[aria-label="日期"]').fill('15');
  await page.getByRole('button', { name: /男性/ }).click();
  await page.getByRole('button', { name: /我知道出生時辰/ }).click();
  await page.getByRole('button', { name: /巳時/ }).click();
  await page.getByRole('button', { name: /立即開始|查看今日結果|重新分析/ }).click();
  const open = page.getByRole('button', { name: /開啟命盤|查看命盤|進入命盤/ });
  try {
    await open.first().waitFor({ timeout: 20000 });
    await open.first().click();
  } catch {
    // 若儀式層按鈕文案不同，改等五行盤出現。
  }
  await page.locator('[data-bazi-five-card="true"]').waitFor({ timeout: 45000 });
}

async function measure(page, label) {
  const report = await page.evaluate(() => {
    const nodes = [...document.querySelectorAll('[data-bazi-orbit-node], [data-bazi-tengod-plaque], [data-bazi-link-label], [data-bazi-center-seal], [data-bazi-reading-panel], [data-bazi-orbit-node] p, [data-bazi-tengod-plaque] span')];
    const boxes = nodes.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        id: el.getAttribute('data-bazi-orbit-node')
          || el.getAttribute('data-bazi-tengod-plaque')
          || el.getAttribute('data-bazi-link-label')
          || el.tagName,
        text: (el.textContent || '').trim().slice(0, 24),
        left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height,
      };
    }).filter((box) => box.width > 0 && box.height > 0);

    const collisions = [];
    const nodeBoxes = boxes.filter((box) => ['木', '火', '土', '金', '水'].includes(box.id) || ['比肩', '劫財', '食神', '傷官', '偏財', '正財', '七殺', '正官', '偏印', '正印'].includes(box.id));
    for (let i = 0; i < nodeBoxes.length; i += 1) {
      for (let j = i + 1; j < nodeBoxes.length; j += 1) {
        const a = nodeBoxes[i];
        const b = nodeBoxes[j];
        const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        if (x > 1 && y > 1) collisions.push(`${a.id}×${b.id}`);
      }
    }

    const clipped = boxes.filter((box) => box.right > window.innerWidth + 1 || box.left < -1);
    const visibleNodes = [...document.querySelectorAll('[data-bazi-orbit-node]')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 8 && r.height > 8;
    }).length;
    const visiblePlaques = [...document.querySelectorAll('[data-bazi-tengod-plaque]')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 8 && r.height > 8;
    }).length;
    const colors = [...document.querySelectorAll('[data-bazi-orbit-node]')].map((el) => {
      const inner = el.querySelector('span');
      const bg = inner ? getComputedStyle(inner).backgroundImage + getComputedStyle(inner).backgroundColor : '';
      return { id: el.getAttribute('data-bazi-orbit-node'), bg };
    });
    return {
      collisions,
      clipped: clipped.map((box) => box.id),
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      boxes: nodeBoxes,
      visibleNodes,
      visiblePlaques,
      colors,
    };
  });

  if (report.collisions.length) {
    throw new Error(`${label} 重疊：${report.collisions.join('、')}`);
  }
  if (report.scrollWidth > report.clientWidth + 1) {
    throw new Error(`${label} 橫向捲軸 ${report.scrollWidth}>${report.clientWidth}`);
  }
  if (report.clipped.length) {
    throw new Error(`${label} 截斷：${report.clipped.join('、')}`);
  }
  if (report.visibleNodes !== 5) throw new Error(`${label} 五行圈可見數 ${report.visibleNodes}，應為 5`);
  if (report.visiblePlaques !== 10) throw new Error(`${label} 十神銘牌可見數 ${report.visiblePlaques}，應為 10`);
  const unique = new Set(report.colors.map((item) => item.bg));
  if (unique.size < 5) throw new Error(`${label} 五行圈本色未分開：${JSON.stringify(report.colors)}`);
  const extra = await page.evaluate(() => {
    const ke = document.querySelectorAll('[data-bazi-link-label="ke"]').length;
    const center = document.querySelector('[data-bazi-center-seal]');
    const svg = document.querySelector('[data-bazi-five-stage] svg');
    const earthGlyph = document.querySelector('[data-wuxing="土"] p');
    const centerBox = center?.getBoundingClientRect();
    const shengHits = [...document.querySelectorAll('[data-bazi-link-label="sheng"]')].filter((el) => {
      if (!centerBox) return false;
      const r = el.getBoundingClientRect();
      const x = Math.max(0, Math.min(centerBox.right, r.right) - Math.max(centerBox.left, r.left));
      const y = Math.max(0, Math.min(centerBox.bottom, r.bottom) - Math.max(centerBox.top, r.top));
      return x > 1 && y > 1;
    }).length;
    return {
      ke,
      shengHits,
      centerZ: center ? Number(getComputedStyle(center).zIndex) : 0,
      svgZ: svg ? Number(getComputedStyle(svg).zIndex) : 0,
      earthColor: earthGlyph ? getComputedStyle(earthGlyph).color : '',
    };
  });
  if (extra.ke !== 0) throw new Error(`${label} 仍有剋字 ${extra.ke} 個`);
  if (extra.shengHits !== 0) throw new Error(`${label} 生字與日主圓重疊`);
  if (!(extra.centerZ > extra.svgZ)) throw new Error(`${label} 日主圓未疊在連線之上`);
  if (!label.includes('-print') && extra.earthColor !== 'rgb(246, 231, 194)') {
    throw new Error(`${label} 地圈文字色不是淺象牙金：${extra.earthColor}`);
  }
  return report;
}

async function runViewport(browser, viewport, shotName, { print = false, click = false } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await fillChart(page);
  if (click) {
    await page.locator('[data-bazi-tengod-plaque="正官"]').click();
    await page.locator('[data-bazi-reading-panel="true"]').waitFor();
  }
  if (print) await page.emulateMedia({ media: 'print' });
  const card = page.locator('[data-bazi-five-card="true"]');
  await card.scrollIntoViewIfNeeded();
  const report = await measure(page, `${viewport.width}x${viewport.height}${print ? '-print' : ''}${click ? '-click' : ''}`);
  if (shotName) {
    await card.screenshot({ path: path.join(ARTIFACT_DIR, shotName) });
  }
  if (errors.length) throw new Error(`Console 錯誤：${errors.join(' | ')}`);
  await context.close();
  return report;
}

const browser = await chromium.launch({ headless: true });
try {
  const desktop = await runViewport(browser, { width: 1280, height: 800 }, 'bazi-five-elements-preview.png');
  const mobile390 = await runViewport(browser, { width: 390, height: 844 }, 'bazi-five-elements-mobile-390.png');
  const mobile360 = await runViewport(browser, { width: 360, height: 800 }, null);
  const click390 = await runViewport(browser, { width: 390, height: 844 }, 'bazi-five-elements-click-detail-390.png', { click: true });
  const printPreview = await runViewport(browser, { width: 1280, height: 800 }, 'bazi-five-elements-print-preview.png', { print: true });

  async function measureStandalone(viewport, shotName) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('response', (res) => {
      if (res.status() >= 400) errors.push(`${res.status()} ${res.url()}`);
    });
    await page.goto(`${BASE}/ziwei-bazi-shensha`, { waitUntil: 'networkidle' });
    const hasOrbit = await page.locator('[data-bazi-five-card="true"], [data-bazi-orbit-node]').count();
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    if (metrics.scrollWidth > metrics.clientWidth + 1) {
      throw new Error(`/ziwei-bazi-shensha ${viewport.width} 橫向捲軸 ${metrics.scrollWidth}>${metrics.clientWidth}`);
    }
    const unexpected = errors.filter((item) => !/guestbook|503/.test(item));
    if (unexpected.length) throw new Error(`/ziwei-bazi-shensha Console 錯誤：${unexpected.join(' | ')}`);
    if (shotName) await page.screenshot({ path: path.join(ARTIFACT_DIR, shotName), fullPage: false });
    await context.close();
    return { hasOrbit, ...metrics, viewport };
  }

  const zbs390 = await measureStandalone({ width: 390, height: 844 }, 'ziwei-bazi-shensha-five-elements-390.png');
  const zbs1280 = await measureStandalone({ width: 1280, height: 800 }, null);

  async function measureDualChartFiveCircles(viewport) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    await page.goto(`${BASE}/ziwei-bazi-shensha`, { waitUntil: 'networkidle' });
    await page.locator('[data-who="family"]').click();
    await page.waitForURL(/\/dual-chart/);
    await page.locator('input[aria-label="民國年"]').fill('1990');
    await page.locator('input[aria-label="月份"]').fill('05');
    await page.locator('input[aria-label="日期"]').fill('15');
    await page.getByRole('button', { name: /男性/ }).click();
    await page.getByRole('button', { name: /我知道出生時辰/ }).click();
    await page.getByRole('button', { name: /巳時/ }).click();
    await page.getByRole('button', { name: /排出紫微八字神煞/ }).click();
    const star = page.locator('figure svg[aria-label*="五行"]');
    await star.waitFor({ timeout: 45000 });
    if (viewport.width <= 390) {
      const baziTab = page.getByRole('tab', { name: '八字' });
      if (await baziTab.count()) await baziTab.click();
    }
    await star.scrollIntoViewIfNeeded();
    const report = await page.evaluate(() => {
      const svg = document.querySelector('figure svg[aria-label*="五行"]');
      const glyphs = [...(svg?.querySelectorAll('text, path[aria-label]') ?? [])].map((el) => {
        const r = el.getBoundingClientRect();
        return { text: (el.getAttribute('aria-label') || el.textContent || '').trim(), left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
      }).filter((box) => box.width > 0 && box.height > 0);
      const collisions = [];
      for (let i = 0; i < glyphs.length; i += 1) {
        for (let j = i + 1; j < glyphs.length; j += 1) {
          const a = glyphs[i];
          const b = glyphs[j];
          const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
          const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
          if (x > 1 && y > 1) collisions.push(`${a.text}×${b.text}`);
        }
      }
      const circles = ['木', '火', '土', '金', '水'].map((name) => glyphs.find((box) => box.text === name)).filter(Boolean);
      const circleCollisions = [];
      for (let i = 0; i < circles.length; i += 1) {
        for (let j = i + 1; j < circles.length; j += 1) {
          const a = circles[i];
          const b = circles[j];
          const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
          const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
          if (x > 1 && y > 1) circleCollisions.push(`${a.text}×${b.text}`);
        }
      }
      return {
        collisions: circleCollisions,
        stackedLabelHits: collisions,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        glyphCount: glyphs.length,
        circleCount: circles.length,
        hasFiveCard: Boolean(document.querySelector('[data-bazi-five-card="true"]')),
      };
    });
    if (report.scrollWidth > report.clientWidth + 1) {
      throw new Error(`/dual-chart ${viewport.width} 橫向捲軸`);
    }
    if (report.circleCount !== 5) throw new Error(`/dual-chart ${viewport.width} 五行圈數 ${report.circleCount}`);
    if (report.collisions.length) throw new Error(`/dual-chart ${viewport.width} 五行圈重疊：${report.collisions.join('、')}`);
    const unexpected = errors.filter((item) => !/guestbook|503/.test(item));
    if (unexpected.length) throw new Error(`/dual-chart Console 錯誤：${unexpected.join(' | ')}`);
    await context.close();
    return report;
  }

  const dual390 = await measureDualChartFiveCircles({ width: 390, height: 844 });
  const dual1280 = await measureDualChartFiveCircles({ width: 1280, height: 800 });

  const platform = await browser.newPage();
  const center = await platform.goto(`${BASE}/platform-center`);
  const control = await platform.goto(`${BASE}/platform-control-center`);
  if (center?.status() !== 404 || control?.status() !== 404) {
    throw new Error(`platform 頁應維持 404，實際 ${center?.status()} / ${control?.status()}`);
  }
  console.log(JSON.stringify({
    desktop: { collisions: desktop.collisions, scroll: desktop.scrollWidth, client: desktop.clientWidth, boxes: desktop.boxes.length },
    mobile390: { collisions: mobile390.collisions, scroll: mobile390.scrollWidth, client: mobile390.clientWidth },
    mobile360: { collisions: mobile360.collisions, scroll: mobile360.scrollWidth, client: mobile360.clientWidth },
    click390: { collisions: click390.collisions, scroll: click390.scrollWidth, client: click390.clientWidth },
    printPreview: { collisions: printPreview.collisions, scroll: printPreview.scrollWidth, client: printPreview.clientWidth, nodes: printPreview.visibleNodes, plaques: printPreview.visiblePlaques },
    ziweiBaziShensha390: zbs390,
    ziweiBaziShensha1280: zbs1280,
    dualChart390: dual390,
    dualChart1280: dual1280,
  }, null, 2));
} finally {
  await browser.close();
}
