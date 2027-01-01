import { TAROT_CARDS } from '@/features/tarot/data/cards';
import { buildTarotCardAsuraView } from '@/features/tarot/services/asura-presentation';
import {
  type TarotClassicalPassageView,
  type TarotInterpretationCardInput,
  type TarotInterpretationInput,
  type TarotInterpretationOutput,
} from '@/features/tarot/types';
import { buildAsuraExplainCard } from '@/lib/asura-explain/build-card';
import { ASURA_EXPLAIN_NO_CLASSIC, ASURA_EXPLAIN_OPENING, type AsuraExplainCardView } from '@/lib/asura-explain/types';
import { readClassicalPassages } from '@/lib/iching-classical-reading';
import { castHexagram, describeHexagramLines } from '@/lib/iching-engine';
import { CLASSICAL_SOURCE_UNAVAILABLE } from '@/lib/iching-wikisource-source-gate';

const TRIGRAM_LINES: Record<string, [number, number, number]> = {
  坤: [0, 0, 0],
  震: [1, 0, 0],
  坎: [0, 1, 0],
  兌: [1, 1, 0],
  艮: [0, 0, 1],
  離: [1, 0, 1],
  巽: [0, 1, 1],
  乾: [1, 1, 1],
};

function sourcedMeaningText(card: TarotInterpretationCardInput): string {
  const meaning = card.baseMeaning.trim();
  return meaning || '原典未載';
}

function getDrawnCards(input: TarotInterpretationInput): TarotInterpretationCardInput[] {
  if (input.drawnCards?.length) return input.drawnCards;
  return [{
    positionLabel: '核心',
    cardName: input.cardName,
    orientation: input.orientation,
    keywords: input.keywords,
    baseMeaning: input.baseMeaning,
    symbolism: input.symbolism,
    elementWeights: input.elementWeights,
  }];
}

function hexagramLines(upperName: string, lowerName: string): number[] {
  const lower = TRIGRAM_LINES[lowerName];
  const upper = TRIGRAM_LINES[upperName];
  if (!lower || !upper) throw new Error(CLASSICAL_SOURCE_UNAVAILABLE);
  return [...lower, ...upper];
}

function buildClassicalView(question: string, cards: TarotInterpretationCardInput[]): {
  classicalHexagramName?: string;
  classicalPassages?: TarotClassicalPassageView[];
  classicalUnavailable?: string;
} {
  try {
    const iching = castHexagram(question, cards.map((card) => card.cardName).join(','));
    const primaryLines = hexagramLines(iching.upper.name, iching.lower.name);
    const changedLines = primaryLines.map((line, index) => (index === iching.changingLine - 1 ? 1 - line : line));
    const changed = describeHexagramLines(changedLines);
    const reading = readClassicalPassages(iching.kingWen, changed.kingWen, [iching.changingLine]);
    return {
      classicalHexagramName: iching.hexagramName,
      classicalPassages: reading.passages.map((passage) => ({
        id: passage.id,
        title: passage.title,
        text: passage.source.wikisource.經,
        citation: `出處：《周易注疏（四庫全書本）》`,
        url: passage.source.wikisource.url,
      })),
    };
  } catch {
    return { classicalUnavailable: CLASSICAL_SOURCE_UNAVAILABLE };
  }
}

function buildClassicalExplainCards(passages: TarotClassicalPassageView[] | undefined): AsuraExplainCardView[] {
  if (!passages?.length) {
    return [{ status: 'blocked', message: ASURA_EXPLAIN_NO_CLASSIC }];
  }
  return passages.map((passage) => {
    const quote = passage.text.trim();
    if (!quote) return { status: 'blocked', message: ASURA_EXPLAIN_NO_CLASSIC };
    return buildAsuraExplainCard({
      opening: ASURA_EXPLAIN_OPENING,
      conclusion: { sourceId: passage.id, text: quote },
      sources: [{ id: passage.id, quote }],
      method: 'classic',
    });
  });
}

export function generateTarotInterpretation(input: TarotInterpretationInput): TarotInterpretationOutput {
  const question = input.question.trim();
  const drawnCards = getDrawnCards(input);
  if (!question) throw new Error('缺少塔羅問題，無法產生解讀。');

  const cardDetails = drawnCards.map((card) => {
    const orientationLabel = card.orientation === 'upright' ? '正位' : '逆位';
    return `${card.positionLabel}：${card.cardName}${orientationLabel}。${sourcedMeaningText(card)}`;
  });
  const classical = buildClassicalView(question, drawnCards);
  const classicalLines = classical.classicalUnavailable
    ? [classical.classicalUnavailable]
    : [
        classical.classicalHexagramName ? `本卦：${classical.classicalHexagramName}` : '',
        ...(classical.classicalPassages ?? []).flatMap((passage) => [passage.title, passage.text, passage.citation]),
      ].filter(Boolean);
  const asuraCards = drawnCards.map((card) => {
    const sourceCard = TAROT_CARDS.find((item) => item.nameZh === card.cardName);
    if (!sourceCard) throw new Error(`找不到塔羅牌原典資料：${card.cardName}`);
    return buildTarotCardAsuraView({
      cardName: card.cardName,
      orientation: card.orientation,
      meaningZh: sourcedMeaningText(card),
      meaningEn: card.orientation === 'reversed' ? sourceCard.reversedMeaningEn : sourceCard.uprightMeaningEn,
      source: sourceCard.source,
      chapter: card.orientation === 'reversed' ? sourceCard.reversedSourceChapter : sourceCard.source.chapter,
      positionLabel: card.positionLabel,
    });
  });
  const classicalExplainCards = buildClassicalExplainCards(classical.classicalPassages);

  return {
    summary: question,
    questionConnection: '',
    reflectionQuestion: '',
    actionSuggestion: '',
    disclaimer: '',
    spreadSummary: '',
    elementDecision: '',
    integrationSummary: '',
    cardDetails,
    analysisMatrix: classicalLines,
    questionTitle: question,
    asuraCards,
    classicalExplainCards,
    ...classical,
  };
}
