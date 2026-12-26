import { yearPillarOf } from './bazi/engine';

/** 業主 2026-12-26：預設跳過已屆年底的 2026，流年命宮最低從 2027 起算。 */
export const ZIWEI_FLOW_YEAR_LIFE_PALACE_FLOOR = 2027;
export const ZIWEI_FLOW_YEAR_UNAVAILABLE = '暫時無法取得';

export type ZiweiFlowYearPalaceInput = {
  key: string;
  name: string;
  earthlyBranch: string;
};

export type ZiweiFlowYearLifePalaceView = {
  status: 'READY' | 'UNAVAILABLE';
  year: number;
  ganZhi: string;
  earthlyBranch: string;
  palaceKey: string | null;
  natalPalaceName: string | null;
  badgeText: string;
  summaryText: string;
  unavailableText: typeof ZIWEI_FLOW_YEAR_UNAVAILABLE;
};

export function taipeiCalendarYear(now: Date = new Date()): number {
  return Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric' }).format(now));
}

/** 自動跟隨台北當前年，且最低為 2027；跨年後不必改碼。 */
export function defaultZiweiFlowYear(now: Date = new Date()): number {
  return Math.max(ZIWEI_FLOW_YEAR_LIFE_PALACE_FLOOR, taipeiCalendarYear(now));
}

function natalPalaceLabel(name: string): string {
  return name.endsWith('宮') ? name : `${name}宮`;
}

/**
 * 流年命宮＝該年流年地支所在宮。只讀既有十二宮地支與年柱公式，不改紫微排盤。
 * 本命宮名依該命盤即時對出，不寫死任何客戶。
 */
export function resolveZiweiFlowYearLifePalace(
  palaces: readonly ZiweiFlowYearPalaceInput[] | null | undefined,
  year: number = defaultZiweiFlowYear(),
): ZiweiFlowYearLifePalaceView {
  const pillar = yearPillarOf(year);
  const palace = palaces?.find((item) => item.earthlyBranch === pillar.branch);
  const badgeText = `${year} 流年命宮（${pillar.branch}）`;
  if (!palace) {
    return {
      status: 'UNAVAILABLE',
      year,
      ganZhi: pillar.ganZhi,
      earthlyBranch: pillar.branch,
      palaceKey: null,
      natalPalaceName: null,
      badgeText,
      summaryText: ZIWEI_FLOW_YEAR_UNAVAILABLE,
      unavailableText: ZIWEI_FLOW_YEAR_UNAVAILABLE,
    };
  }
  const natalPalaceName = natalPalaceLabel(palace.name);
  return {
    status: 'READY',
    year,
    ganZhi: pillar.ganZhi,
    earthlyBranch: pillar.branch,
    palaceKey: palace.key,
    natalPalaceName,
    badgeText,
    summaryText: `${year}${pillar.ganZhi}流年命宮：${pillar.branch}宮（對應本命${natalPalaceName}）`,
    unavailableText: ZIWEI_FLOW_YEAR_UNAVAILABLE,
  };
}

export function buildZiweiFlowYearLifePalace(
  palaces: readonly ZiweiFlowYearPalaceInput[] | null | undefined,
  options: { year?: number; now?: Date } = {},
): ZiweiFlowYearLifePalaceView {
  return resolveZiweiFlowYearLifePalace(palaces, options.year ?? defaultZiweiFlowYear(options.now));
}
