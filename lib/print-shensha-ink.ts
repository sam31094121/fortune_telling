/**
 * 八字列印彩色客戶版「特星神煞」字色對照（只供列印顯示，不改運算、不改網頁版）。
 *
 * 來源：
 * 1. 既有傳統三分類 `SHENSHA_TRADITION`（吉神貴人／凶煞惡星／動態中性／特殊格局）。
 *    吉神貴人→金；凶煞、動態中性、特殊格局→紅。
 * 2. 業主 2026-12-29 指定：桃花、外桃花→金；羊刃、血刃、災煞→紅。
 * 3. 傳統分類未列、但名稱屬公認吉神／貴人／德祿者補入金色；存疑一律紅。
 *
 * 不標 VERIFIED。不改神煞取法。
 */
import { SHENSHA_TRADITION } from './iching-shensha-teacher-readings';

export type PrintShenShaInk = 'gold' | 'red';

/** 業主指定金色（覆蓋傳統「動態中性」）。 */
const OWNER_GOLD = new Set(['taohua', 'waiTaohua']);

/** 業主指定紅色。 */
const OWNER_RED = new Set(['yangren', 'xueren', 'zaisha']);

/**
 * 傳統分類未收錄、列印仍作吉神的項目。
 * 只收名稱屬貴人、天月德合、龍德、金匱、日德日貴、祿、秀靈、天喜福德者。
 */
const EXTRA_AUSPICIOUS = new Set([
  'tiandehe', 'yuedehe', 'longde', 'jinkui',
  'ride', 'rigui', 'anlu', 'gonglu',
  'liuxiu', 'shiling', 'tianxi', 'fude',
  'fuxing', 'taijiGuiren', 'tianguan', 'jiedu',
]);

export function printShenShaInk(id: string): PrintShenShaInk {
  if (OWNER_RED.has(id)) return 'red';
  if (OWNER_GOLD.has(id)) return 'gold';
  const tradition = SHENSHA_TRADITION[id];
  if (tradition === '吉神貴人') return 'gold';
  if (tradition) return 'red';
  return EXTRA_AUSPICIOUS.has(id) ? 'gold' : 'red';
}
