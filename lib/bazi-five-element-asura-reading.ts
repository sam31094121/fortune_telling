/**
 * 八字五行大卡片｜點閱解說組句
 * 只讀既有命盤顯示值與站內已核對古籍登記，不重算四柱、五行或十神。
 * 前端只照印本模組產出的句子。
 */

import {
  ASURA_CARD_KNOWLEDGE_REGISTRY,
  assertNoAmbiguousWording,
  type AsuraVerifiedSource,
} from './asura-classical-knowledge';
import { CLASSICAL_PAGE_CITATIONS } from './classical-page-citations';

export type FiveElementVisualTier = 'wang' | 'strong' | 'even' | 'weak' | 'missing';

export type FiveElementTenGodScore = {
  tenGod: string;
  score: number;
};

export type FiveElementReadingInput = {
  sourceLabel: string;
  displayLabel: string;
  percent: number | null;
  tenGodLabels: string[];
  stems: number;
  branches: number;
  hiddenStems: number;
  generatesMe: string;
  iGenerate: string;
  controlsMe: string;
  dayMasterLabel: string;
  tenGodsRanked?: FiveElementTenGodScore[];
  tenGodsMissing?: string[];
};

export type FiveElementTenGodDetail = {
  name: string;
  heading: string;
  speech: string;
  scoreLabel: string;
  shareLabel: string;
};

export type TenGodReadingInput = {
  tenGod: string;
  score: number | null;
  present: boolean;
  relatedElements: string[];
  dayMasterLabel: string;
};

export type TenGodPrintGuideInput = {
  dayMasterLabel: string;
  tenGodsRanked: Array<{ tenGod: string; score: number }>;
  tenGodsMissing: string[];
  elementByTenGod: Record<string, string>;
};

export type TenGodPrintGuideItem = {
  tenGod: string;
  score: number;
  elementLabel: string;
  heading: string;
  role: string;
};

export type TenGodPrintGuide = {
  title: string;
  lead: string;
  items: TenGodPrintGuideItem[];
  missingLine: string;
  sourceLine: string;
  emptyStatus: string;
};

export type AsuraClickReading = {
  title: string;
  speech: string[];
  facts: string[];
  tenGodDetails: FiveElementTenGodDetail[];
  sources: Array<{
    title: string;
    eraAuthor: string;
    chapter: string;
    edition: string;
    url: string;
  }>;
  honesty: string;
};

const BAZI_SOURCES = ASURA_CARD_KNOWLEDGE_REGISTRY.bazi.sources;
const BAZI_PAGE = CLASSICAL_PAGE_CITATIONS.bazi;

const GENERATING_ORDER = '木生火、火生土、土生金、金生水、水生木';
const CONTROLLING_ORDER = '木剋土、土剋水、水剋火、火剋金、金剋木';

const ELEMENT_PLAIN: Record<string, string> = {
  木: '木主生發、伸展與起步，事情要先長出方向。',
  火: '火主顯露、表達與推進，事情要被看見、被推動。',
  土: '土主承載、節奏與落地，事情要站得住、做得完。',
  金: '金主裁斷、界線與收束，事情要分清楚、做決斷。',
  水: '水主流動、思考與涵容，事情要能轉、能沉、能接住變化。',
};

/**
 * 十神白話唯一來源：螢幕點閱與紙本導讀共用。
 * 角色對齊《三命通會》《淵海子平》《滴天髓》通行十神分工，寫成客人一看就懂的日常說法。
 */
export const TEN_GOD_PLAIN: Record<string, string> = {
  比肩: '同輩夥伴與自我主見。跟你站在同一邊的人，也代表你自己拿主意、守住位置。',
  劫財: '行動衝勁與人際競爭。出手快、敢搶先，也容易跟人一起分資源、比高低。',
  食神: '福氣才華與溫和表達。把本事穩穩做出來，待人較柔，也講享受與口福。',
  傷官: '創意突破與直率表現。想法新、嘴巴直，不甘照舊規矩走。',
  偏財: '靈活財路與人脈機會。錢來得活，靠機會、流動資源與出手時機。',
  正財: '穩定收入與務實累積。本業進帳、按部就班，把成果守住、慢慢存厚。',
  七殺: '魄力考驗與破局壓力。關口來得急，逼你扛下來、拿出決斷。',
  正官: '規矩責任與名聲地位。講名分、講責任，把該扛的事扛在肩上。',
  偏印: '直覺靈感與獨特眼光。思路跟別人不一樣，靠吸收與另闢蹊徑。',
  正印: '貴人護佑與穩健學習。有人罩、有學養，把根基養厚再往前走。',
};

const TEN_GODS = ['比肩', '劫財', '食神', '傷官', '偏財', '正財', '七殺', '正官', '偏印', '正印'] as const;

export const BAZI_TEN_GOD_ORDER = TEN_GODS;

export function visualTierFromPercent(percent: number | null, allPercents: number[]): FiveElementVisualTier {
  if (percent == null || percent <= 0) return 'missing';
  const max = Math.max(...allPercents, 0);
  if (percent >= 28 || (percent === max && percent >= 24)) return 'wang';
  if (percent >= 20) return 'strong';
  if (percent >= 12) return 'even';
  return 'weak';
}

export function visualTierLabel(tier: FiveElementVisualTier): string {
  if (tier === 'wang') return '旺';
  if (tier === 'strong') return '偏強';
  if (tier === 'even') return '平和';
  if (tier === 'weak') return '偏弱';
  return '缺失';
}

function sourceCards(sources: readonly AsuraVerifiedSource[]) {
  return sources.map((source) => ({
    title: source.title,
    eraAuthor: source.eraAuthor,
    chapter: source.chapter,
    edition: source.edition,
    url: source.url,
  }));
}

function assertSpeechClean(lines: string[]) {
  for (const line of lines) {
    const check = assertNoAmbiguousWording(line);
    if (!check.ok) {
      throw new Error(`五行點閱話術含含糊字眼：${check.hits.join('、')}`);
    }
  }
}

export function buildFiveElementTenGodDetails(input: {
  tenGodLabels: string[];
  tenGodsRanked?: FiveElementTenGodScore[];
  tenGodsMissing?: string[];
}): FiveElementTenGodDetail[] {
  const ranked = input.tenGodsRanked ?? [];
  const missing = input.tenGodsMissing ?? [];
  const total = tenGodScoreTotal(ranked, missing);
  return input.tenGodLabels.map((name) => {
    const rankedItem = ranked.find((item) => item.tenGod === name);
    const present = rankedItem != null && Number.isFinite(rankedItem.score) && rankedItem.score > 0 && !missing.includes(name);
    const scoreLabel = present ? `本盤分數 ${rankedItem.score}` : '本盤分數暫時無法取得';
    const shareLabel = present ? `佔比 ${formatTenGodShare(rankedItem.score, total)}` : '佔比暫時無法取得';
    const heading = `${name}｜${scoreLabel}｜${shareLabel}`;
    const speech = tenGodPlain(name);
    return { name, heading, speech, scoreLabel, shareLabel };
  });
}

export function buildFiveElementClickReading(input: FiveElementReadingInput, allPercents: number[]): AsuraClickReading {
  const tier = visualTierFromPercent(input.percent, allPercents);
  const tierLabel = visualTierLabel(tier);
  const percentText = input.percent == null ? '比例未提供' : `${input.percent}%`;
  const tenGods = input.tenGodLabels.length > 0 ? input.tenGodLabels.join('、') : '本盤此行未列出對應十神';
  const plain = ELEMENT_PLAIN[input.sourceLabel] ?? '這段沒有古籍原典記載，我不亂編。';
  const tenGodDetails = buildFiveElementTenGodDetails({
    tenGodLabels: input.tenGodLabels,
    tenGodsRanked: input.tenGodsRanked,
    tenGodsMissing: input.tenGodsMissing,
  });

  const speech = [
    `我直接講：你這張盤上，「${input.displayLabel}」對應正統五行「${input.sourceLabel}」，本盤顯示比例是 ${percentText}，畫面標為「${tierLabel}」。`,
    plain,
    `相生次序是 ${GENERATING_ORDER}。本盤此行是「${input.generatesMe}生${input.sourceLabel}」、「${input.sourceLabel}生${input.iGenerate}」。`,
    `相剋次序是 ${CONTROLLING_ORDER}。本盤此行受「${input.controlsMe}」所剋。`,
    `對應十神只讀本盤後端已排出的結果：${tenGods}。日主是 ${input.dayMasterLabel}。`,
    `力量來源計數也只讀本盤：天干 ${input.stems} 個、地支 ${input.branches} 個、藏干 ${input.hiddenStems} 個。`,
  ];

  const facts = [
    `顯示名稱：${input.displayLabel}（正統五行 ${input.sourceLabel}）`,
    `本盤比例：${percentText}｜畫面層級：${tierLabel}`,
    `對應十神：${tenGods}`,
    `生剋：${input.generatesMe}生${input.sourceLabel}｜${input.sourceLabel}生${input.iGenerate}｜${input.controlsMe}剋${input.sourceLabel}`,
  ];

  assertSpeechClean([...speech, ...facts, ...tenGodDetails.map((detail) => detail.speech)]);

  return {
    title: `【${input.displayLabel}】五行點閱`,
    speech,
    facts,
    tenGodDetails,
    sources: sourceCards(BAZI_SOURCES),
    honesty: `${ASURA_CARD_KNOWLEDGE_REGISTRY.bazi.honestyBoundary} ${BAZI_PAGE.heading}頁尾古籍來源與本卡同一套登記。`,
  };
}

export function buildTenGodClickReading(input: TenGodReadingInput): AsuraClickReading {
  const plain = tenGodPlain(input.tenGod);
  const presence = input.present
    ? `本盤十神分布列出「${input.tenGod}」，分數 ${input.score ?? '未提供'}。`
    : `本盤十神分布未把「${input.tenGod}」列為出現項。`;
  const related = input.relatedElements.length > 0
    ? `本盤五行對應裡，「${input.tenGod}」出現在：${input.relatedElements.join('、')}。`
    : `本盤五行對應表沒有把「${input.tenGod}」掛到任何一行。`;

  const speech = [
    `我直接講：十神是以日主為中心排出的角色名稱。你這張盤的日主是 ${input.dayMasterLabel}。`,
    plain,
    presence,
    related,
    `十神名稱與生剋角色對讀《淵海子平》《三命通會》《滴天髓》通行篇章，本卡不另造十神公式。`,
  ];

  const facts = [
    `十神：${input.tenGod}`,
    input.present ? `本盤分數：${input.score ?? '未提供'}` : '本盤狀態：未列出',
    related,
  ];

  assertSpeechClean([...speech, ...facts]);

  return {
    title: `【${input.tenGod}】十神點閱`,
    speech,
    facts,
    tenGodDetails: [],
    sources: sourceCards(BAZI_SOURCES),
    honesty: ASURA_CARD_KNOWLEDGE_REGISTRY.bazi.honestyBoundary,
  };
}

function formatPrintScore(score: number): string {
  return Number.isInteger(score) ? String(score) : String(score);
}

function tenGodOrderIndex(name: string): number {
  const index = (BAZI_TEN_GOD_ORDER as readonly string[]).indexOf(name);
  return index < 0 ? BAZI_TEN_GOD_ORDER.length : index;
}

export function tenGodPlain(tenGod: string): string {
  return TEN_GOD_PLAIN[tenGod] ?? '這段沒有古籍原典記載，我不亂編。';
}

/** 顯示層比例：只把後端已排出的十神分數換成佔比，不重算四柱或十神。 */
export function tenGodScoreTotal(ranked: Array<{ tenGod: string; score: number }>, missing: string[] = []): number {
  return BAZI_TEN_GOD_ORDER.reduce((sum, name) => {
    if (missing.includes(name)) return sum;
    const score = ranked.find((item) => item.tenGod === name)?.score ?? 0;
    return sum + (score > 0 ? score : 0);
  }, 0);
}

export function formatTenGodShare(score: number, total: number): string {
  if (!(score > 0) || !(total > 0)) return '0%';
  const percent = Math.round((score / total) * 1000) / 10;
  return `${Number.isInteger(percent) ? String(percent) : percent.toFixed(1)}%`;
}

export function tenGodPrintPlain(tenGod: string): string {
  return tenGodPlain(tenGod);
}

export function buildTenGodPrintGuide(input: TenGodPrintGuideInput): TenGodPrintGuide {
  const dayMaster = input.dayMasterLabel.trim();
  const ranked = [...input.tenGodsRanked]
    .filter((item) => (BAZI_TEN_GOD_ORDER as readonly string[]).includes(item.tenGod) && Number.isFinite(item.score) && item.score > 0 && !input.tenGodsMissing.includes(item.tenGod))
    .sort((a, b) => b.score - a.score || tenGodOrderIndex(a.tenGod) - tenGodOrderIndex(b.tenGod));

  const items = ranked.map((item) => {
    const element = input.elementByTenGod[item.tenGod];
    const elementLabel = element ? `屬${element}` : '對應五行暫時無法取得';
    const role = tenGodPlain(item.tenGod);
    return {
      tenGod: item.tenGod,
      score: item.score,
      elementLabel,
      heading: `${item.tenGod} ｜ ${formatPrintScore(item.score)} 分 ｜ ${elementLabel}`,
      role,
    };
  });

  const missing = BAZI_TEN_GOD_ORDER.filter((name) => input.tenGodsMissing.includes(name) || !ranked.some((item) => item.tenGod === name));
  const missingLine = missing.length > 0
    ? `本盤未列十神：${missing.join('、')}（原局未見，遇大運或流年引動時才會出現）`
    : '本盤十神十項都有列出。';

  const lead = dayMaster
    ? `本盤日主：${dayMaster}。十神是以你（日主）為中心的角色分工：誰幫你、誰照顧你、誰管你、誰是你的才華與財路。`
    : '本盤日主暫時無法取得。十神是以你（日主）為中心的角色分工：誰幫你、誰照顧你、誰管你、誰是你的才華與財路。';

  const sourceLine = '十神角色對讀《三命通會》《淵海子平》《滴天髓》通行公開錄文。';
  const emptyStatus = items.length > 0 ? '' : '暫時無法取得';
  const texts = [lead, missingLine, sourceLine, emptyStatus, ...items.map((item) => `${item.heading}${item.role}`)].filter(Boolean);
  assertSpeechClean(texts);

  return {
    title: '十神白話導讀',
    lead,
    items,
    missingLine,
    sourceLine,
    emptyStatus,
  };
}

export function collectBaziFiveElementReadingTexts(): string[] {
  const percents = [32, 22, 18, 16, 12];
  const element = buildFiveElementClickReading({
    sourceLabel: '木',
    displayLabel: '風',
    percent: 32,
    tenGodLabels: ['比肩', '劫財'],
    stems: 1,
    branches: 1,
    hiddenStems: 2,
    generatesMe: '水',
    iGenerate: '火',
    controlsMe: '金',
    dayMasterLabel: '甲木',
    tenGodsRanked: [
      { tenGod: '比肩', score: 1.2 },
      { tenGod: '劫財', score: 2.4 },
    ],
    tenGodsMissing: ['傷官', '偏財', '正財', '七殺', '正官', '偏印', '正印', '食神'],
  }, percents);
  const god = buildTenGodClickReading({
    tenGod: '正官',
    score: 12,
    present: true,
    relatedElements: ['金'],
    dayMasterLabel: '甲木',
  });
  const printGuide = buildTenGodPrintGuide({
    dayMasterLabel: '甲木',
    tenGodsRanked: [
      { tenGod: '正官', score: 2.4 },
      { tenGod: '比肩', score: 1.2 },
      { tenGod: '食神', score: 0.8 },
    ],
    tenGodsMissing: ['劫財', '傷官', '偏財', '正財', '七殺', '偏印', '正印'],
    elementByTenGod: { 正官: '金', 比肩: '木', 食神: '火' },
  });
  return [
    ...element.speech,
    ...element.facts,
    element.honesty,
    ...element.tenGodDetails.flatMap((detail) => [detail.heading, detail.speech]),
    ...god.speech,
    ...god.facts,
    god.honesty,
    printGuide.title,
    printGuide.lead,
    printGuide.missingLine,
    printGuide.sourceLine,
    ...printGuide.items.map((item) => `${item.heading} ${item.role}`),
    ...BAZI_TEN_GOD_ORDER.map((name) => tenGodPlain(name)),
    ...BAZI_TEN_GOD_ORDER.flatMap((name) => buildTenGodClickReading({
      tenGod: name,
      score: 1.2,
      present: true,
      relatedElements: ['金'],
      dayMasterLabel: '甲木',
    }).speech),
  ];
}
