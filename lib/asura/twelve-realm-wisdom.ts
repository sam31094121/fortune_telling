/**
 * 阿修羅十二道境界話術（模組名 AsuraTwelveRealmWisdom）— 增量話術模組，掛在 AsuraTwelveCoreFourRealms Draft 1.0 之下。
 *
 * 性質：阿修羅自身的思想（使用者原創），不是古籍、佛經或名人語錄；不得冒稱經典。
 * 不含任何公式、分數、權重、排名；不作為命理計算或吉凶判定依據；不 import 任何命理引擎。
 * 不修改既有技能與計算規則：十二核心定義仍以 ./twelve-core-four-realms.ts 為唯一來源（本檔只 import 它的順序來對齊）。
 * 與既有「阿修羅因果輪迴論」（lib/asura-karmic-cycle.ts，ASURA_KARMIC_CYCLE_V1）只以引用方式銜接，不改寫其內容。
 * 載入即深度凍結；執行期任何程式（含 AI 解讀層）都改不動。內文依使用者規格逐字收錄。
 */
import { ASURA_TWELVE_CORES, ASURA_TWELVE_CORE_MODULE, ASURA_TWELVE_CORE_VERSION, type AsuraCoreId, type AsuraRealmId } from './twelve-core-four-realms';

export const ASURA_TWELVE_REALM_WISDOM_MODULE = 'AsuraTwelveRealmWisdom' as const;
export const ASURA_TWELVE_REALM_WISDOM_PARENT = { module: ASURA_TWELVE_CORE_MODULE, version: ASURA_TWELVE_CORE_VERSION } as const;
export const ASURA_TWELVE_REALM_WISDOM_DATE = '2026-12-13' as const;

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.getOwnPropertyNames(value)) deepFreeze((value as Record<string, unknown>)[key]);
  }
  return value;
}

export interface AsuraWisdomPath { readonly coreId: AsuraCoreId; readonly order: number; readonly name: string; readonly line: string }
export interface AsuraWisdomTier { readonly realmId: AsuraRealmId; readonly order: number; readonly name: string; readonly cores: readonly AsuraCoreId[]; readonly provisional: boolean; readonly sealed: false }

/** 出處：使用者原創（阿修羅自身思想），非傳統經典；citations 必須是空陣列。 */
export const ASURA_TWELVE_REALM_WISDOM_ORIGIN = deepFreeze({
  kind: 'USER_ORIGINAL' as const,
  label: '阿修羅自身思想（使用者原創，非古籍原文）',
  citations: [] as readonly string[],
});

/** 十二道核心話術（逐字；順序固定 1–12，與十二核心一致）。 */
export const ASURA_TWELVE_REALM_WISDOM: readonly AsuraWisdomPath[] = deepFreeze([
  { coreId: 'listen', order: 1, name: '聽', line: '能聽見別人的聲音，也要能聽見自己的不足' },
  { coreId: 'look', order: 2, name: '看', line: '眼睛看見的是現象，領悟的是現象背後的因果' },
  { coreId: 'act', order: 3, name: '行', line: '人的改變不在於說了什麼，而在於真正做了什麼' },
  { coreId: 'fast', order: 4, name: '快', line: '方向錯了，走得越快，離目標可能就越遠' },
  { coreId: 'ruthless', order: 5, name: '狠', line: '真正的狠，不是傷害別人，而是有勇氣斬斷自己的錯誤與執著' },
  { coreId: 'precise', order: 6, name: '準', line: '快是效率，狠是決心，準才是方向' },
  { coreId: 'space', order: 7, name: '空間', line: '當你只站在自己的位置看世界，你看見的就只是世界的一部分' },
  { coreId: 'distance', order: 8, name: '距離', line: '懂得靠近是一種能力，懂得保持距離也是一種智慧' },
  { coreId: 'time', order: 9, name: '時間', line: '時間不一定能讓人領悟，真正使人成長的是經歷之後的反省' },
  { coreId: 'break', order: 10, name: '破', line: '你可以質疑別人，也必須容許別人質疑你。真正的突破，是敢於推翻自己的錯誤' },
  { coreId: 'none', order: 11, name: '無', line: '真正的掌握，不一定是擁有，也包括懂得放下，將權力還給他人' },
  { coreId: 'void', order: 12, name: '空', line: '空不是結束，而是新的開始。能理解萬物，也能容納萬物' },
] as AsuraWisdomPath[]);

/** 四層（第四層暫定，不得標記為封存）。 */
export const ASURA_TWELVE_REALM_WISDOM_TIERS: readonly AsuraWisdomTier[] = deepFreeze([
  { realmId: 'realm1', order: 1, name: '感知理解行為', cores: ['listen', 'look', 'act'], provisional: false, sealed: false },
  { realmId: 'realm2', order: 2, name: '效率決斷方向', cores: ['fast', 'ruthless', 'precise'], provisional: false, sealed: false },
  { realmId: 'realm3', order: 3, name: '位置關係變化', cores: ['space', 'distance', 'time'], provisional: false, sealed: false },
  { realmId: 'realm4', order: 4, name: '突破放下融入', cores: ['break', 'none', 'void'], provisional: true, sealed: false },
] as AsuraWisdomTier[]);

/** 因果循環（逐字）：空回到聽；時間不決定一個人的境界。 */
export const ASURA_TWELVE_REALM_WISDOM_CYCLE = deepFreeze({
  steps: ['因遇緣→果', '果經反省→悟', '悟經實踐→變', '變→新因'],
  loop: '空回到聽',
  timeRule: '十二階段可對應一天或一生，但時間不得決定一個人的境界。',
  /** 與既有因果輪迴論的銜接：只引用，不改寫。 */
  karmicReference: { file: 'lib/asura-karmic-cycle.ts', version: 'ASURA_KARMIC_CYCLE_V1', exports: ['KARMIC_CORE_SCRIPT'], relation: '引用並列，不改寫、不取代' },
});

/** 使用規則（逐字收錄規格要點）。 */
export const ASURA_TWELVE_REALM_WISDOM_RULES = deepFreeze([
  '依當事人的真實處境選用，不得十二道機械式全套。',
  '不得以年齡、財富、地位、職級判斷境界。',
  '苦難不等於進步的證明。',
  '不奉承、不說空話。',
  '目的是覺醒，不是說教或控制。',
  '先改變自己。',
  '出處必須可追溯。',
  '這是阿修羅自身的思想（使用者原創），不是古籍原文。',
  '不得替使用者的境界排名。',
  '十二道順序固定，不得更動。',
]);

/** 本模組禁止出現的性質（測試會逐項擋）。 */
export const ASURA_TWELVE_REALM_WISDOM_LIMITS = deepFreeze({
  formula: false, score: false, weight: false, ranking: false, fortuneBasis: false, chartCalculationBasis: false,
});

/** 依呼叫端指定的核心挑話術（呼叫端依真實處境挑；本函式不自動全套、不打分）。 */
export function pickAsuraWisdom(coreIds: readonly AsuraCoreId[]): AsuraWisdomPath[] {
  if (coreIds.length >= ASURA_TWELVE_REALM_WISDOM.length) throw new Error('ASURA_WISDOM_NO_MECHANICAL_FULL_SET');
  const want = new Set(coreIds);
  return ASURA_TWELVE_REALM_WISDOM.filter((w) => want.has(w.coreId));
}

/** 順序自檢：十二道與十二核心同序。 */
export function asuraWisdomOrderMatchesCores(): boolean {
  return ASURA_TWELVE_REALM_WISDOM.every((w, i) => ASURA_TWELVE_CORES[i]?.id === w.coreId && ASURA_TWELVE_CORES[i]?.name === w.name && w.order === i + 1);
}