/**
 * 鬼魅阿修羅解說卡｜型別
 * 只定義契約，不產生任何新句子。
 */

export const ASURA_EXPLAIN_OPENING = '我直接講' as const;
export type AsuraExplainOpening = typeof ASURA_EXPLAIN_OPENING;

export const ASURA_EXPLAIN_NO_CLASSIC = '這段沒有古籍原典記載，我不亂編。';
export const ASURA_EXPLAIN_UNAVAILABLE = '暫時無法取得';
export const ASURA_EXPLAIN_SOURCE_HEADING = '權威古籍來源';
export const ASURA_EXPLAIN_WESTERN_LABEL = '西方經典';

export type AsuraExplainTradition = 'chinese-classic' | 'western-classic';

export type AsuraExplainMethod =
  | 'classic'
  | 'name-scoring'
  | 'numbers'
  | 'compatibility'
  | 'astrology-weighting';

export type AsuraExplainSourceInput = {
  id: string;
  quote: string;
  tradition?: AsuraExplainTradition;
};

/** sources 必須是非空元組，且每一筆都要有 quote。 */
export type AsuraExplainSources = readonly [AsuraExplainSourceInput, ...AsuraExplainSourceInput[]];

export type AsuraExplainCardInput = {
  opening: AsuraExplainOpening;
  conclusion: string;
  sources: AsuraExplainSources;
  method?: AsuraExplainMethod;
  /** 現代技法只能帶既有 honesty 原文，不得自撰。 */
  honesty?: string;
};

export type AsuraExplainResolvedSource = {
  id: string;
  title: string;
  chapter: string;
  quote: string;
  edition: string;
  url: string;
  tradition: AsuraExplainTradition;
};

export type AsuraExplainReadyCard = {
  status: 'ready';
  opening: AsuraExplainOpening;
  firstLine: string;
  conclusion: string;
  honesty: string | null;
  method: AsuraExplainMethod;
  sources: readonly [AsuraExplainResolvedSource, ...AsuraExplainResolvedSource[]];
  sourceHeading: typeof ASURA_EXPLAIN_SOURCE_HEADING;
};

export type AsuraExplainBlockedCard = {
  status: 'blocked';
  message: typeof ASURA_EXPLAIN_NO_CLASSIC | typeof ASURA_EXPLAIN_UNAVAILABLE;
};

export type AsuraExplainCardView = AsuraExplainReadyCard | AsuraExplainBlockedCard;

export type AsuraExplainRegistryHit = {
  id: string;
  title: string;
  chapter: string;
  edition: string;
  url: string;
  quotes: readonly string[];
  tradition: AsuraExplainTradition;
  registry: 'page-citation' | 'text-citation' | 'iching-450';
};
