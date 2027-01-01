import type { TarotAsuraCardView } from '@/features/tarot/types';

export type TarotPrintCards = '108' | '92' | '84' | '80' | '76' | '74' | '68' | '60';
export type TarotPrintProfile = {
  cards: TarotPrintCards;
};

/** 列印第 1 頁只依第一張牌義長度選牌圖高度，不改牌義內容。 */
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

export function tarotPrintProfile(cards: Array<Pick<TarotAsuraCardView, 'speech' | 'sourceEnglish' | 'sourceOriginal'>>): TarotPrintProfile {
  if (cards.length < 1) return { cards: '60' };
  return { cards: cardBand(tarotPrintWeight(cards[0])) };
}
