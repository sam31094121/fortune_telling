import type { TarotAsuraCardView } from '@/features/tarot/types';

export type TarotPrintCards = '108' | '92' | '84' | '80' | '76' | '74' | '68' | '60';
export type TarotPrintPage2 = 'faces' | 'pair' | 'pairstrong' | 'wide' | 'open' | 'roomy' | 'mid' | 'long' | 'compact';

export type TarotPrintProfile = {
  cards: TarotPrintCards;
  page2: TarotPrintPage2;
};

/** 列印版面只依已顯示的牌義長度選字級與牌圖高度，不改牌義內容。 */
export function tarotPrintWeight(card: Pick<TarotAsuraCardView, 'speech' | 'sourceEnglish' | 'sourceOriginal'>): number {
  return card.speech.length + card.sourceEnglish.length + (card.sourceOriginal?.length ?? 0);
}

function cardBand(weight: number): TarotPrintCards {
  if (weight <= 200) return '108';
  if (weight <= 350) return '92';
  if (weight <= 390) return '84';
  if (weight <= 400) return '80';
  if (weight <= 430) return '76';
  if (weight <= 500) return '74';
  if (weight <= 620) return '68';
  return '60';
}

function page2Band(weights: [number, number]): TarotPrintPage2 {
  const longest = Math.max(weights[0], weights[1]);
  const total = weights[0] + weights[1];
  if (longest <= 200) return 'faces';
  if (total <= 400 && longest <= 280) return 'pair';
  if (total <= 400) return 'pairstrong';
  if (total <= 520) return 'wide';
  if (total <= 680) return 'open';
  if (total <= 760) return 'roomy';
  if (total <= 920) return 'mid';
  if (total <= 1200) return 'long';
  return 'compact';
}

export function tarotPrintProfile(cards: Array<Pick<TarotAsuraCardView, 'speech' | 'sourceEnglish' | 'sourceOriginal'>>): TarotPrintProfile {
  if (cards.length < 3) return { cards: '60', page2: 'compact' };
  return {
    cards: cardBand(tarotPrintWeight(cards[0])),
    page2: page2Band([tarotPrintWeight(cards[1]), tarotPrintWeight(cards[2])]),
  };
}
