/**
 * 鬼魅阿修羅解說卡｜型別
 * 只定義契約，不產生任何新句子。
 */

export const ASURA_EXPLAIN_OPENING = '我直接講：' as const;
export type AsuraExplainOpening = typeof ASURA_EXPLAIN_OPENING;

export const ASURA_EXPLAIN_NO_CLASSIC = '這段沒有古籍原典記載，我不亂編。';
export const ASURA_EXPLAIN_UNAVAILABLE = '暫時無法取得';
export const ASURA_EXPLAIN_SOURCE_HEADING = '權威古籍來源';
export const ASURA_EXPLAIN_WESTERN_LABEL = '西方經典';

/** 呼叫端不得填 honesty；由組卡層依技法選既有登記原文。 */
export const ASURA_EXPLAIN_HONESTY = {
  classic: null,
  'name-scoring': '五格剖象法為二十世紀初熊崎健翁所創現代體系，不是古代原典。下列只列易經繫辭、說卦象數可查文獻。',
  numbers: '本頁數字評分是本站規則，不是把電話或車牌直接寫成古籍斷語。下列只列以數起卦與易經象數可查文獻。',
  compatibility: '配對互動分數為本站呈現方式；合婚與星象對應文獻對讀《三命通會》《星學大成》《紫微斗數全書》與《周易注疏》，不把現代配對分數寫成古代原典。',
  'astrology-weighting': '西洋占星屬於西方古典傳統，不是中國古籍；本卡古典占星綱領直引托勒密《Tetrabiblos》（《四書》，Loeb／Robbins 1940），象意對讀《周易注疏》。',
} as const;

export type AsuraExplainTradition = 'chinese-classic' | 'western-classic';

export type AsuraExplainMethod =
  | 'classic'
  | 'name-scoring'
  | 'numbers'
  | 'compatibility'
  | 'astrology-weighting';

export type AsuraExplainHonestyKey = keyof typeof ASURA_EXPLAIN_HONESTY;

export type AsuraExplainSourceInput = {
  id: string;
  quote: string;
  tradition?: AsuraExplainTradition;
};

/** sources 必須是非空元組，且每一筆都要有 quote。 */
export type AsuraExplainSources = readonly [AsuraExplainSourceInput, ...AsuraExplainSourceInput[]];

/** 結論與正文只能引用已登記來源，文字必須與登記原文逐字相同。 */
export type AsuraExplainSourcedText = {
  sourceId: string;
  text: string;
};

export type AsuraExplainCardInput = {
  opening: AsuraExplainOpening;
  conclusion: AsuraExplainSourcedText;
  body?: readonly AsuraExplainSourcedText[];
  sources: AsuraExplainSources;
  method?: AsuraExplainMethod;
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
  body: readonly string[];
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
  translations: readonly string[];
  tradition: AsuraExplainTradition;
  registry: 'page-citation' | 'text-citation' | 'iching-450';
};
