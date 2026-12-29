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

console.log('tarot-waite-sources: 78 cards sourced from Gutenberg #43548');
