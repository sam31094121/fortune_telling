/**
 * 分數顯示改由鬼魅阿修羅解說卡承接。
 * 只組裝共用卡已能核對的登記原文；沒有原文就走誠實句。
 * 不改共用卡元件、不改排盤公式。
 */

import { STAR_BEASTS_CITATIONS } from '@/components/classical-citations';
import { buildAsuraExplainCard } from '@/lib/asura-explain/build-card';
import { huainanElementExcerpt } from '@/lib/asura-explain/validate';
import {
  ASURA_EXPLAIN_OPENING,
  type AsuraExplainCardView,
} from '@/lib/asura-explain/types';

const HUAINAN_INDEX = STAR_BEASTS_CITATIONS.findIndex((entry) => entry.book === '《淮南子》');
const HUAINAN = HUAINAN_INDEX >= 0 ? STAR_BEASTS_CITATIONS[HUAINAN_INDEX] : null;
const HUAINAN_ID = HUAINAN_INDEX >= 0 ? `star-beasts-${HUAINAN_INDEX + 1}` : '';

const ELEMENTS_IN_HUAINAN = new Set(['木', '火', '土', '金', '水']);

export function noClassicExplainCard(): AsuraExplainCardView {
  return buildAsuraExplainCard(null);
}

/** 木火土金水可對讀已登記《淮南子》〈天文訓〉原文；沒有登記原文時只顯示誠實句。 */
export function fiveElementExplainCard(element: string): AsuraExplainCardView {
  if (!HUAINAN || !ELEMENTS_IN_HUAINAN.has(element)) return noClassicExplainCard();
  const quote = String(HUAINAN.quote ?? '').trim();
  const excerpt = huainanElementExcerpt(quote, element);
  if (!quote || !excerpt || !HUAINAN_ID || !quote.includes(excerpt)) return noClassicExplainCard();
  return buildAsuraExplainCard({
    opening: ASURA_EXPLAIN_OPENING,
    conclusion: { sourceId: HUAINAN_ID, text: excerpt },
    sources: [{ id: HUAINAN_ID, quote: excerpt }],
  });
}
