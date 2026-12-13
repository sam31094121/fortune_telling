/**
 * 二十五宮格 × 阿修羅十二核心・四重境界（Draft 1.0）接點：只新增，不改 asura.ts／asura-context.ts 既有輸出。
 * 只把已驗證的宮格結果交給十二核心解讀層；驗證沒過＝BLOCKED（不出解讀）。
 */
import type { TwentyFiveGridResult } from './engine';
import { buildAsuraTwelveCoreReading, type AsuraTwelveCoreInput, type AsuraTwelveCoreReading } from '../asura/twelve-core-reading';

export const TWELVE_CORE_PANEL_TITLE = '阿修羅十二核心・四重境界';

export function buildTwentyFiveGridTwelveCore(result: TwentyFiveGridResult, extra?: Omit<AsuraTwelveCoreInput, 'grid'>): AsuraTwelveCoreReading {
  return buildAsuraTwelveCoreReading({ ...(extra ?? {}), grid: result });
}
