#!/usr/bin/env node
/**
 * 掃描鬼魅阿修羅解說卡與日後引用它的頁面之客戶可見字串。
 * 只讀新元件與引用頁，不改任何既有檔。
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const COMPONENT = path.join(ROOT, 'components/asura-explain/AsuraExplainCard.tsx');
const CSS = path.join(ROOT, 'components/asura-explain/AsuraExplainCard.module.css');
const BANNED = ['可能', '也許', '或許', '大概', '僅供參考', '看個人', '見仁見智', '模稜兩可', '模擬兩可', '因人而異', '說不定', '差不多'];
const ALLOW = ['不可能', '可能性'];
const REQUIRED = ['權威古籍來源', '我直接講：', '西方經典', '這段沒有古籍原典記載，我不亂編。', '暫時無法取得'];

function stripAllow(text) {
  let next = text;
  for (const phrase of ALLOW) next = next.split(phrase).join('');
  return next;
}

function walk(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) walk(full, acc);
    else if (/\.(tsx|ts|jsx|js)$/.test(name)) acc.push(full);
  }
  return acc;
}

function pagesUsingCard() {
  const appDir = path.join(ROOT, 'app');
  return walk(appDir).filter((file) => {
    const text = fs.readFileSync(file, 'utf8');
    return text.includes('AsuraExplainCard') || text.includes('asura-explain');
  });
}

function scanFile(file) {
  const text = fs.readFileSync(file, 'utf8');
  const scanned = stripAllow(text);
  const hits = BANNED.filter((word) => scanned.includes(word));
  return { file: path.relative(ROOT, file), hits };
}

function main() {
  const failures = [];
  if (!fs.existsSync(COMPONENT)) failures.push('缺少 components/asura-explain/AsuraExplainCard.tsx');
  if (!fs.existsSync(CSS)) failures.push('缺少 components/asura-explain/AsuraExplainCard.module.css');

  const componentText = fs.existsSync(COMPONENT) ? fs.readFileSync(COMPONENT, 'utf8') : '';
  const typesText = fs.readFileSync(path.join(ROOT, 'lib/asura-explain/types.ts'), 'utf8');
  for (const token of REQUIRED) {
    if (!componentText.includes(token) && !typesText.includes(token)) {
      failures.push(`缺少必要客戶可見字串：${token}`);
    }
  }

  const targets = [COMPONENT, ...pagesUsingCard()].filter((file) => fs.existsSync(file));
  for (const file of targets) {
    const result = scanFile(file);
    if (result.hits.length) {
      failures.push(`${result.file} 含禁用詞：${result.hits.join('、')}`);
    }
  }

  const css = fs.existsSync(CSS) ? fs.readFileSync(CSS, 'utf8') : '';
  for (const color of ['#f2d27a', '#5fd38d', '#62b6f5', '#ff7b6b', '#f5cf4a']) {
    if (!css.includes(color)) failures.push(`CSS 缺少五行螢幕色 ${color}`);
  }
  if (!css.includes('prefers-reduced-motion')) failures.push('CSS 未處理 prefers-reduced-motion');
  if (!css.includes('@media print')) failures.push('CSS 未處理列印');
  if (!css.includes('min-height: 44px')) failures.push('CSS 點擊區未達 44px');

  if (failures.length) {
    console.error(failures.join('\n'));
    process.exit(1);
  }
  console.log(`scan-asura-explain-cards: ok (${targets.length} files)`);
}

main();
