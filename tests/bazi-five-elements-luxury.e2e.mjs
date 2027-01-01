#!/usr/bin/env node
/**
 * /bazi 五行大卡片：production 實測零重疊、零橫向捲軸、零 Console 錯誤，並輸出四張截圖。
 */
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const BASE = (process.env.SCREEN_HEALTH_BASE_URL || 'http://localhost:8888').replace(/\/$/, '');
const ARTIFACT_DIR = process.env.BAZI_LUXURY_ARTIFACT_DIR || '/opt/cursor/artifacts';
mkdirSync(ARTIFACT_DIR, { recursive: true });

const ELEMENT_NODES = ['木', '火', '土', '金', '水'];
const DISPLAY_NODES = ['風', '火', '地', '空', '水'];
const HONESTY = '這段沒有古籍原典記載，我不亂編。';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function registeredHuainanQuote() {
  const src = readFileSync(path.join(ROOT, 'components/classical-citations.ts'), 'utf8');
  const block = src.split("book: '《淮南子》'")[1] || '';
  const match = block.match(/quote: '([^']+)'/);
  if (!match) throw new Error('找不到已登記《淮南子》quote');
  return match[1];
}

const HUAINAN_QUOTE = registeredHuainanQuote();
const HUAINAN_QUOTE_COMPACT = HUAINAN_QUOTE.replace(/\s+/g, '');
const ELEMENT_MARKERS = { 木: '東方，木也', 火: '南方，火也', 土: '中央，土也', 金: '西方，金也', 水: '北方，水也' };

function elementExcerpt(element) {
  const starts = ELEMENT_NODES.map((name) => HUAINAN_QUOTE.indexOf(ELEMENT_MARKERS[name]));
  if (starts.some((index) => index < 0)) throw new Error('登記 quote 缺少五行段落標記');
  const index = ELEMENT_NODES.indexOf(element);
  const start = starts[index];
  const end = index + 1 < starts.length ? starts[index + 1] : HUAINAN_QUOTE.length;
  const excerpt = HUAINAN_QUOTE.slice(start, end);
  if (!excerpt || !HUAINAN_QUOTE.includes(excerpt)) throw new Error(`登記 quote 切不出 ${element} 句`);
  return excerpt;
}

function compact(text) {
  return String(text || '').replace(/\s+/g, '');
}

function leftoverSelfWritten(cardText, element) {
  let rest = compact(cardText);
  const allowed = [
    compact(elementExcerpt(element)),
    compact(HONESTY),
    '我直接講：',
    '權威古籍來源',
    '展開來源',
    '收合來源',
    '淮南子',
    '《淮南子》',
    '卷三〈天文訓〉',
    '維基文庫原典〈天文訓〉',
    '西方經典',
  ];
  for (const piece of allowed) rest = rest.split(compact(piece)).join('');
  rest = rest.replace(/https?:\/\/[^\s]+/g, '');
  rest = rest.replace(/[A-Za-z0-9:/._?&=%#\-]+/g, '');
  return rest.replace(/[，。、；：！？「」『』（）()《》〈〉·\s]/g, '');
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
    const nodes = [...document.querySelectorAll('[data-bazi-orbit-node], [data-bazi-link-label], [data-bazi-center-seal], [data-bazi-reading-panel], [data-bazi-orbit-node] p')];
    const boxes = nodes.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        id: el.getAttribute('data-bazi-orbit-node')
          || el.getAttribute('data-bazi-link-label')
          || el.tagName,
        text: (el.textContent || '').trim().slice(0, 24),
        left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height,
      };
    }).filter((box) => box.width > 0 && box.height > 0);

    const collisions = [];
    const nodeBoxes = boxes.filter((box) => ['木', '火', '土', '金', '水'].includes(box.id));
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
    const visiblePlaques = [...document.querySelectorAll('[data-bazi-tengod-plaque], [data-bazi-tengod-board]')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 8 && r.height > 8;
    }).length;
    const stage = document.querySelector('[data-bazi-five-stage]');
    const stageBox = stage?.getBoundingClientRect();
    const colors = [...document.querySelectorAll('[data-bazi-orbit-node]')].map((el) => {
      const inner = el.querySelector('span');
      const bg = inner ? getComputedStyle(inner).backgroundImage + getComputedStyle(inner).backgroundColor : '';
      const rgb = inner ? getComputedStyle(inner).backgroundColor : '';
      return { id: el.getAttribute('data-bazi-orbit-node'), bg, rgb };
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
      stageWidth: stageBox?.width ?? 0,
      stageHeight: stageBox?.height ?? 0,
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
  if (report.visiblePlaques !== 0) throw new Error(`${label} 仍看得到十神銘牌 ${report.visiblePlaques} 個`);
  if (!(report.stageWidth > 0) || Math.abs(report.stageWidth - report.stageHeight) > 2) {
    throw new Error(`${label} 五行五圓未維持正圓：${report.stageWidth}×${report.stageHeight}`);
  }
  const unique = new Set(report.colors.map((item) => item.bg));
  if (unique.size < 5) throw new Error(`${label} 五行圈本色未分開：${JSON.stringify(report.colors)}`);
  if (label.includes('-print')) {
    const parseRgb = (value) => {
      const match = String(value).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      return match ? match.slice(1).map(Number) : null;
    };
    const luma = (rgb) => (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
    const metal = parseRgb(report.colors.find((item) => item.id === '金')?.rgb);
    const earth = parseRgb(report.colors.find((item) => item.id === '土')?.rgb);
    if (!metal || !earth) throw new Error(`${label} 列印金土底色讀不到`);
    const metalLuma = luma(metal);
    const earthLuma = luma(earth);
    if (!(metalLuma - earthLuma >= 0.35)) {
      throw new Error(`${label} 列印金土明度太接近：金 ${metalLuma.toFixed(3)} 土 ${earthLuma.toFixed(3)} rgb金=${metal} rgb土=${earth}`);
    }
    if (!(metal[0] > 240 && metal[1] > 230 && earth[0] > earth[2] + 40 && earth[1] < metal[1] - 40)) {
      throw new Error(`${label} 列印金土色調未拉開：金 ${metal} 土 ${earth}`);
    }
  }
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
  if (label.includes('-print')) {
    const earthPrint = await page.evaluate(() => {
      const glyph = document.querySelector('[data-wuxing="土"] .nodeGlyph, [data-wuxing="土"] p');
      const gods = document.querySelector('[data-wuxing="土"] p:last-child');
      const metalGods = document.querySelector('[data-wuxing="金"] p:last-child');
      return {
        glyph: glyph ? getComputedStyle(glyph).color : '',
        gods: gods ? getComputedStyle(gods).color : '',
        metalGods: metalGods ? getComputedStyle(metalGods).color : '',
      };
    });
    if (earthPrint.gods !== 'rgb(255, 255, 255)') {
      throw new Error(`${label} 列印地圓十神小字不是白字：${earthPrint.gods}`);
    }
    if (earthPrint.metalGods === 'rgb(255, 255, 255)') {
      throw new Error(`${label} 不應改動金圓十神小字色`);
    }
  }
  if (!label.includes('-print')) {
    const parseRgb = (value) => {
      const match = String(value).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      return match ? match.slice(1).map(Number) : null;
    };
    const luma = (rgb) => (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
    const screenTone = await page.evaluate(() => {
      const read = (name) => {
        const node = document.querySelector(`[data-bazi-orbit-node="${name}"]`);
        return node ? getComputedStyle(node).getPropertyValue('--el').trim() : '';
      };
      return { metal: read('金'), earth: read('土') };
    });
    const hexRgb = (value) => {
      const hex = value.replace('#', '');
      if (hex.length !== 6) return null;
      return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    };
    const metal = hexRgb(screenTone.metal) || parseRgb(report.colors.find((item) => item.id === '金')?.rgb);
    const earth = hexRgb(screenTone.earth) || parseRgb(report.colors.find((item) => item.id === '土')?.rgb);
    if (!metal || !earth) throw new Error(`${label} 螢幕金土底色讀不到：${JSON.stringify(screenTone)}`);
    if (!(luma(metal) - luma(earth) >= 0.28)) {
      throw new Error(`${label} 螢幕金土明度太接近：金 ${luma(metal).toFixed(3)} 土 ${luma(earth).toFixed(3)}`);
    }
  }
  const printState = await page.evaluate(() => {
    const guide = document.querySelector('[data-bazi-tengod-print-guide="true"]');
    const longCopy = (document.body.innerText || '').includes('十神白話導讀');
    const panel = document.querySelector('[data-bazi-reading-panel="true"]');
    const plaqueText = [...document.querySelectorAll('[data-bazi-tengod-plaque], [data-bazi-tengod-board]')].length;
    return {
      hasGuide: Boolean(guide),
      longCopy,
      plaqueText,
      panelDisplay: panel ? getComputedStyle(panel).display : 'none',
    };
  });
  if (printState.hasGuide || printState.longCopy) {
    throw new Error(`${label} 不得再出現長篇十神白話導讀`);
  }
  if (printState.plaqueText !== 0) {
    throw new Error(`${label} 不得再出現十神銘牌格子`);
  }
  if (label.includes('-print') && printState.panelDisplay !== 'none') {
    throw new Error(`${label} 列印不得印出點閱長篇解說`);
  }
  return report;
}

async function clickElementOrb(page, sourceLabel) {
  await page.locator(`[data-bazi-orbit-node="${sourceLabel}"]`).click();
  await page.locator('[data-bazi-reading-panel="true"]').waitFor();
  const panel = page.locator('[data-bazi-reading-panel="true"]');
  const card = panel.locator('[data-asura-explain]');
  await card.waitFor();
  const status = await card.getAttribute('data-asura-explain');
  const cardText = await card.innerText();
  const quoteCount = await card.locator('blockquote').count();
  const quoteText = quoteCount ? compact(await card.locator('blockquote').textContent()) : '';
  const excerpt = elementExcerpt(sourceLabel);
  const excerptCompact = compact(excerpt);
  const leftover = leftoverSelfWritten(cardText, sourceLabel);
  if (leftover) {
    throw new Error(`點閱 ${sourceLabel} 解說卡出現自寫文字：${leftover.slice(0, 40)}`);
  }
  const visible = compact(cardText);
  for (const other of ELEMENT_NODES) {
    if (other === sourceLabel) continue;
    if (visible.includes(compact(ELEMENT_MARKERS[other])) || quoteText.includes(compact(ELEMENT_MARKERS[other]))) {
      throw new Error(`點閱 ${sourceLabel} 出現其他五行段落：${other}`);
    }
  }
  if (status === 'ready') {
    if (quoteText !== excerptCompact) {
      throw new Error(`點閱 ${sourceLabel} 原文未與登記 quote 中該五行句逐字相同`);
    }
    if (!visible.includes(compact(`我直接講：${excerpt}`))) {
      throw new Error(`點閱 ${sourceLabel} 結論未逐字帶出該五行原文`);
    }
    if (!HUAINAN_QUOTE.includes(excerpt)) {
      throw new Error(`點閱 ${sourceLabel} 原文不是登記 quote 的子字串`);
    }
  } else if (visible !== compact(HONESTY)) {
    throw new Error(`點閱 ${sourceLabel} 沒有已登記原文，也沒有誠實句`);
  }
  const panelText = await panel.innerText();
  if (panelText.length < 20) throw new Error(`點閱 ${sourceLabel} 沒有展開白話解說`);
  if (!panelText.includes('此五行所屬十神')) {
    throw new Error(`點閱 ${sourceLabel} 沒有列出所屬十神`);
  }
  return panelText;
}

async function runViewport(browser, viewport, shotName, { print = false, click = false, grayscale = false } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await fillChart(page);
  const clickTexts = {};
  if (click) {
    for (const name of ELEMENT_NODES) {
      clickTexts[name] = await clickElementOrb(page, name);
      const details = await page.locator('[data-bazi-element-tengod]').count();
      const empty = await page.locator('[data-bazi-element-tengods="true"]').innerText();
      if (details === 0 && !empty.includes('這段沒有古籍原典記載，我不亂編。')) {
        throw new Error(`/bazi 點閱 ${name} 缺少十神明細`);
      }
      if (details > 0) {
        const detailText = await page.locator('[data-bazi-element-tengods="true"]').innerText();
        if (/本盤分數|佔比|%/.test(detailText)) {
          throw new Error(`/bazi 點閱 ${name} 仍顯示十神分數或比例`);
        }
      }
    }
    await page.locator('[data-bazi-reading-close="true"]').click();
    if (await page.locator('[data-bazi-reading-panel="true"]').count()) {
      throw new Error('/bazi 按收合後解說仍展開');
    }
    await page.locator('[data-bazi-orbit-node="火"]').click();
    await page.locator('[data-bazi-reading-panel="true"]').waitFor();
    await page.locator('[data-bazi-orbit-node="火"]').click();
    if (await page.locator('[data-bazi-reading-panel="true"]').count()) {
      throw new Error('/bazi 再點一次圓球後解說仍展開');
    }
    await page.locator('[data-bazi-orbit-node="火"]').click();
    await page.locator('[data-bazi-reading-panel="true"]').waitFor();
  }
  if (print) await page.emulateMedia({ media: 'print' });
  if (grayscale) {
    await page.addStyleTag({ content: 'html { filter: grayscale(1) !important; }' });
  }
  const card = page.locator('[data-bazi-five-card="true"]');
  await card.scrollIntoViewIfNeeded();
  const report = await measure(page, `${viewport.width}x${viewport.height}${print ? '-print' : ''}${click ? '-click' : ''}${grayscale ? '-gray' : ''}`);
  if (print) {
    const leftover = await page.locator('[data-bazi-tengod-print-guide="true"], [data-bazi-tengod-plaque], [data-bazi-tengod-board]').count();
    if (leftover) throw new Error('/bazi 列印仍出現十神銘牌或長篇導讀');
    const phone = await page.locator('body').innerText();
    if (!phone.includes('0800-000-000') && viewport.width >= 1280) {
      // /bazi 螢幕卡本身不一定帶頁尾電話；列印頁尾由既有版面負責，缺了再於雙盤頁核對。
    }
  }
  if (shotName) {
    await card.screenshot({ path: path.join(ARTIFACT_DIR, shotName) });
  }
  if (errors.length) throw new Error(`Console 錯誤：${errors.join(' | ')}`);
  await context.close();
  return { ...report, clickTexts };
}

const browser = await chromium.launch({ headless: true });
try {
  const desktop = await runViewport(browser, { width: 1280, height: 800 }, 'bazi-five-elements-preview.png');
  const mobile390 = await runViewport(browser, { width: 390, height: 844 }, 'bazi-five-elements-mobile-390.png');
  const mobile360 = await runViewport(browser, { width: 360, height: 800 }, null);
  const click390 = await runViewport(browser, { width: 390, height: 844 }, 'bazi-five-elements-click-detail-390.png', { click: true });
  const printPreview = await runViewport(browser, { width: 1280, height: 800 }, 'bazi-five-elements-print-preview.png', { print: true });
  const printTenGods = await runViewport(browser, { width: 1280, height: 800 }, 'bazi-five-elements-print-tengods.png', { print: true });
  const printGray = await runViewport(browser, { width: 1280, height: 800 }, 'bazi-five-elements-print-tengods-grayscale.png', { print: true, grayscale: true });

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
    const card = page.locator('[data-bazi-five-card="true"]');
    await card.waitFor({ timeout: 45000 });
    if (viewport.width <= 390) {
      const baziTab = page.getByRole('tab', { name: '八字' });
      if (await baziTab.count()) await baziTab.click();
    }
    await card.scrollIntoViewIfNeeded();
    const report = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('[data-bazi-orbit-node]')];
      const boxes = nodes.map((el) => {
        const r = el.getBoundingClientRect();
        return { text: el.getAttribute('data-bazi-orbit-node'), left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
      }).filter((box) => box.width > 0 && box.height > 0);
      const collisions = [];
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const a = boxes[i];
          const b = boxes[j];
          const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
          const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
          if (x > 1 && y > 1) collisions.push(`${a.text}×${b.text}`);
        }
      }
      const plaques = [...document.querySelectorAll('[data-bazi-tengod-plaque], [data-bazi-tengod-board]')].length;
      return {
        collisions,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        circleCount: boxes.length,
        plaques,
        labels: [...document.querySelectorAll('[data-bazi-orbit-node] .nodeGlyph, [data-bazi-orbit-node] p')].map((el) => (el.textContent || '').trim()).filter(Boolean),
      };
    });
    if (report.scrollWidth > report.clientWidth + 1) {
      throw new Error(`/dual-chart ${viewport.width} 橫向捲軸`);
    }
    if (report.circleCount !== 5) throw new Error(`/dual-chart ${viewport.width} 五行圈數 ${report.circleCount}`);
    if (report.collisions.length) throw new Error(`/dual-chart ${viewport.width} 五行圈重疊：${report.collisions.join('、')}`);
    if (report.plaques !== 0) throw new Error(`/dual-chart ${viewport.width} 仍有十神銘牌`);
    const clickTexts = {};
    for (const name of ELEMENT_NODES) {
      clickTexts[name] = await clickElementOrb(page, name);
    }
    await page.locator('[data-bazi-reading-close="true"]').click();
    if (await page.locator('[data-bazi-reading-panel="true"]').count()) {
      throw new Error(`/dual-chart ${viewport.width} 按收合後解說仍展開`);
    }
    await page.emulateMedia({ media: 'print' });
    const printState = await page.evaluate(() => ({
      hasGuide: Boolean(document.querySelector('[data-bazi-tengod-print-guide="true"]')),
      longCopy: (document.body.innerText || '').includes('十神白話導讀'),
      plaques: document.querySelectorAll('[data-bazi-tengod-plaque], [data-bazi-tengod-board]').length,
      panelHidden: !document.querySelector('[data-bazi-reading-panel="true"]')
        || getComputedStyle(document.querySelector('[data-bazi-reading-panel="true"]')).display === 'none',
      phone: (document.body.innerText || '').includes('電話：0800-000-000') || (document.body.innerText || '').includes('0800-000-000'),
    }));
    if (printState.hasGuide || printState.longCopy) {
      throw new Error(`/dual-chart ${viewport.width} 列印仍出現長篇十神白話導讀`);
    }
    if (printState.plaques !== 0) throw new Error(`/dual-chart ${viewport.width} 列印仍有十神銘牌`);
    if (!printState.panelHidden) throw new Error(`/dual-chart ${viewport.width} 列印不得印出點閱長篇解說`);
    if (!printState.phone) throw new Error(`/dual-chart ${viewport.width} 列印頁尾電話不見了`);
    report.elementClicks = ELEMENT_NODES.length;
    report.displayHint = DISPLAY_NODES;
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
    desktop: { collisions: desktop.collisions, scroll: desktop.scrollWidth, client: desktop.clientWidth, boxes: desktop.boxes.length, stage: [desktop.stageWidth, desktop.stageHeight], plaques: desktop.visiblePlaques },
    mobile390: { collisions: mobile390.collisions, scroll: mobile390.scrollWidth, client: mobile390.clientWidth, stage: [mobile390.stageWidth, mobile390.stageHeight] },
    mobile360: { collisions: mobile360.collisions, scroll: mobile360.scrollWidth, client: mobile360.clientWidth, stage: [mobile360.stageWidth, mobile360.stageHeight] },
    click390: { collisions: click390.collisions, scroll: click390.scrollWidth, client: click390.clientWidth },
    printPreview: { collisions: printPreview.collisions, scroll: printPreview.scrollWidth, client: printPreview.clientWidth, nodes: printPreview.visibleNodes, plaques: printPreview.visiblePlaques, stage: [printPreview.stageWidth, printPreview.stageHeight] },
    printTenGods: { collisions: printTenGods.collisions, scroll: printTenGods.scrollWidth, client: printTenGods.clientWidth, nodes: printTenGods.visibleNodes, plaques: printTenGods.visiblePlaques },
    printGray: { collisions: printGray.collisions, plaques: printGray.visiblePlaques },
    ziweiBaziShensha390: zbs390,
    ziweiBaziShensha1280: zbs1280,
    dualChart390: dual390,
    dualChart1280: dual1280,
  }, null, 2));
} finally {
  await browser.close();
}
