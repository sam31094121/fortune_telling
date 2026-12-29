import type { TarotAsuraCardView, TarotClassicalPassageView, TarotMeaningSource, TarotOrientation } from '@/features/tarot/types';

export const TAROT_ASURA_HEDGE_WORDS = ['可能', '也許', '或許', '大概'] as const;
export const TAROT_CLASSICAL_VERNACULAR_UNAVAILABLE = '暫時無法取得這段《周易注疏》的已核定白話。';

function assertNoHedgeWords(text: string, label: string) {
  for (const word of TAROT_ASURA_HEDGE_WORDS) {
    if (text.includes(word)) {
      throw new Error(`${label} 含有禁用含糊字「${word}」`);
    }
  }
}

export function buildTarotCardAsuraView(input: {
  cardName: string;
  orientation: TarotOrientation;
  meaningZh: string;
  meaningEn: string;
  source: TarotMeaningSource;
  chapter?: string;
  positionLabel?: string;
}): TarotAsuraCardView {
  const orientationLabel = input.orientation === 'upright' ? '正位' : '逆位';
  const meaning = input.meaningZh.trim() || '原典未載';
  const speech = `我直接講：${meaning}`;
  const title = input.positionLabel
    ? `【${input.positionLabel}・${input.cardName}・${orientationLabel}】`
    : `【${input.cardName}・${orientationLabel}】`;
  const view: TarotAsuraCardView = {
    id: `${input.positionLabel || 'card'}-${input.cardName}-${input.orientation}`,
    title,
    speech,
    sourceHeading: '權威古籍來源',
    sourceBook: `${input.source.bookZh}${input.source.year}`,
    sourceChapter: input.chapter || input.source.chapter,
    sourceEnglish: input.meaningEn.trim(),
    sourceCitation: input.source.citationLabel,
    sourceUrl: `https://www.gutenberg.org/ebooks/${input.source.gutenbergId}`,
  };
  assertNoHedgeWords(`${view.title}${view.speech}`, view.title);
  return view;
}

export function withTarotSpreadPosition(card: TarotAsuraCardView, positionLabel: string, cardName: string, orientation: TarotOrientation): TarotAsuraCardView {
  const orientationLabel = orientation === 'upright' ? '正位' : '逆位';
  return {
    ...card,
    id: `${positionLabel}-${cardName}-${orientation}`,
    title: `【${positionLabel}・${cardName}・${orientationLabel}】`,
  };
}

export function buildClassicalAsuraView(input: {
  hexagramName: string;
  passage: TarotClassicalPassageView;
}): TarotAsuraCardView {
  const speech = `我直接講：${TAROT_CLASSICAL_VERNACULAR_UNAVAILABLE}`;
  const view: TarotAsuraCardView = {
    id: input.passage.id,
    title: `【${input.hexagramName}】`,
    speech,
    sourceHeading: '權威古籍來源',
    sourceBook: '《周易注疏（四庫全書本）》',
    sourceChapter: input.passage.title,
    sourceEnglish: '',
    sourceCitation: input.passage.citation,
    sourceUrl: input.passage.url,
    sourceOriginal: input.passage.text,
  };
  assertNoHedgeWords(`${view.title}${view.speech}`, view.title);
  return view;
}
