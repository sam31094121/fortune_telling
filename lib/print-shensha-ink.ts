/**
 * 八字列印彩色客戶版字色對照（只供列印顯示，不改運算、不改網頁版）。
 *
 * 特星神煞來源：
 * 1. 既有傳統三分類 `SHENSHA_TRADITION`（吉神貴人／凶煞惡星／動態中性／特殊格局）。
 *    吉神貴人→金；凶煞、動態中性、特殊格局→紅。
 * 2. 業主 2026-12-29 指定：桃花、外桃花→金；羊刃、血刃、災煞→紅。
 * 3. 傳統分類未列、但名稱屬公認吉神／貴人／德祿者補入金色；存疑一律紅。
 *
 * 十神、十二運：倉庫沒有吉凶分類表。列印方案採傳統四吉神／旺相四運為金，
 * 其餘為紅；偏財歸紅，待業主確認。不標 VERIFIED。不改神煞取法。
 *
 * 十二運下方歲數沒有好壞，一律金色，不跟同格十二運變色。
 * 「日主」不是十神，不在此上色。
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

/** 傳統四吉神。倉庫無十神吉凶表，此為列印方案，待業主確認。 */
const TEN_GOD_GOLD = new Set(['正官', '正財', '正印', '食神']);

/** 傳統偏凶或中性十神；偏財各派看法不一，方案先歸紅。 */
const TEN_GOD_RED = new Set(['七殺', '傷官', '劫財', '偏印', '比肩', '偏財']);

/** 傳統旺相四運。倉庫無十二運吉凶表，此為列印方案，待業主確認。 */
const TWELVE_STAGE_GOLD = new Set(['長生', '冠帶', '臨官', '帝旺']);

const TWELVE_STAGE_ALL = new Set([
  '長生', '沐浴', '冠帶', '臨官', '帝旺', '衰', '病', '死', '墓', '絕', '胎', '養',
]);

/**
 * 流年十二位名稱 → 既有神煞 id。
 * 太陽、太陰、死符在特星神煞規則表沒有對應 id，走存疑一律紅。
 */
const ANNUAL_TWELVE_ID: Record<string, string> = {
  太歲: 'taisui',
  喪門: 'sangmen',
  五鬼: 'wugui',
  歲破: 'suipo',
  龍德: 'longde',
  白虎: 'baihu',
  福德: 'fude',
  天狗: 'tiangou',
  病符: 'bingfu',
};

export function printShenShaInk(id: string): PrintShenShaInk {
  if (OWNER_RED.has(id)) return 'red';
  if (OWNER_GOLD.has(id)) return 'gold';
  const tradition = SHENSHA_TRADITION[id];
  if (tradition === '吉神貴人') return 'gold';
  if (tradition) return 'red';
  return EXTRA_AUSPICIOUS.has(id) ? 'gold' : 'red';
}

/** 日主、未定不是十神，回傳 null，呼叫端維持原色。 */
export function printTenGodInk(name: string): PrintShenShaInk | null {
  if (name === '日主' || name === '未定' || !name) return null;
  if (TEN_GOD_GOLD.has(name)) return 'gold';
  if (TEN_GOD_RED.has(name)) return 'red';
  return 'red';
}

/** 未知時辰的 UNKNOWN 不上色。 */
export function printTwelveStageInk(name: string): PrintShenShaInk | null {
  if (!TWELVE_STAGE_ALL.has(name)) return null;
  return TWELVE_STAGE_GOLD.has(name) ? 'gold' : 'red';
}

/** 歲數沒有好壞，一律金色。 */
export function printLifeStageAgeInk(): PrintShenShaInk {
  return 'gold';
}

export function printAnnualShenShaInk(name: string): PrintShenShaInk {
  const id = ANNUAL_TWELVE_ID[name];
  return id ? printShenShaInk(id) : 'red';
}
