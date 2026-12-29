#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const gutenberg = fs.readFileSync(path.join(ROOT, 'data/tarot/gutenberg-43548.txt'), 'utf8');
const meanings = JSON.parse(fs.readFileSync(path.join(ROOT, 'features/tarot/data/waite-meanings.json'), 'utf8'));
const cardsSource = fs.readFileSync(path.join(ROOT, 'features/tarot/data/cards.ts'), 'utf8');
const interpretationSource = fs.readFileSync(path.join(ROOT, 'features/tarot/services/interpretation.ts'), 'utf8');

function normalize(text) {
  return String(text)
    .replace(/\r/g, '')
    .replace(/\[Illustration[^\]]*\]/g, ' ')
    .replace(/_/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const gutenbergNorm = normalize(gutenberg);
const cardIds = Object.keys(meanings.cards);

assert.equal(cardIds.length, 78, '必須有 78 張牌');
assert.equal(meanings.citationLabel, '出處：偉特《塔羅牌圖解之鑰》1910');

const leftoverSelfWritten = [
  '它提醒你',
  '權杖關注行動',
  '聖杯關注情緒',
  '寶劍關注思考',
  '錢幣關注資源',
  '新的開端正在成形',
  '愚者象徵新旅程',
  'createMinorCards 用',
];

for (const phrase of leftoverSelfWritten) {
  assert.equal(cardsSource.includes(phrase), false, `cards.ts 仍有自寫牌義：${phrase}`);
}

assert.equal(cardsSource.includes('rank.upright}${theme.upright}'), false, '不得再用數字句＋花色句拼接牌義');
assert.equal(interpretationSource.includes('的牌面精神：'), false, '自動解讀不得再自編牌面精神句');
assert.equal(interpretationSource.includes('直答'), false, '自動解讀不得再輸出直答句');
assert.equal(interpretationSource.includes('successProbability'), false, '自動解讀不得再輸出達成機率');
assert.equal(interpretationSource.includes('五元素權重'), false, '自動解讀不得再輸出五元素分數');

const resultUi = fs.readFileSync(path.join(ROOT, 'features/tarot/components/TarotOriginalFortuneTeller.tsx'), 'utf8');
for (const banned of ['successProbability', '最終達成機率', '直答', 'probabilityLabel', '五元素']) {
  assert.equal(resultUi.includes(banned), false, `結果頁仍顯示「${banned}」`);
}

for (const id of cardIds) {
  const card = meanings.cards[id];
  assert.ok(card.source, `${id} 缺少出處欄位`);
  assert.equal(card.source.book, 'The Illustrated Key to the Tarot');
  assert.equal(card.source.year, 1910);
  assert.ok(card.source.chapter, `${id} 缺少章節`);
  assert.ok(card.source.cardName, `${id} 缺少牌名`);
  assert.equal(card.source.citationLabel, '出處：偉特《塔羅牌圖解之鑰》1910');
  assert.equal(card.source.gutenbergId, 43548);

  assert.ok(card.upright.en, `${id} 正位英文原文不可空白`);
  assert.ok(gutenbergNorm.includes(normalize(card.upright.en)), `${id} 正位英文原文無法在 Gutenberg 純文字中找到`);
  assert.ok(card.upright.zh, `${id} 正位中文翻譯不可空白`);

  if (card.reversed.missing) {
    assert.equal(card.reversed.en, '');
    assert.equal(card.reversed.zh, '');
  } else {
    assert.ok(card.reversed.en, `${id} 逆位英文原文不可空白`);
    assert.ok(gutenbergNorm.includes(normalize(card.reversed.en)), `${id} 逆位英文原文無法在 Gutenberg 純文字中找到`);
    assert.ok(card.reversed.zh, `${id} 逆位中文翻譯不可空白`);
  }
}

const imageSources = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/tarot/rws-1909-image-sources.json'), 'utf8'));
assert.equal(imageSources.cardCount, 78, '牌面來源清單必須有 78 張');
assert.equal(imageSources.cards.length, 78, '牌面來源清單必須有 78 張');
assert.equal(imageSources.license, 'Public domain');

const bannedSiteRefs = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', '.next', '.next-production', 'assets-backup', 'reports'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(ts|tsx|js|cjs|mjs|css|json|txt|md)$/.test(entry.name)) {
      const text = fs.readFileSync(full, 'utf8');
      if (path.relative(ROOT, full) === 'tests/tarot-waite-sources.test.cjs') continue;
      if (text.includes('freecodecamp-js-fortune-teller')) bannedSiteRefs.push(path.relative(ROOT, full));
    }
  }
}
walk(ROOT);
assert.deepEqual(bannedSiteRefs, [], `網站仍引用第三方塔羅資料夾：${bannedSiteRefs.join(', ')}`);
assert.equal(fs.existsSync(path.join(ROOT, 'public/tarot/freecodecamp-js-fortune-teller')), false, '第三方塔羅資料夾不得留在 public');

for (const card of imageSources.cards) {
  assert.equal(card.LicenseShortName, 'Public domain', `${card.id} 不是 Public domain`);
  assert.equal(String(card.Copyrighted), 'False', `${card.id} Copyrighted 不是 False`);
  assert.equal(card.Artist, 'Pamela Colman Smith', `${card.id} 作者不是 Pamela Colman Smith`);
  assert.ok(card.sourcePage.startsWith('https://commons.wikimedia.org/wiki/File:'), `${card.id} 缺少 Commons 來源頁`);
  const local = path.join(ROOT, 'public', card.localPath.replace(/^\//, ''));
  assert.equal(fs.existsSync(local), true, `${card.id} 牌面檔不存在：${card.localPath}`);
  assert.equal(cardsSource.includes("'/tarot/rws-1909'"), true, 'cards.ts 未改用 1909 牌面路徑');
  const longEdge = Math.max(card.webpWidth, card.webpHeight);
  const shortEdge = Math.min(card.webpWidth, card.webpHeight);
  assert.equal(longEdge >= 640 && shortEdge >= 360, true, `${card.id} 網站縮圖未達素材閘：${card.webpWidth}x${card.webpHeight}`);
  assert.equal(card.webpBytes <= 100 * 1024, true, `${card.id} 網站縮圖超過 100KB`);
  assert.equal(card.webpQuality >= 78 && card.webpQuality <= 90, true, `${card.id} 網站縮圖品質超出範圍：${card.webpQuality}`);
  const hd = path.join(ROOT, card.hdBackupPath);
  assert.equal(fs.existsSync(hd), true, `${card.id} HD 母檔不存在：${card.hdBackupPath}`);
  assert.equal(card.hdWidth >= 720 && card.hdHeight >= 1280, true, `${card.id} HD 母檔未達 HD：${card.hdWidth}x${card.hdHeight}`);
  assert.equal(fs.statSync(local).size, card.webpBytes, `${card.id} 網站檔大小與清單不符`);
}

const hedgeWords = ['可能', '也許', '或許', '大概'];
for (const id of cardIds) {
  const card = meanings.cards[id];
  for (const side of ['upright', 'reversed']) {
    const zh = card[side].zh || '';
    for (const word of hedgeWords) {
      assert.equal(zh.includes(word), false, `${id} ${side} 中文翻譯仍含「${word}」`);
    }
  }
}

console.log('tarot-waite-sources: 78 cards sourced from Gutenberg #43548 and 1909 public-domain scans');
