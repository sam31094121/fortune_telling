/**
 * 畫面層的狀態判斷（純邏輯，方便測試）：ok／invalid（輸入有誤）／abnormal（計算異常，不顯示任何看似正常的宮格）。
 * 出生日期只在記憶體內處理：不記錄、不寫入儲存空間、不送出、不放進網址。
 */
import { TWENTY_FIVE_GRID_RANGE, assertVerifiedTwentyFiveGrid, generateTwentyFiveGrid, parseGridBirthDate, type TwentyFiveGridResult } from './engine';
import { computeTwentyFiveGridStatistics, type TwentyFiveGridStatistics } from './statistics';

export type GridView =
  | { state: 'ok'; result: TwentyFiveGridResult; stats: TwentyFiveGridStatistics }
  | { state: 'invalid'; message: string }
  | { state: 'abnormal'; message: '計算異常'; reasons: string[] };

export function buildGridView(date: string, generate: (d: string) => TwentyFiveGridResult = generateTwentyFiveGrid): GridView {
  if (!date) return { state: 'invalid', message: '請先選出生日期' };
  let iso = '';
  try { iso = parseGridBirthDate(date).iso; } catch { return { state: 'invalid', message: '日期不存在，請再確認' }; }
  if (iso < TWENTY_FIVE_GRID_RANGE.min || iso > TWENTY_FIVE_GRID_RANGE.max) return { state: 'invalid', message: '目前開放 1900–2099 年' };
  try {
    const result = generate(iso);
    assertVerifiedTwentyFiveGrid(result);
    return { state: 'ok', result, stats: computeTwentyFiveGridStatistics(result) };
  } catch (e) {
    const reasons = (e as { reasons?: string[] }).reasons;
    return { state: 'abnormal', message: '計算異常', reasons: Array.isArray(reasons) && reasons.length ? reasons : ['UNKNOWN_ERROR'] };
  }
}
