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
};

export type TenGodReadingInput = {
  tenGod: string;
  score: number | null;
  present: boolean;
  relatedElements: string[];
  dayMasterLabel: string;
};

export type AsuraClickReading = {
  title: string;
  speech: string[];
  facts: string[];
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

const TEN_GOD_PLAIN: Record<string, string> = {
  比肩: '比肩是與日主同類、同氣的同伴力量，講的是自立、並肩與守住自己的位置。',
  劫財: '劫財是與日主同類而氣勢更爭的力量，講的是競爭、分奪與把資源抓回手中。',
  食神: '食神是日主所生、氣勢較緩的輸出，講的是才藝、口福與把本事穩穩做出來。',
  傷官: '傷官是日主所生、氣勢較銳的輸出，講的是表達、突破與不甘照舊章走。',
  偏財: '偏財是日主所剋、來得較活的財星，講的是機會財、流動資源與出手時機。',
  正財: '正財是日主所剋、來得較穩的財星，講的是本業收入、節用與把成果守成。',
  七殺: '七殺是剋制日主、氣勢較厲的官殺，講的是壓力、挑戰與把關口扛下來。',
  正官: '正官是剋制日主、氣勢較正的官星，講的是規矩、名分與把責任扛在肩上。',
  偏印: '偏印是生日主、氣勢較偏的印星，講的是獨門思路、吸收與另闢蹊徑。',
  正印: '正印是生日主、氣勢較正的印星，講的是庇蔭、學養與把根基養厚。',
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

export function buildFiveElementClickReading(input: FiveElementReadingInput, allPercents: number[]): AsuraClickReading {
  const tier = visualTierFromPercent(input.percent, allPercents);
  const tierLabel = visualTierLabel(tier);
  const percentText = input.percent == null ? '比例未提供' : `${input.percent}%`;
  const tenGods = input.tenGodLabels.length > 0 ? input.tenGodLabels.join('、') : '本盤此行未列出對應十神';
  const plain = ELEMENT_PLAIN[input.sourceLabel] ?? '這段沒有古籍原典記載，我不亂編。';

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

  assertSpeechClean([...speech, ...facts]);

  return {
    title: `【${input.displayLabel}】五行點閱`,
    speech,
    facts,
    sources: sourceCards(BAZI_SOURCES),
    honesty: `${ASURA_CARD_KNOWLEDGE_REGISTRY.bazi.honestyBoundary} ${BAZI_PAGE.heading}頁尾古籍來源與本卡同一套登記。`,
  };
}

export function buildTenGodClickReading(input: TenGodReadingInput): AsuraClickReading {
  const plain = TEN_GOD_PLAIN[input.tenGod] ?? '這段沒有古籍原典記載，我不亂編。';
  const presence = input.present
    ? `本盤十神分布列出「${input.tenGod}」，分數 ${input.score ?? '未提供'}。`
    : `本盤十神分布未把「${input.tenGod}」列為出現項，畫面仍保留銘牌，方便你對照十神全表。`;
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
    sources: sourceCards(BAZI_SOURCES),
    honesty: ASURA_CARD_KNOWLEDGE_REGISTRY.bazi.honestyBoundary,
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
  }, percents);
  const god = buildTenGodClickReading({
    tenGod: '正官',
    score: 12,
    present: true,
    relatedElements: ['金'],
    dayMasterLabel: '甲木',
  });
  return [...element.speech, ...element.facts, element.honesty, ...god.speech, ...god.facts, god.honesty];
}
