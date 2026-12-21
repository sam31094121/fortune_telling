/**
 * 二十五宮格結果頁的展示用常數（2026-12-17 高端視覺重做）：生命三密碼與宮格連動亮格的格位、五個收合區塊的一行預覽。
 * 只是畫面文字與格位對照，不含任何公式；格位依技能檔的定義：投胎出生密碼＝第一排五格、終身幸運密碼＝第 5 格、影響生命密碼＝共同總和（亮刻度尺）。
 */
export type CodeFocus = 'birth' | 'life' | 'lucky';

export const CODE_FOCUS_CELLS: Readonly<Record<CodeFocus, readonly number[]>> = {
  birth: [1, 2, 3, 4, 5],
  life: [],
  lucky: [5],
};

export const CODE_FOCUS_LABEL: Readonly<Record<CodeFocus, string>> = {
  birth: '投胎出生密碼・第一排五格',
  life: '影響生命密碼・刻度尺',
  lucky: '終身幸運密碼・第 5 格',
};

export const CODE_FOCUS_ACTION: Readonly<Record<CodeFocus, string>> = {
  birth: '在宮格亮出這五格',
  life: '亮出刻度尺',
  lucky: '亮出第 5 格',
};

export const ZONE_PREVIEWS = {
  cycle: '木火土金水相生一圈：每一行的生命階段與下一步',
  cross: '12 條線加總、中央第 13 格、同數位置與生剋統計',
  bazi: '四柱、大運、流年、格局與神煞（需要出生時辰）',
  teacher: '依宮格數字整理的分類解析，附可重算的數學事實',
  asura: '依你點的格子、數字或線，給出分層回應',
} as const;

/**
 * 1900–2027 年所有生日的共同總和極值：2026-12-17 用 lib/twenty-five-grid/engine.ts 的 generateTwentyFiveGrid 逐日跑完 46,751 天（全部通過驗算器）確認，
 * 最小 24（1900/01/01：19・00・01・01・3），最大 174（1997/12/31、1998/12/30、1999/12/29；例如 1999/12/29：19・99・12・29・15）。
 */
export const GRID25_SUM_MIN = 24;
export const GRID25_SUM_MAX = 174;
export const GRID25_SUM_TICKS = [24, 50, 100, 150, 174] as const;

/** 比例換算成 0～100（超出範圍就貼齊兩端）。 */
export function sumScalePercent(value: number): number {
  const p = ((value - GRID25_SUM_MIN) / (GRID25_SUM_MAX - GRID25_SUM_MIN)) * 100;
  return Math.max(0, Math.min(100, Number.isFinite(p) ? p : 0));
}

/** 第一排五格的來由（依序：第 1～5 格）。 */
export const FIRST_ROW_ORIGINS = ['西元前兩碼', '後兩碼', '月', '日', '位數和'] as const;
