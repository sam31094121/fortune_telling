import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateTarotInterpretation } from '../features/tarot/services/interpretation';
import { TAROT_CARDS } from '../features/tarot/data/cards';

const justice = TAROT_CARDS.find((card) => card.id === 'major-justice');
const death = TAROT_CARDS.find((card) => card.id === 'major-death');
const moon = TAROT_CARDS.find((card) => card.id === 'major-moon');
assert.ok(justice && death && moon);

const output = generateTarotInterpretation({
  category: 'custom',
  question: '我今天的任務能完成嗎？',
  cardName: justice.nameZh,
  orientation: 'upright',
  keywords: justice.uprightKeywords,
  baseMeaning: justice.uprightMeaning,
  symbolism: justice.symbolism,
  elementWeights: justice.elementWeights,
  spreadType: 'three_card',
  drawnCards: [
    {
      positionLabel: '過去',
      cardName: death.nameZh,
      orientation: 'reversed',
      keywords: death.reversedKeywords,
      baseMeaning: death.reversedMeaning,
      symbolism: death.symbolism,
      elementWeights: death.elementWeights,
    },
    {
      positionLabel: '現在',
      cardName: moon.nameZh,
      orientation: 'upright',
      keywords: moon.uprightKeywords,
      baseMeaning: moon.uprightMeaning,
      symbolism: moon.symbolism,
      elementWeights: moon.elementWeights,
    },
    {
      positionLabel: '未來',
      cardName: justice.nameZh,
      orientation: 'upright',
      keywords: justice.uprightKeywords,
      baseMeaning: justice.uprightMeaning,
      symbolism: justice.symbolism,
      elementWeights: justice.elementWeights,
    },
  ],
});

const guestText = JSON.stringify({
  summary: output.summary,
  questionConnection: output.questionConnection,
  reflectionQuestion: output.reflectionQuestion,
  actionSuggestion: output.actionSuggestion,
  disclaimer: output.disclaimer,
  spreadSummary: output.spreadSummary,
  elementDecision: output.elementDecision,
  integrationSummary: output.integrationSummary,
  cardDetails: output.cardDetails,
  analysisMatrix: output.analysisMatrix,
  cardAnswers: output.cardAnswers,
  successProbability: output.successProbability,
  finalVerdict: output.finalVerdict,
  questionTitle: output.questionTitle,
  classicalHexagramName: output.classicalHexagramName,
  classicalPassages: output.classicalPassages?.map((passage) => ({
    id: passage.id,
    title: passage.title,
    text: passage.text,
    citation: passage.citation,
  })),
  classicalUnavailable: output.classicalUnavailable,
  asuraCards: output.asuraCards,
  classicalExplainCards: output.classicalExplainCards,
});

const guestTextWithoutUrls = guestText.replace(/https?:\/\/[^"\\]+/g, '');
for (const banned of ['%', '機率', '直答', '五元素權重', '最終達成', '原典未載']) {
  assert.equal(guestTextWithoutUrls.includes(banned), false, `結果輸出仍含「${banned}」`);
}

assert.equal(output.questionTitle, '我今天的任務能完成嗎？');
assert.equal(output.successProbability, undefined);
assert.equal(output.finalVerdict, undefined);
assert.equal(output.cardAnswers, undefined);
assert.ok(output.classicalHexagramName || output.classicalUnavailable);
if (output.classicalPassages?.length) {
  for (const passage of output.classicalPassages) {
    assert.ok(passage.text.trim(), '古籍原文不可空白');
    assert.equal(passage.citation, '出處：《周易注疏（四庫全書本）》');
    assert.ok(passage.url.startsWith('http'), '古籍出處連結不可空白');
  }
}

for (const banned of ['可能', '也許', '或許', '大概']) {
  assert.equal(guestTextWithoutUrls.includes(banned), false, `結果輸出仍含「${banned}」`);
}

assert.equal(output.asuraCards?.length, 3, '三張牌都要有阿修羅卡');
for (const card of output.asuraCards ?? []) {
  assert.match(card.title, /^【(過去|現在|未來)・.+・(正位|逆位)】$/);
  assert.equal(card.speech.startsWith('我直接講：'), true, `${card.title} 必須以我直接講開頭`);
  assert.equal(card.sourceHeading, '權威古籍來源');
  assert.ok(card.sourceBook.includes('塔羅牌圖解之鑰'), `${card.title} 缺少偉特書名`);
  assert.ok(card.sourceChapter, `${card.title} 缺少章節`);
  assert.ok(card.sourceEnglish, `${card.title} 缺少英文原文`);
}

assert.equal(guestText.includes('暫時無法取得這段《周易注疏》的已核定白話。'), false, '易經卡不得再寫未核定白話句');
assert.ok(output.classicalExplainCards?.length, '易經結果要有共用解說卡');
if (output.classicalPassages?.length) {
  assert.equal(output.classicalExplainCards?.length, output.classicalPassages.length, '有原文時易經卡數量須對上古籍段');
}
for (const [index, card] of (output.classicalExplainCards ?? []).entries()) {
  if (output.classicalPassages?.length) {
    assert.equal(card.status, 'ready', '有已核定原文時不得改用無原典句');
  }
  if (card.status === 'ready') {
    const passage = output.classicalPassages?.[index];
    assert.equal(card.firstLine.startsWith('我直接講：'), true);
    assert.equal(card.sources[0].quote, card.conclusion, '易經卡結論必須是已核定原文');
    if (passage) assert.equal(card.conclusion, passage.text, '易經卡結論必須逐字等於古籍原文');
    assert.ok(card.sources[0].title.includes('周易注疏'), '易經卡缺少周易注疏書名');
    assert.ok(card.sources[0].chapter, '易經卡缺少爻題');
    assert.ok(card.sources[0].url.startsWith('http'), '易經卡缺少出處連結');
  } else {
    assert.equal(card.message, '這段沒有古籍原典記載，我不亂編。');
  }
}

const resultUi = readFileSync(new URL('../features/tarot/components/TarotAsuraCard.tsx', import.meta.url), 'utf8');
assert.equal(resultUi.includes('權威古籍來源') || resultUi.includes('sourceHeading'), true);
assert.equal(resultUi.includes('data-tarot-asura-source'), true);

const classicalUi = readFileSync(new URL('../features/tarot/components/TarotClassicalExplainCard.tsx', import.meta.url), 'utf8');
const resultPage = readFileSync(new URL('../features/tarot/components/TarotOriginalFortuneTeller.tsx', import.meta.url), 'utf8');
assert.equal(resultPage.includes('TarotClassicalExplainCard'), true);
assert.equal(resultPage.includes("from '@/components/asura-explain/AsuraExplainCard'"), false);
assert.equal(classicalUi.includes('維基文庫《周易注疏》'), true);
assert.equal(/>\s*\{source\.url\}\s*</.test(classicalUi), false, '來源連結不得把整串網址當可見文字');
assert.equal(classicalUi.includes('hideQuote={source.quote === view.conclusion}'), true);
assert.equal(classicalUi.includes('tarot-classical-card__passage-id'), true);
assert.equal(classicalUi.includes('tarot-classical-card__passage-id tarot-nowrap'), true, '段號與後面的括號必須同一行');
const keepWrap = readFileSync(new URL('../features/tarot/components/TarotKeepWrap.tsx', import.meta.url), 'utf8');
assert.equal(keepWrap.includes('《[^》]+》'), true);
assert.equal(keepWrap.includes('[A-Za-z]'), false, '出處文字不得再把拉丁片段拆成 nowrap 小塊');
assert.equal(classicalUi.includes('TarotKeepWrap'), true);
const tarotCss = readFileSync(new URL('../app/tarot/tarot-page.css', import.meta.url), 'utf8');
assert.equal(tarotCss.includes('line-break: strict'), true);
assert.equal(tarotCss.includes('aspect-ratio: auto !important'), true);
assert.equal(tarotCss.includes('min-height: 94mm'), false, '列印不得靠拉高空白牌義卡填頁');
assert.equal(/nth-child\(n \+ 2\) \.tarot-asura-card \{\s*min-height: 108mm/.test(tarotCss), false, '列印不得靠拉高空白牌義卡填頁');
assert.equal(tarotCss.includes('tarot-print-meaning-face'), false, '列印第 2 頁不得重印牌圖');
const fortunePrint = readFileSync(new URL('../features/tarot/components/TarotOriginalFortuneTeller.tsx', import.meta.url), 'utf8');
assert.equal(fortunePrint.includes('data-tarot-print-cards'), true);
assert.equal(fortunePrint.includes('tarot-print-meaning-face'), false, '列印第 2 頁不得重印牌圖');

const asuraUi = readFileSync(new URL('../features/tarot/components/TarotAsuraCard.tsx', import.meta.url), 'utf8');
assert.equal(asuraUi.includes('TarotKeepWrap'), true);
assert.equal(/>\s*\{card\.sourceUrl\}\s*</.test(asuraUi), false, '牌義出處不得把整串網址當可見文字');

const tarotPage = readFileSync(new URL('../app/tarot/page.tsx', import.meta.url), 'utf8');
assert.equal(tarotPage.includes('audioPreload="none"'), true);
assert.equal(tarotPage.includes('pointerdown'), false, '抽牌點擊不得先掛上音樂播放器');
assert.equal(tarotPage.includes('reveal__piano-sfx'), false);

const fortuneUi = readFileSync(new URL('../features/tarot/components/TarotOriginalFortuneTeller.tsx', import.meta.url), 'utf8');
assert.equal(fortuneUi.includes('satie-gymnopedie-no1'), false);
assert.equal(fortuneUi.includes('playAudio'), false);

console.log('tarot-result-output: guest result has no probability, verdict, or element scores');
