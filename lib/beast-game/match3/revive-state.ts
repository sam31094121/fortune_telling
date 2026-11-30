/** 敗部復活次數（前後端共用的小模組；不含結算邏輯，前端只拿來顯示剩餘次數）。 */
import policy from '../../../docs/技能戰鬥檔案/寶珠阿修羅/全滅復活.json';
export const REVIVE_CAP: number = policy.cap;
export interface ReviveState { version: 1; used: number }
export function readReviveState(value: unknown): ReviveState {
  if (value === undefined) return { version: 1, used: 0 }; // 舊戰局（上線前開的）沒有計數：視為尚未使用。
  const v = value as ReviveState;
  if (!v || typeof v !== 'object' || v.version !== 1 || !Number.isSafeInteger(v.used) || v.used < 0 || v.used > REVIVE_CAP) throw new Error('復活紀錄不完整');
  return { version: 1, used: v.used };
}
export function reviveLeft(value: unknown): number {
  try { return Math.max(0, REVIVE_CAP - readReviveState(value).used); } catch { return 0; }
}
