/**
 * 320／360／390 修圖掃描。只讀畫面，不改命盤計算。
 * 輸出 /opt/cursor/artifacts/retouch-scan-report.json
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(path.join(__dirname, 'card-preview/node_modules/playwright'));

const BASE = process.env.RETOUCH_BASE || 'http://127.0.0.1:8899';
const OUT = '/opt/cursor/artifacts/retouch-scan-report.json';
const WIDTHS = [320, 360, 390];
const PUNCT = new Set(['，', '。', '、', '；', '：', '！', '？', '）', '》', '」', '』', ',', '.', ';', ':', '!', '?']);

const BIRTHS = [
  { id: '1974', roc: '63', month: '6', day: '28', gender: /男性|Male|남성/, hour: /酉時|酉时|You \(酉\)|유\(酉\)시|酉/ },
  { id: '1990', roc: '79', month: '1', day: '1', gender: /女性|Female|여성/, hour: /午時|午时|Wu \(午\)|오\(午\)시|午/ },
];
const LANGUAGES = ['zh-Hant', 'zh-Hans', 'en', 'ja', 'ko'];

async function fillBirth(page, insight, birth = BIRTHS[0]) {
  const friend = page.getByRole('button', { name: /親朋好友|亲朋好友|Friend or family|親しい人|가족/ });
  if (await friend.count()) await friend.first().click();
  if (insight) await page.locator('#ziwei-name-input').fill('親朋好友');
  else {
    const name = page.locator('input').first();
    if (await name.count()) await name.fill('親朋好友');
  }
  await page.locator('input[aria-label="民國年"], input[aria-label="民国年"], input[aria-label="Year (ROC or Gregorian)"], input[aria-label="연도(민국 또는 서기)"], input[aria-label="年"]').first().fill(birth.roc);
  await page.locator('input[aria-label="月份"], input[aria-label="Month"], input[aria-label="월"], input[aria-label="月"]').first().fill(birth.month);
  await page.locator('input[aria-label="日期"], input[aria-label="Day"], input[aria-label="일"], input[aria-label="日"]').first().fill(birth.day);
  await page.getByRole('button', { name: birth.gender }).first().click();
    await page.getByRole('button', { name: /我知道出生時辰|我知道出生时辰|I know the birth time|出生時刻を知っている|출생 시간을 알고/ }).first().click();
    const hourBtn = page.getByRole('button', { name: birth.hour }).first();
    await hourBtn.waitFor();
    await hourBtn.click();
}

function scanDom() {
  const PUNCT = new Set(['，', '。', '、', '；', '：', '！', '？', '）', '》', '」', '』', ',', '.', ';', ':', '!', '?']);
  const root = document.scrollingElement || document.documentElement;
  const issues = {
    overflowX: [],
    textOverflow: [],
    leadingPunct: [],
    internalId: [],
    bareUrl: [],
    scoreWeight: [],
    percent: [],
    weightDecimal: [],
    directSpeech: [],
    wordBreak: [],
    cellOverlap: [],
    brokenWord: [],
  };
  const vw = window.innerWidth;
  if (root.scrollWidth > vw) issues.overflowX.push({ scrollWidth: root.scrollWidth, vw });
  for (const el of document.querySelectorAll('main, section, article, details, button, summary, p')) {
    if (!visible(el)) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width > vw + 1 || rect.right > vw + 1) {
      issues.overflowX.push({ tag: el.tagName, width: Math.round(rect.width), right: Math.round(rect.right), vw });
    }
  }

  function visible(el) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    if (el.closest('details:not([open])') && !el.closest('summary')) return false;
    if (el.closest('[aria-hidden="true"]')) return false;
    let node = el;
    while (node && node !== document.body) {
      const cs = getComputedStyle(node);
      if (cs.backfaceVisibility === 'hidden' && cs.transform && cs.transform !== 'none') {
        const matrix = cs.transform;
        if (matrix.includes('-1')) return false;
      }
      node = node.parentElement;
    }
    let ancestor = el;
    while (ancestor && ancestor !== document.documentElement) {
      const ancestorStyle = getComputedStyle(ancestor);
      if (ancestorStyle.display === 'none' || ancestorStyle.visibility === 'hidden' || Number(ancestorStyle.opacity) === 0) return false;
      ancestor = ancestor.parentElement;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 1 && rect.height > 1;
  };

  for (const el of document.querySelectorAll('button, summary, [role="button"]')) {
    if (!visible(el) || el.clientWidth < 8) continue;
    const box = el.getBoundingClientRect();
    const walkerBtn = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let textNode;
    while ((textNode = walkerBtn.nextNode())) {
      const value = textNode.textContent || '';
      for (let i = 0; i < value.length; i += 1) {
        const range = document.createRange();
        range.setStart(textNode, i);
        range.setEnd(textNode, i + 1);
        const rect = range.getBoundingClientRect();
        if (!rect.width && !rect.height) continue;
        if (textNode.parentElement?.closest('.sr-only')) continue;
        if (rect.right > box.right + 1 || rect.left < box.left - 1) {
          issues.textOverflow.push({ text: (el.innerText || '').trim().slice(0, 40), right: Math.round(rect.right), boxRight: Math.round(box.right) });
          break;
        }
      }
    }
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const text = node.textContent || '';
    if (!text.trim()) continue;
    const parent = node.parentElement;
    if (!parent || !visible(parent)) continue;
    if (parent.closest('script, style, noscript, .sr-only')) continue;

    const idHits = text.match(/[A-Z][A-Z0-9_]{7,}/g) || [];
    for (const hit of idHits) issues.internalId.push(hit);

    if (/https?:\/\//.test(text)) {
      const anchor = parent.closest('a');
      const label = (anchor?.innerText || '').trim();
      if (!anchor || /https?:\/\//.test(label)) issues.bareUrl.push(text.trim().slice(0, 80));
    }

    if (/分數|權重|貢獻值|藏干\s*\d+\.\d+|\d+(?:\.\d+)?%/.test(text)) {
      issues.scoreWeight.push(text.trim().slice(0, 80));
    }

    const progress = parent.closest('[data-pdf-progress], [role="progressbar"], [data-progress]');
    if (text.includes('%') && !progress) {
      issues.percent.push(text.trim().slice(0, 80));
    }
    if (/0\.\d/.test(text)) {
      issues.weightDecimal.push(text.trim().slice(0, 80));
    }
  }

  const quotes = [...document.querySelectorAll('blockquote')]
    .map((node) => (node.textContent || '').replace(/\s+/g, ''))
    .filter(Boolean);
  const honesty = '這段沒有古籍原典記載，我不亂編。';
  const bodyText = document.body.innerText || '';
  const speechHits = bodyText.match(/我直接講：?[^\n]*/g) || [];
  for (const hit of speechHits) {
    const rest = hit.replace(/^我直接講：?/, '').replace(/\s+/g, '');
    const allowed = rest === honesty.replace(/\s+/g, '')
      || quotes.some((quote) => rest === quote || quote.includes(rest) || rest.includes(quote));
    if (!allowed) issues.directSpeech.push(hit.trim().slice(0, 80));
  }

  for (const block of document.querySelectorAll('p, li, h1, h2, h3, h4, button, summary, label, td, th')) {
    if (!visible(block)) continue;
    const range = document.createRange();
    const walkerBlock = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let textNode;
    let lastTop = null;
    let lineStart = true;
    while ((textNode = walkerBlock.nextNode())) {
      const text = textNode.textContent || '';
      for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        range.setStart(textNode, i);
        range.setEnd(textNode, i + 1);
        const rect = range.getBoundingClientRect();
        if (!rect.width && !rect.height) continue;
        const top = Math.round(rect.top);
        if (lastTop == null || Math.abs(top - lastTop) > 8) {
          lineStart = true;
          lastTop = top;
        }
        if (lineStart && !/\s/.test(ch)) {
          if (PUNCT.has(ch)) issues.leadingPunct.push({ ch, sample: (block.innerText || '').trim().slice(0, 40) });
          lineStart = false;
        }
      }
    }
  }
  const labelSelector = 'th, h1, h2, h3, h4, button, button p, small, label, [data-word-label]';
  for (const el of document.querySelectorAll(labelSelector)) {
    if (!visible(el)) continue;
    if (el.querySelector('[data-word-label], p, small')) continue;
    const chars = [];
    const walkerLabel = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let textNode;
    while ((textNode = walkerLabel.nextNode())) {
      const parent = textNode.parentElement;
      if (!parent || !visible(parent)) continue;
      const text = textNode.textContent || '';
      for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        if (!/[\u3400-\u9fff]/.test(ch)) continue;
        const range = document.createRange();
        range.setStart(textNode, i);
        range.setEnd(textNode, i + 1);
        const rects = range.getClientRects();
        const rect = rects[0] || range.getBoundingClientRect();
        if (!rect.width && !rect.height) continue;
        chars.push({ ch, top: Math.round(rect.top) });
      }
    }
    if (chars.length < 2 || chars.length > 6) continue;
    const tops = [];
    for (const item of chars) {
      if (!tops.some((top) => Math.abs(top - item.top) <= 4)) tops.push(item.top);
    }
    if (tops.length > 1) issues.wordBreak.push({ text: chars.map((item) => item.ch).join(''), lines: tops.length, tag: el.tagName });
  }

  function charTops(root, phrase) {
    const chars = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let textNode;
    let seen = '';
    while ((textNode = walker.nextNode())) {
      const text = textNode.textContent || '';
      for (let i = 0; i < text.length; i += 1) {
        seen += text[i];
        if (!phrase.includes(text[i]) && !/[\u3400-\u9fff]/.test(text[i])) continue;
        const range = document.createRange();
        range.setStart(textNode, i);
        range.setEnd(textNode, i + 1);
        const rect = range.getClientRects()[0] || range.getBoundingClientRect();
        if (!rect.width && !rect.height) continue;
        chars.push({ ch: text[i], top: Math.round(rect.top) });
      }
    }
    const joined = chars.map((item) => item.ch).join('');
    const start = joined.indexOf(phrase);
    if (start < 0) return null;
    return chars.slice(start, start + phrase.length);
  }

  const honestyPhrases = ['記載', '亂編'];
  const honestyCompact = '這段沒有古籍原典記載，我不亂編。';
  const honestyRoots = [...document.querySelectorAll('[data-honesty-sentence], [data-asura-explain="blocked"], p')];
  const seenHonesty = new Set();
  for (const el of honestyRoots) {
    if (!visible(el) || seenHonesty.has(el)) continue;
    const text = (el.innerText || '').replace(/\s+/g, '');
    if (text !== honestyCompact && !text.includes(honestyCompact)) continue;
    seenHonesty.add(el);
    for (const phrase of honestyPhrases) {
      const chars = charTops(el, phrase);
      if (!chars || chars.length < phrase.length) {
        issues.wordBreak.push({ text: phrase, lines: 0, tag: el.tagName, reason: 'honesty-missing' });
        continue;
      }
      const tops = [];
      for (const item of chars) {
        if (!tops.some((top) => Math.abs(top - item.top) <= 4)) tops.push(item.top);
      }
      if (tops.length > 1) issues.wordBreak.push({ text: phrase, lines: tops.length, tag: el.tagName, reason: 'honesty-split' });
    }
  }
  const honestyBoxes = [...document.querySelectorAll('[data-honesty-sentence], [data-asura-explain="blocked"]')];
  for (const el of honestyBoxes) {
    if (!visible(el)) continue;
    const text = (el.innerText || '').replace(/\s+/g, '');
    if (!text.includes('這段沒有古籍原典記載') && !text.includes('我不亂編')) continue;
    const container = el.closest('[data-asura-explain]') || el.closest('section, article') || el.parentElement || el;
    const style = getComputedStyle(container);
    const box = container.getBoundingClientRect();
    const padRight = parseFloat(style.paddingRight) || 0;
    const borderRight = parseFloat(style.borderRightWidth) || 0;
    const padLeft = parseFloat(style.paddingLeft) || 0;
    const borderLeft = parseFloat(style.borderLeftWidth) || 0;
    const contentRight = box.right - padRight - borderRight;
    const contentLeft = box.left + padLeft + borderLeft;
    if (padRight < 8) {
      issues.textOverflow.push({ text: '誠實句右內距不足', padRight: Math.round(padRight), tag: container.tagName });
    }
    const walkerHonesty = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let honestyNode;
    while ((honestyNode = walkerHonesty.nextNode())) {
      const value = honestyNode.textContent || '';
      for (let i = 0; i < value.length; i += 1) {
        const ch = value[i];
        if (/\s/.test(ch)) continue;
        const range = document.createRange();
        range.setStart(honestyNode, i);
        range.setEnd(honestyNode, i + 1);
        const rect = range.getClientRects()[0] || range.getBoundingClientRect();
        if (!rect.width && !rect.height) continue;
        if (rect.right > contentRight + 0.5 || rect.left < contentLeft - 0.5) {
          issues.textOverflow.push({
            text: `誠實句「${ch}」超出內容框`,
            right: Math.round(rect.right),
            contentRight: Math.round(contentRight),
            tag: container.tagName,
          });
        }
      }
    }
  }
  const table = document.querySelector('[data-bazi-pillar-table="true"], table[aria-label="八字四柱表"]');
  if (table && visible(table)) {
    for (const cell of table.querySelectorAll('th, td')) {
      if (!visible(cell)) continue;
      const style = getComputedStyle(cell);
      const box = cell.getBoundingClientRect();
      const contentRight = box.right - (parseFloat(style.paddingRight) || 0) - (parseFloat(style.borderRightWidth) || 0);
      const contentLeft = box.left + (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.borderLeftWidth) || 0);
      const contentTop = box.top + (parseFloat(style.paddingTop) || 0) + (parseFloat(style.borderTopWidth) || 0);
      const contentBottom = box.bottom - (parseFloat(style.paddingBottom) || 0) - (parseFloat(style.borderBottomWidth) || 0);
      const walkerCell = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      let cellNode;
      while ((cellNode = walkerCell.nextNode())) {
        const value = cellNode.textContent || '';
        for (let i = 0; i < value.length; i += 1) {
          if (/\s/.test(value[i])) continue;
          const range = document.createRange();
          range.setStart(cellNode, i);
          range.setEnd(cellNode, i + 1);
          const rect = range.getClientRects()[0] || range.getBoundingClientRect();
          if (!rect.width && !rect.height) continue;
          if (rect.right > contentRight + 0.5 || rect.left < contentLeft - 0.5 || rect.bottom > contentBottom + 1 || rect.top < contentTop - 1) {
            issues.cellOverlap.push({
              text: value.trim().slice(0, 24),
              ch: value[i],
              right: Math.round(rect.right),
              contentRight: Math.round(contentRight),
            });
          }
        }
      }
    }
  }

  const lang = document.documentElement.lang || '';
  if (lang === 'en' || lang === 'en-US' || document.documentElement.getAttribute('data-reading-lang') === 'en') {
    const wordRoot = document.body;
    const walkerWord = document.createTreeWalker(wordRoot, NodeFilter.SHOW_TEXT);
    let wordNode;
    while ((wordNode = walkerWord.nextNode())) {
      const parent = wordNode.parentElement;
      if (!parent || !visible(parent)) continue;
      const value = wordNode.textContent || '';
      const re = /[A-Za-z]+/g;
      let match;
      while ((match = re.exec(value))) {
        const tops = [];
        for (let i = match.index; i < match.index + match[0].length; i += 1) {
          const range = document.createRange();
          range.setStart(wordNode, i);
          range.setEnd(wordNode, i + 1);
          const rect = range.getClientRects()[0] || range.getBoundingClientRect();
          if (!rect.width && !rect.height) continue;
          const top = Math.round(rect.top);
          if (!tops.some((item) => Math.abs(item - top) <= 10)) tops.push(top);
        }
        if (tops.length > 1) issues.brokenWord.push({ word: match[0], lines: tops.length });
      }
    }
  }

  for (const phraseEl of document.querySelectorAll('[data-honesty-phrase]')) {
    if (!visible(phraseEl)) continue;
    const phrase = phraseEl.getAttribute('data-honesty-phrase') || '';
    const chars = charTops(phraseEl, phrase);
    if (!chars) continue;
    const tops = [];
    for (const item of chars) {
      if (!tops.some((top) => Math.abs(top - item.top) <= 4)) tops.push(item.top);
    }
    if (tops.length > 1) issues.wordBreak.push({ text: phrase, lines: tops.length, tag: phraseEl.tagName, reason: 'honesty-phrase' });
  }
  return issues;
}

function countIssues(issues) {
  return Object.fromEntries(Object.entries(issues).map(([key, list]) => [key, list.length]));
}

(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const report = { base: BASE, widths: {}, totals: {} };
  for (const width of WIDTHS) {
    const bucket = {};
    for (const lang of LANGUAGES) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1 });
      await context.addInitScript((value) => {
        localStorage.setItem('interface-reading-language-v1', value);
      }, lang);
      const page = await context.newPage();
      page.setDefaultTimeout(120000);
      for (const birth of BIRTHS) {
        await page.goto(`${BASE}/bazi`, { waitUntil: 'domcontentloaded' });
        await fillBirth(page, false, birth);
        await page.getByRole('button', { name: /立即開始|立即开始|開始分析|查看今日結果|重新分析|Start now|Get started|지금 시작하기|始める/ }).click();
        await page.locator('[data-bazi-five-card="true"]').waitFor();
        bucket[`${lang}-bazi-${birth.id}-basic`] = await page.evaluate(scanDom);
        if (lang === 'zh-Hant') await page.screenshot({ path: `/opt/cursor/artifacts/bazi-${birth.id}-basic-${width}.png`, fullPage: true });
        if (lang === 'zh-Hant') {
          for (const element of ['木', '火', '土', '金', '水']) {
            await page.locator(`[data-bazi-orbit-node="${element}"]`).click();
            await page.locator('[data-bazi-reading-panel="true"]').waitFor();
            bucket[`bazi-${birth.id}-${element}`] = await page.evaluate(scanDom);
          }
        }
        const fullBtn = page.getByRole('button', { name: /完整傳統八字命盤|完整命盤|完整命盘|Full chart|전체 명반|命盤の全体/ });
        if (await fullBtn.count()) {
          await fullBtn.first().click();
          await page.waitForTimeout(400);
        }
        bucket[`${lang}-bazi-${birth.id}-full`] = await page.evaluate(scanDom);
        if (lang === 'zh-Hant') await page.screenshot({ path: `/opt/cursor/artifacts/bazi-${birth.id}-full-${width}.png`, fullPage: true });
        if ((lang === 'en' || lang === 'ko') && birth.id === '1990' && (width === 320 || width === 390)) {
          const table = page.locator('[data-bazi-pillar-table="true"]');
          if (await table.count()) {
            await table.scrollIntoViewIfNeeded();
            await table.screenshot({ path: `/opt/cursor/artifacts/pillars-${lang}-${width}.png` });
          }
        }
      }
      if (lang !== 'zh-Hant') {
        await context.close();
        continue;
      }
      await page.goto(`${BASE}/dual-chart`, { waitUntil: 'domcontentloaded' });
      await fillBirth(page, false);
      await page.getByRole('button', { name: /排出紫微八字神煞/ }).click();
      await page.getByRole('button', { name: '列印八字', exact: true }).waitFor();
      const baziTab = page.getByRole('tab', { name: '八字' });
      if (await baziTab.count()) await baziTab.click();
      const guide = page.locator('[data-bazi-source-guide] summary');
      if (await guide.count()) await guide.first().click();
      bucket.dualBazi = await page.evaluate(scanDom);
      const compareTab = page.getByRole('tab', { name: '對比' });
      if (await compareTab.count()) await compareTab.click();
      await page.waitForTimeout(300);
      bucket.dualCompare = await page.evaluate(scanDom);

      await page.goto(`${BASE}/insight`, { waitUntil: 'domcontentloaded' });
      await fillBirth(page, true);
      await page.getByRole('button', { name: /開始紫微斗數分析/ }).click();
      await page.locator('[data-palace]').first().waitFor({ timeout: 120000 });
      await page.waitForTimeout(800);
      bucket.insight = await page.evaluate(scanDom);
      const palaces = page.locator('[data-palace]');
      const palaceCount = await palaces.count();
      for (let i = 0; i < palaceCount; i += 1) {
        await palaces.nth(i).locator('summary').click();
        await page.waitForTimeout(150);
      }
      await page.waitForTimeout(400);
      bucket.insightPalaces = await page.evaluate(scanDom);
      await context.close();
    }
    report.widths[width] = Object.fromEntries(Object.entries(bucket).map(([key, issues]) => [key, { counts: countIssues(issues), issues }]));
  }

  const totals = { overflowX: 0, textOverflow: 0, leadingPunct: 0, internalId: 0, bareUrl: 0, scoreWeight: 0, percent: 0, weightDecimal: 0, directSpeech: 0, wordBreak: 0, cellOverlap: 0, brokenWord: 0 };
  for (const width of Object.values(report.widths)) {
    for (const page of Object.values(width)) {
      for (const key of Object.keys(totals)) totals[key] += page.counts[key];
    }
  }
  report.totals = totals;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(totals));
  await browser.close();
  if (Object.values(totals).some((n) => n !== 0)) process.exit(2);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
