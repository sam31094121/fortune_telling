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
  classicalAsuraCards: output.classicalAsuraCards,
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

if (output.classicalAsuraCards?.length) {
  for (const card of output.classicalAsuraCards) {
    assert.equal(card.title.startsWith('【') && card.title.endsWith('】'), true);
    assert.equal(card.speech.startsWith('我直接講：'), true);
    assert.equal(card.sourceHeading, '權威古籍來源');
    assert.ok(card.sourceOriginal, `${card.title} 缺少周易注疏原文`);
    assert.ok(card.sourceCitation.includes('周易注疏'), `${card.title} 缺少周易注疏出處`);
  }
}

const resultUi = readFileSync(new URL('../features/tarot/components/TarotAsuraCard.tsx', import.meta.url), 'utf8');
assert.equal(resultUi.includes('權威古籍來源') || resultUi.includes('sourceHeading'), true);
assert.equal(resultUi.includes('data-tarot-asura-source'), true);

console.log('tarot-result-output: guest result has no probability, verdict, or element scores');
