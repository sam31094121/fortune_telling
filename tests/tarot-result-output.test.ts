import assert from 'node:assert/strict';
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
  reflectionPrompt: justice.reflectionPrompt,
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
      reflectionPrompt: death.reflectionPrompt,
      symbolism: death.symbolism,
      elementWeights: death.elementWeights,
    },
    {
      positionLabel: '現在',
      cardName: moon.nameZh,
      orientation: 'upright',
      keywords: moon.uprightKeywords,
      baseMeaning: moon.uprightMeaning,
      reflectionPrompt: moon.reflectionPrompt,
      symbolism: moon.symbolism,
      elementWeights: moon.elementWeights,
    },
    {
      positionLabel: '未來',
      cardName: justice.nameZh,
      orientation: 'upright',
      keywords: justice.uprightKeywords,
      baseMeaning: justice.uprightMeaning,
      reflectionPrompt: justice.reflectionPrompt,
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
});

for (const banned of ['%', '機率', '直答', '五元素權重', '最終達成', '原典未載']) {
  assert.equal(guestText.includes(banned), false, `結果輸出仍含「${banned}」`);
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

console.log('tarot-result-output: guest result has no probability, verdict, or element scores');
