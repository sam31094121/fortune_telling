/**
 * ============================================================
 * 【天地人和 易經平台】Traditional Bazi Core V1
 * 傳統八字確定性排盤核心｜先算準 → 再驗證 → 再解盤
 * ============================================================
 *
 * 架構鐵律：
 * A. CALCULATION WORLD（本檔）＝確定性排盤，禁止 易經參與。
 * B. INTERPRETATION WORLD（易經老師層）＝只讀本檔已驗證結果。
 *
 * 曆法來源：lunar-typescript（確定性天文曆法庫）
 * - 年柱：立春實刻為界（yearBoundary = LI_CHUN）
 * - 月柱：十二節實刻為界（monthBoundary = JIE_QI）
 * - 日柱：確定性干支日演算法（lunar-typescript）
 * - 時柱：五鼠遁（日干起時）
 *
 * 缺時辰：PARTIAL_BAZI（只排年月日；時柱 UNKNOWN；
 *          依賴時柱／出生時刻的項目一律 NOT_CALCULATED，禁止補午時冒充）。
 */

import { Solar, LunarUtil } from 'lunar-typescript';

/** 袁樹珊1937〈推命宮法〉印44–46。只供已採用此版本的雙命盤適配；不改其他入口。 */
export function buildZhongQiMingGong(core: BaziProfessionalResult, traditionalHourOnly = core.timePrecision === 'TRADITIONAL_HOUR') {
  const source = '命理探原1937・卷上44–46頁・中氣進月';
  const version = 'MINGGONG_TANYUAN_1937_ZHONGQI_V1';
  if (core.pillars.hour === 'UNKNOWN') return { state: 'UNAVAILABLE' as const, candidates: [] as string[], text: '出生時辰未提供', source, version };
  const [date, clock] = core.calendar.normalizedDateTime.split(' ');
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = clock.split(':').map(Number);
  const at = (hour: number, minute: number, second: number) => {
    const solar = Solar.fromYmdHms(y, m, d, hour, minute, second), lunar = solar.getLunar(), chart = lunar.getEightChar();
    const monthMatch = LunarUtil.find(chart.getMonthZhi(), LunarUtil.MONTH_ZHI);
    const timeMatch = LunarUtil.find(chart.getTimeZhi(), LunarUtil.MONTH_ZHI);
    if (!monthMatch || !timeMatch) throw new Error('命宮月時資料未取得');
    const month = monthMatch.index, time = timeMatch.index;
    const term = ['雨水','春分','谷雨','小满','夏至','大暑','处暑','秋分','霜降','小雪','冬至','大寒'][month - 1];
    const boundary = lunar.getJieQiTable()[term];
    if (!boundary) throw new Error('命宮中氣資料未取得');
    const effectiveMonth = month + (solar.toYmdHms() >= boundary.toYmdHms() ? 1 : 0);
    const sum = effectiveMonth + time, offset = (sum >= 14 ? 26 : 14) - sum;
    let stem = (lunar.getYearGanIndexExact() + 1) * 2 + offset;
    while (stem > 10) stem -= 10;
    return LunarUtil.GAN[stem] + LunarUtil.MONTH_ZHI[offset];
  };
  // 子時沿現行已選早／晚段；不跨日期代填未知出生時間。
  const start = h === 0 ? 0 : h === 23 ? 23 : h % 2 === 0 ? h - 1 : h;
  const end = h === 0 ? 0 : h === 23 ? 23 : start + 1;
  const candidates = traditionalHourOnly
    ? [...new Set([at(start, 0, 0), at(end, 59, 59)])] : [at(h, min, 0)];
  return { state: candidates.length > 1 ? 'AMBIGUOUS' as const : 'READY' as const, candidates,
    text: candidates.length > 1 ? `${candidates.join('／')}（時辰跨中氣，待確切時間）` : candidates[0], source, version };
}

/** 現行本派參考方法；數值為產品校準，非原典定量公式。技能檔以回歸守門核對。 */
export const BAZI_STRENGTH_METHOD = {
  version: 'PARTY_SHARE_2026_11_26',
  weakMaximum: 0.42,
  strongMinimum: 0.52,
  /** 月令得令（旺）時的偏旺門檻：1972-06-24 18:00 紙本（丙日午月，占比 47.8%）判身強，校準於 2026-12-06。 */
  strongMinimumInSeason: 0.45,
  ratioPrecision: 1000,
} as const;

/** 起運年齡顯示到「天」：不足一天的時數滿 12 小時進一天（紙本 1974-06-28 男 10天22時＝11天；1972-06-24 6年3月8天6時＝8天，兩張紙本一致）。 */
export function roundStartAge(years: number, months: number, days: number, hours: number) {
  let d = days + (hours >= 12 ? 1 : 0), m = months, y = years;
  if (d >= 30) { d -= 30; m += 1; }
  if (m >= 12) { m -= 12; y += 1; }
  return { startAgeYears: y, startAgeMonths: m, startAgeDays: d };
}

/** 輸入為現行已取三位小數的同黨比例；不改動既有捨入及邊界語義。 */
export function classifyBaziPartyShare(partyShare: number, inSeason = false): 'STRONG' | 'WEAK' | 'BALANCED' {
  return partyShare >= (inSeason ? BAZI_STRENGTH_METHOD.strongMinimumInSeason : BAZI_STRENGTH_METHOD.strongMinimum) ? 'STRONG'
    : partyShare <= BAZI_STRENGTH_METHOD.weakMaximum ? 'WEAK' : 'BALANCED';
}

// ==================== 常量與規則版本 ====================

/** 節氣時刻來源；版本由 test:bazi-skill-file 對照實際安裝的套件版本。 */
export const BAZI_SOLAR_TERM_SOURCE = 'lunar-typescript@1.8.6';

/**
 * 本平台唯一的八字規則版本（BaziRuleSet）。核心的換界、藏干權重、旺衰門檻、起運算法都從這裡取值；
 * 要改規則只改這一處並換版本號。不同流派另有取法，這裡記的是本平台鎖定的一套，不宣稱唯一正統。
 */
export const BAZI_RULE_SET = Object.freeze({
  id: 'TW_TRADITIONAL_BAZI_V1',
  yearBoundary: { rule: 'LI_CHUN', note: '以立春交節時刻換年' },
  monthBoundary: { rule: 'JIE_QI', note: '以十二節交節時刻換月' },
  dayBoundary: { rule: 'DAY_UNCHANGED_TIME_NEXT', librarySect: 2, note: '晚子時日柱不換日，時干依次日起五鼠遁' },
  hourBoundary: { rule: 'DOUBLE_HOUR', representativeMinute: 30, ziEarly: '00:30', ziLate: '23:30', note: '時辰卡取起始小時的 30 分；子時分早晚由客戶選' },
  timezone: { default: 'Asia/Taipei', note: '預設台灣標準時間 UTC+8' },
  solarTimeCorrection: { default: 'STANDARD_TIME', optional: 'TRUE_SOLAR_TIME', note: '真太陽時須提供經度與 IANA 時區' },
  hiddenStemRules: { weights: { primary: 1.0, secondary: 0.5, tertiary: 0.3 }, monthMultiplier: 1.5 },
  tenGodRules: { reference: 'DAY_STEM', note: '以日干為日主，依五行生剋與陰陽同異' },
  strengthRules: BAZI_STRENGTH_METHOD,
  patternRules: { rule: 'EXPOSED_STEM', note: '透干取格：月令藏干透於年月時干者；多干並透時依柱位年、月、時取先者；時辰未知不計時干' },
  luckDirectionRules: { rule: 'YANG_MALE_YIN_FEMALE_FORWARD', note: '陽年男、陰年女順排，其餘逆排' },
  luckStartRules: { rule: 'THREE_DAYS_ONE_YEAR', librarySect: 2, note: '依出生到前後一個節的時間差換算起運' },
  annualRules: { boundary: 'LI_CHUN', note: '流年以立春為界' },
  shenShaRules: { version: 'DUAL_SHENSHA_REFERENCE_CHART_V6', module: 'lib/dual-chart-iching-shensha.ts', note: '特星神煞為獨立判定模組，輸入同一張已核對四柱' },
  solarTermSource: BAZI_SOLAR_TERM_SOURCE,
} as const);

export const BAZI_ENGINE = {
  name: 'TraditionalBaziCore',
  version: '1.2.0', // 神煞改採可追溯V5取法；亦更新專業結果識別，避免沿用旧版快取。
  ruleSet: BAZI_RULE_SET.id,
  yearBoundary: BAZI_RULE_SET.yearBoundary.rule,
  monthBoundary: BAZI_RULE_SET.monthBoundary.rule,
  lateZiRule: BAZI_RULE_SET.dayBoundary.rule, // 晚子時（23:00 後）：日柱不換日、時柱起子
  timeCorrectionMode: 'STANDARD_TIME', // 第一階段僅支援標準時，明確記錄、不偷偷假設
  hiddenStemWeights: 'PRIMARY_1.0_SECONDARY_0.5_TERTIARY_0.3',
  monthQiMultiplier: BAZI_RULE_SET.hiddenStemRules.monthMultiplier,
} as const;

export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;
export type Stem = (typeof STEMS)[number];
export type Branch = (typeof BRANCHES)[number];
export type Element = '木' | '火' | '土' | '金' | '水';
export type YinYang = '陽' | '陰';

export const STEM_ELEMENT: Record<Stem, Element> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
export const STEM_YINYANG: Record<Stem, YinYang> = {
  甲: '陽', 乙: '陰', 丙: '陽', 丁: '陰', 戊: '陽', 己: '陰', 庚: '陽', 辛: '陰', 壬: '陽', 癸: '陰',
};
export const BRANCH_ELEMENT: Record<Branch, Element> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};
export const BRANCH_YINYANG: Record<Branch, YinYang> = {
  子: '陽', 丑: '陰', 寅: '陽', 卯: '陰', 辰: '陽', 巳: '陰', 午: '陽', 未: '陰', 申: '陽', 酉: '陰', 戌: '陽', 亥: '陰',
};

/** 藏干唯一字典（HiddenStemDictionary｜固定資料表，禁止 易經生成） */
export const HIDDEN_STEM_DICTIONARY: Record<Branch, { primary: Stem; secondary?: Stem; tertiary?: Stem }> = {
  子: { primary: '癸' },
  丑: { primary: '己', secondary: '癸', tertiary: '辛' },
  寅: { primary: '甲', secondary: '丙', tertiary: '戊' },
  卯: { primary: '乙' },
  辰: { primary: '戊', secondary: '乙', tertiary: '癸' },
  巳: { primary: '丙', secondary: '庚', tertiary: '戊' },
  午: { primary: '丁', secondary: '己' },
  未: { primary: '己', secondary: '丁', tertiary: '乙' },
  申: { primary: '庚', secondary: '壬', tertiary: '戊' },
  酉: { primary: '辛' },
  戌: { primary: '戊', secondary: '辛', tertiary: '丁' },
  亥: { primary: '壬', secondary: '甲' },
};

const GENERATES: Record<Element, Element> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const CONTROLS: Record<Element, Element> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

export type TenGod = '比肩' | '劫財' | '食神' | '傷官' | '偏財' | '正財' | '七殺' | '正官' | '偏印' | '正印';

// ==================== 輸入模型 ====================

export type BaziTimePrecision = 'EXACT_TIME' | 'TRADITIONAL_HOUR' | 'UNKNOWN_TIME';
export type BaziChartMode = 'FULL_BAZI' | 'PARTIAL_BAZI';

export interface BaziBirthInput {
  name?: string;
  gender: 'male' | 'female';
  /** YYYY-M-D（calendarType 決定國曆或農曆） */
  birthDate: string;
  birthTimeKnown: boolean;
  /** HH:mm（EXACT_TIME 時使用） */
  birthTime?: string;
  /** 傳統時辰地支（TRADITIONAL_HOUR 時使用，例如「酉」） */
  traditionalHour?: Branch;
  birthCountry?: string;
  birthCity?: string;
  timezone?: string;
  calendarType?: 'SOLAR' | 'LUNAR';
  isLeapMonth?: boolean;
  /** 時間校正方式；預設 STANDARD_TIME（輸入的鐘錶時間即排盤時間，不偷偷校正）。TRUE_SOLAR_TIME 必須同時給 longitude 與 IANA timezone。 */
  timeCorrection?: 'STANDARD_TIME' | 'TRUE_SOLAR_TIME';
  /** 出生地經度（東經為正）；只在 TRUE_SOLAR_TIME 使用。 */
  longitude?: number;
  /** 流年起算的參考日期 YYYY-M-D；未給則用今天。相同輸入加相同參考日期，結果必須完全一致。 */
  referenceDate?: string;
}

// ==================== 輸出模型 ====================

export interface BaziHiddenStemItem { stem: Stem; element: Element; tenGod: TenGod; weight: number; tier: 'primary' | 'secondary' | 'tertiary' }
export interface BaziPillarModel {
  key: 'YEAR' | 'MONTH' | 'DAY' | 'HOUR';
  heavenlyStem: Stem;
  earthlyBranch: Branch;
  ganZhi: string;
  hiddenStems: BaziHiddenStemItem[];
  tenGodStem: TenGod | 'DAY_MASTER';
  element: Element;
  branchElement: Element;
  yinYang: YinYang;
}
export interface BaziInteraction {
  participants: string[];
  interactionType: string;
  sourceRule: string;
  affectedPillars: string[];
}
export interface BaziDaYunStep {
  index: number;
  ganZhi: string;
  startAge: number;
  endAge: number;
  startYear: number;
  stemTenGod: TenGod | null;
}
export interface BaziAnnualLuckItem { year: number; ganZhi: string; stemTenGod: TenGod; branch: Branch }
export interface BaziShenShaItem {
  id: string; name: string; rule: string; evidence: string; ruleVersion: string;
  source: { sourceId: string; title: string; printedPage: string; url: string };
}

export interface BaziTimeCorrectionRecord {
  mode: 'STANDARD_TIME' | 'TRUE_SOLAR_TIME';
  /** APPLIED＝已校正；NOT_REQUESTED＝未要求；NOT_APPLIED＝要求了但時間精度不足（不補午時、不假裝校正）。 */
  status: 'APPLIED' | 'NOT_REQUESTED' | 'NOT_APPLIED';
  reason: string;
  clockDateTime: string;
  correctedDateTime: string;
  appliedMinutes: number;
  dstMinutes: number;
  longitudeMinutes: number;
  equationOfTimeMinutes: number;
  longitude: number | null;
  timezone: string | null;
}

/** 每次運算的紀錄（規格第六章）：analysisId 由輸入＋引擎＋規則版本決定（相同輸入必得相同 id），核心的 verifiedAt 恆為 null（保持可重現）；由 API 層用 stampVerifiedAt 蓋章，且只有通過驗證閘門才蓋。 */
export interface BaziAnalysisRecord {
  analysisId: string;
  engineVersion: string;
  ruleSetVersion: string;
  inputPrecision: BaziTimePrecision;
  verifiedAt: string | null;
  status: 'VERIFIED' | 'NOT_VERIFIED';
  /** 節氣時刻來源（套件與版本）。 */
  solarTermSource: string;
  /** 本次排月柱所依據的「節」交接時刻。 */
  solarTermTimestamp: string;
  /** 排盤所用時間基準：未做真太陽時校正時，一律視輸入為台灣標準時。 */
  timezone: string;
  yearBoundaryRule: string;
  dayBoundaryRule: string;
  timeCorrectionMode: string;
}

export interface BaziProfessionalResult {
  engine: { name: string; version: string; ruleSet: string; yearBoundary: string; monthBoundary: string; lateZiRule: string; timeCorrectionMode: string };
  chartMode: BaziChartMode;
  timePrecision: BaziTimePrecision;
  input: BaziBirthInput;
  calendar: {
    normalizedDateTime: string;
    solarDate: string;
    lunarDate: string;
    timezone: string;
    solarTerm: string;
    solarTermTime: string;
    yearBoundaryRule: string;
    /** 時間校正紀錄：實際用哪個時間排盤、為什麼。 */
    timeCorrection: BaziTimeCorrectionRecord;
  };
  pillars: {
    year: BaziPillarModel;
    month: BaziPillarModel;
    day: BaziPillarModel;
    hour: BaziPillarModel | 'UNKNOWN';
  };
  dayMaster: { stem: Stem; element: Element; yinYang: YinYang };
  fiveElements: {
    rawCount: Record<Element, number>;
    weightedStrength: Record<Element, number>;
    weightRule: string;
  };
  seasonalStrength: {
    monthQi: Element;
    lifeStage: '旺' | '相' | '休' | '囚' | '死';
    seasonalSignals: string[];
    supportSignals: string[];
    drainSignals: string[];
    controlSignals: string[];
    tendency: 'STRONG' | 'WEAK' | 'BALANCED';
    score: number;
    /** 同黨（比劫＋印）占五行加權總量的比例（含全部藏干與月令加權）；旺衰以此判定 */
    partyShare: number;
  };
  interactions: BaziInteraction[];
  /** 空亡（旬空）：年柱旬空 + 日柱旬空 */
  kongWang: { yearXunKong: string; dayXunKong: string };
  /** 命宮／身宮（依月支+時支確定性推得；未知時辰 → NOT_CALCULATED） */
  mingGong: string | 'NOT_CALCULATED';
  shenGong: string | 'NOT_CALCULATED';
  /** 胎元（月柱干進一支進三）／胎息（日柱干支之合） */
  taiYuan: string;
  taiXi: string;
  /** 十二長生（各柱地勢）；未知時辰時 hour = UNKNOWN */
  twelveStages: { year: string; month: string; day: string; hour: string | 'UNKNOWN' };
  daYun: BaziDaYunStep[] | 'NOT_CALCULATED';
  daYunMeta: { direction: 'FORWARD' | 'BACKWARD'; startAgeYears: number; startAgeMonths: number; startAgeDays: number } | 'NOT_CALCULATED';
  annualLuck: BaziAnnualLuckItem[];
  /** 流年取法紀錄：以立春為界、起算年與參考日期。 */
  annualLuckMeta: { boundary: 'LI_CHUN'; referenceDate: string; startYear: number };
  record: BaziAnalysisRecord;
  shenSha: BaziShenShaItem[] | 'NOT_CALCULATED_FOR_HOUR_ITEMS';
  verification: {
    calendarVerified: boolean;
    pillarsVerified: boolean;
    tenGodsVerified: boolean;
    luckCyclesVerified: boolean;
    readyForInterpretation: boolean;
    issues: string[];
  };
}

// ==================== TenGodEngine（禁止 易經判十神） ====================

export function calculateTenGod(dayMaster: Stem, target: Stem): TenGod {
  const dmElement = STEM_ELEMENT[dayMaster];
  const tElement = STEM_ELEMENT[target];
  const samePolarity = STEM_YINYANG[dayMaster] === STEM_YINYANG[target];
  if (tElement === dmElement) return samePolarity ? '比肩' : '劫財';
  if (GENERATES[dmElement] === tElement) return samePolarity ? '食神' : '傷官';
  if (CONTROLS[dmElement] === tElement) return samePolarity ? '偏財' : '正財';
  if (CONTROLS[tElement] === dmElement) return samePolarity ? '七殺' : '正官';
  return samePolarity ? '偏印' : '正印'; // tElement 生 dmElement
}

// ==================== 時辰處理 ====================

const BRANCH_HOUR_START: Record<Branch, number> = {
  子: 23, 丑: 1, 寅: 3, 卯: 5, 辰: 7, 巳: 9, 午: 11, 未: 13, 申: 15, 酉: 17, 戌: 19, 亥: 21,
};

/**
 * 時辰卡的代表時刻（全系統唯一一張表）：各時辰起始小時的 30 分；子時跨午夜，
 * 晚子時 23:30、早子時 00:30。表單、排盤、起運一律用同一個時刻，同一個選擇不會有兩種起運。
 */
export function representativeHourTime(branch: Branch, zi: 'EARLY' | 'LATE' = 'EARLY'): string {
  const { ziEarly, ziLate, representativeMinute } = BAZI_RULE_SET.hourBoundary;
  if (branch === '子') return zi === 'LATE' ? ziLate : ziEarly;
  return `${String(BRANCH_HOUR_START[branch]).padStart(2, '0')}:${representativeMinute}`;
}

/** 某個鐘錶時間是否落在該時辰內。 */
export function timeInHourBranch(time: string | undefined, branch: Branch): boolean {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time ?? '');
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return false;
  return BRANCHES[Math.floor((Number(m[1]) + 1) / 2) % 12] === branch;
}

function resolveTimePrecision(input: BaziBirthInput): BaziTimePrecision {
  if (!input.birthTimeKnown) return 'UNKNOWN_TIME';
  const branch = input.traditionalHour && BRANCHES.includes(input.traditionalHour) ? input.traditionalHour : undefined;
  if (input.birthTime && /^\d{1,2}:\d{2}$/.test(input.birthTime)) {
    // 選了時辰卡、帶的又是代表時刻（含早／晚子時）：仍屬「只知道時辰」，不冒充精確分鐘。
    const isCardTime = branch !== undefined && timeInHourBranch(input.birthTime, branch) && input.birthTime.endsWith(':30');
    return isCardTime ? 'TRADITIONAL_HOUR' : 'EXACT_TIME';
  }
  if (branch) return 'TRADITIONAL_HOUR';
  return 'UNKNOWN_TIME';
}

/** TRADITIONAL_HOUR：取時辰「中點」僅供曆法計算定位（時柱地支本身由時辰直接決定，不受此影響） */

// ==================== 主入口：createBaziCore ====================

/** 內容雜湊（cyrb53，非安全用途）：相同輸入＋引擎＋規則版本 → 相同 analysisId；不含姓名與出生資料原文。 */
function analysisIdOf(input: BaziBirthInput, mode: string): string {
  const text = JSON.stringify([BAZI_ENGINE.version, BAZI_ENGINE.ruleSet, mode, input.gender, input.birthDate, input.birthTimeKnown, input.birthTime ?? null, input.traditionalHour ?? null, input.calendarType ?? 'SOLAR', input.isLeapMonth ?? false, input.longitude ?? null, input.timezone ?? null, input.referenceDate ?? null]);
  let h1 = 0xdeadbeef; let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 'bz-' + (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

/** IANA 時區在某個「鐘錶時間」的總偏移（分鐘，含當時夏令）。用 Intl 歷史時區資料，台灣 1974–75、1979 夏令等都會自動反映。 */
function zoneOffsetMinutes(timeZone: string, y: number, m: number, d: number, hh: number, mm: number): number {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const offsetAt = (utcMs: number): number => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(utcMs)).map((x) => [x.type, Number(x.value)])) as Record<string, number>;
    return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - utcMs) / 60000);
  };
  const naive = Date.UTC(y, m - 1, d, hh, mm, 0);
  let off = offsetAt(naive);
  off = offsetAt(naive - off * 60000); // 第二次迭代：跨夏令邊界時以實際偏移重算
  return off;
}

/** 均時差（分鐘，Spencer 1971 近似，誤差約 ±0.5 分）。 */
function equationOfTimeMinutes(y: number, m: number, d: number): number {
  const doy = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000) + 1;
  const g = (2 * Math.PI / 365) * (doy - 1);
  return 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
}

// ==================== 流年（全系統唯一公式） ====================

/** 某「流年年份」的干支（該年立春起算；西元 4 年為甲子年）。 */
export function yearPillarOf(year: number): { stem: Stem; branch: Branch; ganZhi: string } {
  const stem = STEMS[(((year - 4) % 10) + 10) % 10];
  const branch = BRANCHES[(((year - 4) % 12) + 12) % 12];
  return { stem, branch, ganZhi: `${stem}${branch}` };
}

/** 某國曆日期屬於哪一個流年：以立春為界，立春前仍屬上一年。 */
export function flowYearAt(y: number, m: number, d: number): number {
  const ganZhi = Solar.fromYmdHms(y, m, d, 12, 0, 0).getLunar().getEightChar().getYear();
  return ganZhi === yearPillarOf(y).ganZhi ? y : y - 1;
}

/** 連續流年表：干支、天干十神、地支本氣十神。 */
export function flowYears(dayMaster: Stem, startYear: number, count: number) {
  return Array.from({ length: count }, (_, index) => {
    const year = startYear + index;
    const { stem, branch, ganZhi } = yearPillarOf(year);
    return { year, stem, branch, ganZhi, stemTenGod: calculateTenGod(dayMaster, stem), branchTenGod: calculateTenGod(dayMaster, HIDDEN_STEM_DICTIONARY[branch].primary) };
  });
}

/** 國曆日期是否真的存在（含閏年）。 */
function isRealSolarDate(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1) return false;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  return d <= days;
}

export function createBaziCore(input: BaziBirthInput): BaziProfessionalResult {
  const issues: string[] = [];
  const timePrecision = resolveTimePrecision(input);
  const chartMode: BaziChartMode = timePrecision === 'UNKNOWN_TIME' ? 'PARTIAL_BAZI' : 'FULL_BAZI';

  // ---- 1. 時間標準化 ----
  const dateMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(input.birthDate.trim());
  if (!dateMatch) throw new Error('BAZI_INPUT_INVALID_DATE: birthDate 必須為 YYYY-M-D');
  const [y, m, d] = [Number(dateMatch[1]), Number(dateMatch[2]), Number(dateMatch[3])];
  // 國曆日期必須真的存在（2023-02-30 不得被曆法套件悄悄順延成另一天排出命盤）；農曆在下方轉換時由套件擋下。
  if ((input.calendarType ?? 'SOLAR') !== 'LUNAR' && !isRealSolarDate(y, m, d)) throw new Error(`BAZI_INPUT_INVALID_DATE: ${y}-${m}-${d} 不是存在的國曆日期`);

  let hour = 12; let minute = 0; // 僅 UNKNOWN_TIME 使用正午定位「日期」層級曆法，時柱不排
  if (timePrecision === 'EXACT_TIME') {
    const [hh, mm] = input.birthTime!.split(':').map(Number);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) throw new Error('BAZI_INPUT_INVALID_TIME');
    hour = hh; minute = mm;
  } else if (timePrecision === 'TRADITIONAL_HOUR') {
    const branch = input.traditionalHour!;
    // 子時沒說早晚時，以早子時排並在 issues 明確標示，不默默代選。
    if (branch === '子' && !timeInHourBranch(input.birthTime, branch)) issues.push('ZI_SEGMENT_UNSPECIFIED');
    const clock = timeInHourBranch(input.birthTime, branch) ? input.birthTime! : representativeHourTime(branch);
    [hour, minute] = clock.split(':').map(Number);
  }

  // ---- 2. 曆法轉換（SOLAR / LUNAR）----
  let solar: ReturnType<typeof Solar.fromYmdHms>;
  if ((input.calendarType ?? 'SOLAR') === 'LUNAR') {
    // 農曆輸入 → 轉國曆（lunar-typescript Lunar.fromYmdHms 閏月以負月表示）
    const lunarMonth = input.isLeapMonth ? -m : m;
    const { Lunar } = require('lunar-typescript');
    let lunarObj;
    try { lunarObj = Lunar.fromYmdHms(y, lunarMonth, d, hour, minute, 0); }
    catch (e) { throw new Error(`BAZI_INPUT_INVALID_DATE: 農曆 ${y}年${input.isLeapMonth ? '閏' : ''}${m}月${d}日 不存在（${e instanceof Error ? e.message : String(e)}）`); }
    solar = lunarObj.getSolar();
  } else {
    solar = Solar.fromYmdHms(y, m, d, hour, minute, 0);
  }
  const clockDateTime = solar.toYmdHms();
  const noCorrection = (status: 'NOT_REQUESTED' | 'NOT_APPLIED', reason: string): BaziTimeCorrectionRecord => ({
    mode: input.timeCorrection ?? 'STANDARD_TIME', status, reason, clockDateTime, correctedDateTime: clockDateTime,
    appliedMinutes: 0, dstMinutes: 0, longitudeMinutes: 0, equationOfTimeMinutes: 0, longitude: input.longitude ?? null, timezone: input.timezone ?? null,
  });
  let timeCorrection: BaziTimeCorrectionRecord = noCorrection('NOT_REQUESTED', '採標準時間：輸入的鐘錶時間即排盤時間，未做任何校正。');
  if (input.timeCorrection === 'TRUE_SOLAR_TIME') {
    if (timePrecision !== 'EXACT_TIME') {
      timeCorrection = noCorrection('NOT_APPLIED', '真太陽時需要精確到分的出生時間；時辰或未知時間不校正，也不自動補時。');
    } else {
      if (typeof input.longitude !== 'number' || !Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180) throw new Error('BAZI_INPUT_INVALID_TIMECORRECTION: 真太陽時必須提供 -180 到 180 的出生地經度');
      if (!input.timezone || !/^[A-Za-z_]+\/[A-Za-z_\/+-]+$/.test(input.timezone)) throw new Error('BAZI_INPUT_INVALID_TIMECORRECTION: 真太陽時必須提供 IANA 時區（例如 Asia/Taipei）');
      const cy = solar.getYear(); const cm = solar.getMonth(); const cd = solar.getDay();
      let total: number; let std: number;
      try {
        total = zoneOffsetMinutes(input.timezone, cy, cm, cd, solar.getHour(), solar.getMinute());
        std = Math.min(zoneOffsetMinutes(input.timezone, cy, 1, 1, 12, 0), zoneOffsetMinutes(input.timezone, cy, 7, 1, 12, 0));
      } catch { throw new Error('BAZI_INPUT_INVALID_TIMECORRECTION: 不認得的時區 ' + input.timezone); }
      const dst = total - std; // 夏令時間分鐘數（無夏令為 0）
      const lonMin = input.longitude * 4 - std; // 與標準子午線的經度差（每度 4 分鐘）
      const eot = equationOfTimeMinutes(cy, cm, cd);
      const applied = Math.round(lonMin - dst + eot);
      const shifted = new Date(Date.UTC(cy, cm - 1, cd, solar.getHour(), solar.getMinute(), 0) + applied * 60000);
      solar = Solar.fromYmdHms(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate(), shifted.getUTCHours(), shifted.getUTCMinutes(), 0);
      timeCorrection = {
        mode: 'TRUE_SOLAR_TIME', status: 'APPLIED', clockDateTime, correctedDateTime: solar.toYmdHms(), appliedMinutes: applied, dstMinutes: dst,
        longitudeMinutes: Math.round(lonMin * 100) / 100, equationOfTimeMinutes: Math.round(eot * 100) / 100, longitude: input.longitude, timezone: input.timezone,
        reason: `真太陽時＝鐘錶時間 − 夏令 ${dst} 分 + 經度差 ${Math.round(lonMin * 100) / 100} 分 + 均時差 ${Math.round(eot * 100) / 100} 分`,
      };
    }
  }
  const lunar = solar.getLunar();
  const eightChar = lunar.getEightChar();
  eightChar.setSect(BAZI_RULE_SET.dayBoundary.librarySect); // 晚子時日柱不換日（規則版本已記錄於 BAZI_ENGINE.lateZiRule）

  // ---- 3. 節氣（確定性曆法取得，禁止 易經推測）----
  let solarTerm = ''; let solarTermTime = '';
  try {
    const prevJie = lunar.getPrevJie(true);
    solarTerm = prevJie.getName();
    solarTermTime = prevJie.getSolar().toYmdHms();
  } catch { issues.push('SOLAR_TERM_LOOKUP_FAILED'); }

  // ---- 4. 四柱排定 ----
  const yearGZ = eightChar.getYear();
  const monthGZ = eightChar.getMonth();
  const dayGZ = eightChar.getDay();
  const hourGZ = eightChar.getTime();

  const splitGZ = (gz: string): { stem: Stem; branch: Branch } => {
    const stem = gz[0] as Stem; const branch = gz[1] as Branch;
    if (!STEMS.includes(stem) || !BRANCHES.includes(branch)) throw new Error(`BAZI_PILLAR_INVALID: ${gz}`);
    return { stem, branch };
  };

  const dayParts = splitGZ(dayGZ);
  const dayMasterStem = dayParts.stem;

  const buildPillar = (key: BaziPillarModel['key'], gz: string): BaziPillarModel => {
    const { stem, branch } = splitGZ(gz);
    const dict = HIDDEN_STEM_DICTIONARY[branch];
    const hiddenStems: BaziHiddenStemItem[] = [];
    const pushHidden = (s: Stem | undefined, tier: BaziHiddenStemItem['tier'], weight: number) => {
      if (!s) return;
      hiddenStems.push({ stem: s, element: STEM_ELEMENT[s], tenGod: calculateTenGod(dayMasterStem, s), weight, tier });
    };
    const { weights } = BAZI_RULE_SET.hiddenStemRules;
    pushHidden(dict.primary, 'primary', weights.primary);
    pushHidden(dict.secondary, 'secondary', weights.secondary);
    pushHidden(dict.tertiary, 'tertiary', weights.tertiary);
    return {
      key,
      heavenlyStem: stem,
      earthlyBranch: branch,
      ganZhi: gz,
      hiddenStems,
      tenGodStem: key === 'DAY' ? 'DAY_MASTER' : calculateTenGod(dayMasterStem, stem),
      element: STEM_ELEMENT[stem],
      branchElement: BRANCH_ELEMENT[branch],
      yinYang: STEM_YINYANG[stem],
    };
  };

  const yearPillar = buildPillar('YEAR', yearGZ);
  const monthPillar = buildPillar('MONTH', monthGZ);
  const dayPillar = buildPillar('DAY', dayGZ);
  const hourPillar: BaziPillarModel | 'UNKNOWN' = chartMode === 'FULL_BAZI' ? buildPillar('HOUR', hourGZ) : 'UNKNOWN';

  const activePillars: BaziPillarModel[] = [yearPillar, monthPillar, dayPillar, ...(hourPillar !== 'UNKNOWN' ? [hourPillar] : [])];

  // ---- 5. 五行統計（RAW_COUNT + WEIGHTED_STRENGTH，字面數量不等同旺衰）----
  const rawCount: Record<Element, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  const weighted: Record<Element, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const p of activePillars) {
    rawCount[p.element] += 1;
    rawCount[p.branchElement] += 1;
    weighted[p.element] += 1.0;
    const monthBoost = p.key === 'MONTH' ? BAZI_ENGINE.monthQiMultiplier : 1.0;
    for (const h of p.hiddenStems) weighted[h.element] += h.weight * monthBoost;
  }
  for (const k of Object.keys(weighted) as Element[]) weighted[k] = Math.round(weighted[k] * 100) / 100;

  // ---- 6. SeasonalStrengthEngine（月令旺相休囚死＋得地得助訊號）----
  const dmElement = STEM_ELEMENT[dayMasterStem];
  const monthQi = STEM_ELEMENT[HIDDEN_STEM_DICTIONARY[monthPillar.earthlyBranch].primary];
  let lifeStage: '旺' | '相' | '休' | '囚' | '死';
  if (monthQi === dmElement) lifeStage = '旺';
  else if (GENERATES[monthQi] === dmElement) lifeStage = '相';
  else if (GENERATES[dmElement] === monthQi) lifeStage = '休';
  else if (CONTROLS[dmElement] === monthQi) lifeStage = '囚';
  else lifeStage = '死';

  const seasonalSignals = [`月令${monthPillar.earthlyBranch}（主氣${monthQi}），日主${dmElement}處「${lifeStage}」`];
  const supportSignals: string[] = [];
  const drainSignals: string[] = [];
  const controlSignals: string[] = [];
  for (const p of activePillars) {
    if (p.key !== 'DAY') {
      if (p.element === dmElement) supportSignals.push(`${p.key} 天干${p.heavenlyStem}比劫幫身`);
      else if (GENERATES[p.element] === dmElement) supportSignals.push(`${p.key} 天干${p.heavenlyStem}印星生身`);
      else if (GENERATES[dmElement] === p.element) drainSignals.push(`${p.key} 天干${p.heavenlyStem}食傷泄身`);
      else if (CONTROLS[dmElement] === p.element) drainSignals.push(`${p.key} 天干${p.heavenlyStem}財星耗身`);
      else controlSignals.push(`${p.key} 天干${p.heavenlyStem}官殺剋身`);
    }
    for (const h of p.hiddenStems) {
      if (h.element === dmElement && h.tier === 'primary') supportSignals.push(`${p.key} 支${p.earthlyBranch}藏${h.stem}為根（得地）`);
    }
  }
  const supportScore = (lifeStage === '旺' ? 30 : lifeStage === '相' ? 20 : lifeStage === '休' ? -8 : lifeStage === '囚' ? -16 : -24)
    + supportSignals.length * 9 - drainSignals.length * 7 - controlSignals.length * 9;
  // 旺衰（本派固定取法，業主定案 2026-11-26「同黨占比法」）：
  //   同黨＝比劫＋印星，異黨＝食傷＋財＋官殺；用上面 weighted（天干 1.0＋全部藏干權重，月令另加權）算同黨占比。
  //   門檻：≤42% 偏弱、≥52% 偏旺、其間中和。校準依據＝業主提供的兩張紙本（1974-06-28 男 占比 40.3% 偏弱；1987-08-12 女 占比 35.8% 身弱）都須判偏弱；
  //   3000 組隨機生辰（1940–2019、男女、全時辰）實測中位數 45.5%，此門檻約四成偏弱、三成偏旺、其餘中和。
  //   （同黨只占五行中的兩行，隨機命盤平均約 45%，所以門檻不能取 50%。）舊版只看天干與日主本氣根，漏掉月令與日支藏干裡的印星，同一張盤與他牌紙本「身弱」不一致。
  const sealElement = (Object.keys(GENERATES) as Element[]).find((el) => GENERATES[el] === dmElement) as Element;
  const weightedTotal = (Object.values(weighted) as number[]).reduce((a, b) => a + b, 0);
  const partyShare = weightedTotal > 0 ? Math.round(((weighted[dmElement] + weighted[sealElement]) / weightedTotal) * BAZI_STRENGTH_METHOD.ratioPrecision) / BAZI_STRENGTH_METHOD.ratioPrecision : 0.5;
  const tendency = classifyBaziPartyShare(partyShare, lifeStage === '旺');

  // ---- 7. StemBranchInteractionEngine ----
  const interactions = computeInteractions(activePillars);

  // ---- 8. DaYunEngine（順逆／性別／年陰陽／起運，由 lunar-typescript Yun 確定性計算）----
  let daYun: BaziDaYunStep[] | 'NOT_CALCULATED' = 'NOT_CALCULATED';
  let daYunMeta: BaziProfessionalResult['daYunMeta'] = 'NOT_CALCULATED';
  if (chartMode === 'FULL_BAZI') {
    const yun = eightChar.getYun(input.gender === 'male' ? 1 : 0, BAZI_RULE_SET.luckStartRules.librarySect);
    const steps: BaziDaYunStep[] = [];
    const arr = yun.getDaYun();
    for (let i = 1; i < Math.min(arr.length, 9); i++) { // index 0 為起運前
      const dy = arr[i];
      const gz = dy.getGanZhi();
      steps.push({
        index: i,
        ganZhi: gz,
        startAge: dy.getStartAge(),
        endAge: dy.getEndAge(),
        startYear: dy.getStartYear(),
        stemTenGod: gz ? calculateTenGod(dayMasterStem, gz[0] as Stem) : null,
      });
    }
    daYun = steps;
    daYunMeta = {
      direction: yun.isForward() ? 'FORWARD' : 'BACKWARD',
      ...roundStartAge(yun.getStartYear(), yun.getStartMonth(), yun.getStartDay(), yun.getStartHour()),
    };
  }

  // ---- 9. AnnualLuckEngine（流年干支＝確定性；ganzhi 以立春為界標註）----
  // 起算年以立春為界：參考日期在該年立春之前，流年還屬上一年。參考日期可由輸入指定，使結果可重現。
  const refMatch = input.referenceDate ? /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(input.referenceDate.trim()) : null;
  if (input.referenceDate && (!refMatch || !isRealSolarDate(Number(refMatch[1]), Number(refMatch[2]), Number(refMatch[3])))) throw new Error('BAZI_INPUT_INVALID_DATE: referenceDate 不是存在的國曆日期');
  const today = new Date();
  const [refY, refM, refD] = refMatch ? [Number(refMatch[1]), Number(refMatch[2]), Number(refMatch[3])] : [today.getFullYear(), today.getMonth() + 1, today.getDate()];
  const startYear = flowYearAt(refY, refM, refD);
  const referenceDate = `${refY}-${String(refM).padStart(2, '0')}-${String(refD).padStart(2, '0')}`;
  const annualLuck: BaziAnnualLuckItem[] = flowYears(dayMasterStem, startYear, 6).map(({ year, ganZhi, stemTenGod, branch }) => ({ year, ganZhi, stemTenGod, branch }));

  // ---- 10. ShenShaEngine（輔助訊號，不凌駕核心）----
  const shenSha = computeShenSha(dayMasterStem, yearPillar.earthlyBranch, dayPillar.earthlyBranch, activePillars);

  // ---- 10.5 空亡／命宮／胎元／胎息／十二長生（lunar-typescript 確定性 API） ----
  const toTraditional = (v: string): string => {
    const MAP: Record<string, string> = { 长生: '長生', 冠带: '冠帶', 临官: '臨官', 绝: '絕', 养: '養' };
    return MAP[v] ?? v;
  };
  const kongWang = { yearXunKong: eightChar.getYearXunKong(), dayXunKong: eightChar.getDayXunKong() };
  const mingGong: string | 'NOT_CALCULATED' = chartMode === 'FULL_BAZI' ? eightChar.getMingGong() : 'NOT_CALCULATED';
  const shenGong: string | 'NOT_CALCULATED' = chartMode === 'FULL_BAZI' ? eightChar.getShenGong() : 'NOT_CALCULATED';
  const taiYuan = eightChar.getTaiYuan();
  const taiXi = eightChar.getTaiXi();
  const twelveStages = {
    year: toTraditional(eightChar.getYearDiShi()),
    month: toTraditional(eightChar.getMonthDiShi()),
    day: toTraditional(eightChar.getDayDiShi()),
    hour: chartMode === 'FULL_BAZI' ? toTraditional(eightChar.getTimeDiShi()) : 'UNKNOWN' as const,
  };

  // ---- 11. 驗證 Gate ----
  const calendarVerified = Boolean(solar.toYmdHms()) && Boolean(lunar.toString()) && solarTerm !== '';
  const pillarsVerified = activePillars.every((p) => STEMS.includes(p.heavenlyStem) && BRANCHES.includes(p.earthlyBranch))
    && (chartMode === 'PARTIAL_BAZI' || hourPillar !== 'UNKNOWN');
  const tenGodsVerified = activePillars.every((p) => p.key === 'DAY' ? p.tenGodStem === 'DAY_MASTER' : p.tenGodStem !== 'DAY_MASTER')
    && activePillars.every((p) => p.hiddenStems.length > 0);
  const luckCyclesVerified = chartMode === 'PARTIAL_BAZI'
    ? true // PARTIAL：大運明確標記 NOT_CALCULATED，不假裝完整
    : daYun !== 'NOT_CALCULATED' && (daYun as BaziDaYunStep[]).length >= 6;
  if (!calendarVerified) issues.push('CALENDAR_NOT_VERIFIED');
  if (!pillarsVerified) issues.push('PILLARS_NOT_VERIFIED');
  if (!tenGodsVerified) issues.push('TEN_GODS_NOT_VERIFIED');
  if (!luckCyclesVerified) issues.push('LUCK_CYCLES_NOT_VERIFIED');
  const readyForInterpretation = calendarVerified && pillarsVerified && tenGodsVerified && luckCyclesVerified;

  const record: BaziAnalysisRecord = {
    analysisId: analysisIdOf(input, timeCorrection.mode),
    engineVersion: BAZI_ENGINE.version,
    ruleSetVersion: BAZI_ENGINE.ruleSet,
    inputPrecision: timePrecision,
    verifiedAt: null, // 核心必須可重現（相同輸入結果完全相同），所以不放時間戳；由 API 層呼叫 stampVerifiedAt 蓋章
    status: readyForInterpretation ? 'VERIFIED' : 'NOT_VERIFIED',
    solarTermSource: BAZI_SOLAR_TERM_SOURCE,
    solarTermTimestamp: solarTermTime,
    timezone: timeCorrection.status === 'APPLIED' ? `${timeCorrection.timezone}（TRUE_SOLAR_TIME，經度 ${timeCorrection.longitude}）` : 'Asia/Taipei (UTC+8, STANDARD_TIME)',
    yearBoundaryRule: BAZI_ENGINE.yearBoundary,
    dayBoundaryRule: BAZI_ENGINE.lateZiRule,
    timeCorrectionMode: timeCorrection.mode,
  };

  return {
    engine: {
      name: BAZI_ENGINE.name, version: BAZI_ENGINE.version, ruleSet: BAZI_ENGINE.ruleSet,
      yearBoundary: BAZI_ENGINE.yearBoundary, monthBoundary: BAZI_ENGINE.monthBoundary,
      lateZiRule: BAZI_ENGINE.lateZiRule, timeCorrectionMode: timeCorrection.mode,
    },
    chartMode,
    timePrecision,
    input,
    calendar: {
      normalizedDateTime: solar.toYmdHms(),
      solarDate: solar.toYmd(),
      lunarDate: lunar.toString().replace(/闰/g, '閏'), // 套件輸出簡體「闰」，客戶畫面一律繁體
      timezone: input.timezone ?? 'Asia/Taipei (UTC+8, STANDARD_TIME)',
      solarTerm,
      solarTermTime,
      yearBoundaryRule: 'LI_CHUN',
      timeCorrection,
    },
    pillars: { year: yearPillar, month: monthPillar, day: dayPillar, hour: hourPillar },
    dayMaster: { stem: dayMasterStem, element: dmElement, yinYang: STEM_YINYANG[dayMasterStem] },
    fiveElements: { rawCount, weightedStrength: weighted, weightRule: BAZI_ENGINE.hiddenStemWeights + `_MONTHx${BAZI_ENGINE.monthQiMultiplier}` },
    seasonalStrength: { monthQi, lifeStage, seasonalSignals, supportSignals, drainSignals, controlSignals, tendency, score: supportScore, partyShare },
    interactions,
    kongWang,
    mingGong,
    shenGong,
    taiYuan,
    taiXi,
    twelveStages,
    daYun,
    daYunMeta,
    annualLuck,
    annualLuckMeta: { boundary: 'LI_CHUN', referenceDate, startYear },
    record,
    shenSha: chartMode === 'FULL_BAZI' ? shenSha : shenSha, // PARTIAL 已排除時柱參與項
    verification: { calendarVerified, pillarsVerified, tenGodsVerified, luckCyclesVerified, readyForInterpretation, issues },
  };
}

/** API 層蓋驗證時間章：只有通過驗證閘門的結果才會有 verifiedAt，核心本身保持可重現。 */
export function stampVerifiedAt(core: BaziProfessionalResult, now: Date = new Date()): BaziProfessionalResult {
  if (!core.verification.readyForInterpretation) return core;
  return { ...core, record: { ...core.record, verifiedAt: now.toISOString() } };
}

/** 驗證未通過即擋下 易經解盤（Gate） */
export function assertReadyForInterpretation(core: BaziProfessionalResult): void {
  if (!core.verification.readyForInterpretation) {
    throw new Error('BAZI_CORE_VALIDATION_FAILED: ' + core.verification.issues.join(','));
  }
}

// ==================== StemBranchInteractionEngine ====================

const STEM_COMBINE: Array<[Stem, Stem, string]> = [
  ['甲', '己', '甲己合土'], ['乙', '庚', '乙庚合金'], ['丙', '辛', '丙辛合水'], ['丁', '壬', '丁壬合木'], ['戊', '癸', '戊癸合火'],
];
const STEM_CLASH: Array<[Stem, Stem]> = [['甲', '庚'], ['乙', '辛'], ['丙', '壬'], ['丁', '癸']];
const BRANCH_SIX_COMBINE: Array<[Branch, Branch, string]> = [
  ['子', '丑', '子丑合土'], ['寅', '亥', '寅亥合木'], ['卯', '戌', '卯戌合火'], ['辰', '酉', '辰酉合金'], ['巳', '申', '巳申合水'], ['午', '未', '午未合土'],
];
const BRANCH_TRINE: Array<[Branch, Branch, Branch, string]> = [
  ['申', '子', '辰', '申子辰三合水局'], ['亥', '卯', '未', '亥卯未三合木局'], ['寅', '午', '戌', '寅午戌三合火局'], ['巳', '酉', '丑', '巳酉丑三合金局'],
];
const BRANCH_DIRECTIONAL: Array<[Branch, Branch, Branch, string]> = [
  ['寅', '卯', '辰', '寅卯辰三會木方'], ['巳', '午', '未', '巳午未三會火方'], ['申', '酉', '戌', '申酉戌三會金方'], ['亥', '子', '丑', '亥子丑三會水方'],
];
const BRANCH_CLASH: Array<[Branch, Branch]> = [['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥']];
const BRANCH_HARM: Array<[Branch, Branch]> = [['子', '未'], ['丑', '午'], ['寅', '巳'], ['卯', '辰'], ['申', '亥'], ['酉', '戌']];
const BRANCH_BREAK: Array<[Branch, Branch]> = [['子', '酉'], ['卯', '午'], ['辰', '丑'], ['未', '戌'], ['寅', '亥'], ['巳', '申']];
const BRANCH_PUNISH_TRIO: Array<[Branch, Branch, Branch, string]> = [
  ['寅', '巳', '申', '寅巳申三刑（無恩之刑）'], ['丑', '戌', '未', '丑戌未三刑（恃勢之刑）'],
];
const BRANCH_PUNISH_PAIR: Array<[Branch, Branch, string]> = [['子', '卯', '子卯相刑（無禮之刑）']];
const BRANCH_SELF_PUNISH: Branch[] = ['辰', '午', '酉', '亥'];

export function computeInteractions(pillars: BaziPillarModel[]): BaziInteraction[] {
  const out: BaziInteraction[] = [];
  const stems = pillars.map((p) => ({ v: p.heavenlyStem, key: p.key }));
  const branches = pillars.map((p) => ({ v: p.earthlyBranch, key: p.key }));

  const pairScan = <T extends string>(list: Array<{ v: T; key: string }>, table: Array<[T, T, string?]>, type: string, ruleName: string) => {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      for (const row of table) {
        if ((list[i].v === row[0] && list[j].v === row[1]) || (list[i].v === row[1] && list[j].v === row[0])) {
          out.push({
            participants: [list[i].v, list[j].v],
            interactionType: row[2] ?? `${list[i].v}${list[j].v}${type}`,
            sourceRule: ruleName,
            affectedPillars: [list[i].key, list[j].key],
          });
        }
      }
    }
  };
  pairScan(stems, STEM_COMBINE, '合', 'STEM_FIVE_COMBINE');
  pairScan(stems, STEM_CLASH.map(([a, b]) => [a, b, `${a}${b}相沖`] as [Stem, Stem, string]), '沖', 'STEM_CLASH');
  pairScan(branches, BRANCH_SIX_COMBINE, '合', 'BRANCH_SIX_COMBINE');
  pairScan(branches, BRANCH_CLASH.map(([a, b]) => [a, b, `${a}${b}相沖`] as [Branch, Branch, string]), '沖', 'BRANCH_SIX_CLASH');
  pairScan(branches, BRANCH_HARM.map(([a, b]) => [a, b, `${a}${b}相害`] as [Branch, Branch, string]), '害', 'BRANCH_HARM');
  pairScan(branches, BRANCH_BREAK.map(([a, b]) => [a, b, `${a}${b}相破`] as [Branch, Branch, string]), '破', 'BRANCH_BREAK');
  pairScan(branches, BRANCH_PUNISH_PAIR, '刑', 'BRANCH_PUNISH_PAIR');

  const branchSet = branches.map((b) => b.v);
  const trioScan = (table: Array<[Branch, Branch, Branch, string]>, ruleName: string) => {
    for (const [a, b, c, label] of table) {
      if (branchSet.includes(a) && branchSet.includes(b) && branchSet.includes(c)) {
        out.push({
          participants: [a, b, c],
          interactionType: label,
          sourceRule: ruleName,
          affectedPillars: branches.filter((x) => [a, b, c].includes(x.v)).map((x) => x.key),
        });
      }
    }
  };
  trioScan(BRANCH_TRINE, 'BRANCH_TRINE_COMBINE');
  // 半三合：三合局取旺支（子午卯酉）加生支或墓支兩支；三支齊全時已由三合局涵蓋，不重複。依紙本（1972 戌午、1974 寅午標「半三合」），來源狀態待驗證。
  for (const [a1, mid, c1, label] of BRANCH_TRINE) {
    const pivot = ({ 申子辰三合水局: '子', 亥卯未三合木局: '卯', 寅午戌三合火局: '午', 巳酉丑三合金局: '酉' } as Record<string, Branch>)[label];
    if ([a1, mid, c1].every((x) => branchSet.includes(x))) continue;
    for (const other of [a1, mid, c1].filter((x) => x !== pivot)) {
      if (branchSet.includes(pivot) && branchSet.includes(other)) {
        out.push({ participants: [pivot, other], interactionType: `${[pivot, other].sort((x, y) => BRANCHES.indexOf(x) - BRANCHES.indexOf(y)).join('')}半三合${label.slice(-2, -1)}局`, sourceRule: 'BRANCH_HALF_TRINE', affectedPillars: branches.filter((x) => x.v === pivot || x.v === other).map((x) => x.key) });
      }
    }
  }
  trioScan(BRANCH_DIRECTIONAL, 'BRANCH_DIRECTIONAL_COMBINE');
  trioScan(BRANCH_PUNISH_TRIO, 'BRANCH_PUNISH_TRIO');
  for (const sb of BRANCH_SELF_PUNISH) {
    const hits = branches.filter((x) => x.v === sb);
    if (hits.length >= 2) {
      out.push({ participants: [sb, sb], interactionType: `${sb}${sb}自刑`, sourceRule: 'BRANCH_SELF_PUNISH', affectedPillars: hits.map((h) => h.key) });
    }
  }
  return out;
}

// ==================== ShenShaEngine（輔助訊號） ====================

const TIANYI_TABLE: Record<Stem, Branch[]> = {
  甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
  乙: ['子', '申'], 己: ['子', '申'],
  丙: ['亥', '酉'], 丁: ['亥', '酉'],
  壬: ['卯', '巳'], 癸: ['卯', '巳'],
  辛: ['午', '寅'],
};
const WENCHANG_TABLE: Record<Stem, Branch> = { 甲: '巳', 乙: '午', 丙: '申', 戊: '申', 丁: '酉', 己: '酉', 庚: '亥', 辛: '子', 壬: '寅', 癸: '卯' };
const TRINE_GROUP: Record<Branch, { taoHua: Branch; yiMa: Branch; huaGai: Branch }> = {
  申: { taoHua: '酉', yiMa: '寅', huaGai: '辰' }, 子: { taoHua: '酉', yiMa: '寅', huaGai: '辰' }, 辰: { taoHua: '酉', yiMa: '寅', huaGai: '辰' },
  寅: { taoHua: '卯', yiMa: '申', huaGai: '戌' }, 午: { taoHua: '卯', yiMa: '申', huaGai: '戌' }, 戌: { taoHua: '卯', yiMa: '申', huaGai: '戌' },
  巳: { taoHua: '午', yiMa: '亥', huaGai: '丑' }, 酉: { taoHua: '午', yiMa: '亥', huaGai: '丑' }, 丑: { taoHua: '午', yiMa: '亥', huaGai: '丑' },
  亥: { taoHua: '子', yiMa: '巳', huaGai: '未' }, 卯: { taoHua: '子', yiMa: '巳', huaGai: '未' }, 未: { taoHua: '子', yiMa: '巳', huaGai: '未' },
};
const SHENSHA_RULE_VERSION = 'MINGLI_TANYUAN_SHENSHA_V5';
const SHENSHA_PAGES: Record<string, string> = { tianyi: '62–63', wenchang: '63–64', huagai: '64', yima: '65', taohua: '71' };

export function computeShenSha(dayMaster: Stem, yearBranch: Branch, dayBranch: Branch, pillars: BaziPillarModel[]): BaziShenShaItem[] {
  const out: BaziShenShaItem[] = [];
  const branchesInChart = pillars.map((p) => ({ b: p.earthlyBranch, key: p.key }));
  const push = (id: string, name: string, rule: string, evidence: string) => out.push({
    id, name, rule, evidence, ruleVersion: SHENSHA_RULE_VERSION,
    source: { sourceId: 'S-MINGLI-TANYUAN-1937-SCAN', title: '增訂命理探原（1937訂正本；1938再版本對讀）', printedPage: SHENSHA_PAGES[id], url: 'https://commons.wikimedia.org/wiki/File:NLC416-07jh011647-5318_命理探源.pdf' },
  });
  const dayGroup = TRINE_GROUP[dayBranch];
  // 卷上71頁選用日主納音法：日支三合局與日柱納音同五行，查月、時。
  // 同頁月起法及其他版本年起／倒插法不混入此規則。
  const bathElement: Partial<Record<Branch, Element>> = { 子: '木', 卯: '火', 午: '金', 酉: '水' };
  const dayNaYin = LunarUtil.NAYIN[dayMaster + dayBranch];

  for (const { b, key } of branchesInChart) {
    if (TIANYI_TABLE[dayMaster].includes(b)) push('tianyi', '天乙貴人', `日干${dayMaster}見${TIANYI_TABLE[dayMaster].join('/')}`, `${key} 支${b}`);
    if (WENCHANG_TABLE[dayMaster] === b) push('wenchang', '文昌貴人', `日干${dayMaster}見${WENCHANG_TABLE[dayMaster]}`, `${key} 支${b}`);
    if ((key === 'MONTH' || key === 'HOUR') && dayGroup.taoHua === b && bathElement[b] && dayNaYin?.endsWith(bathElement[b])) {
      push('taohua', '桃花', `日支${dayBranch}三合局沐浴位${b}，日柱納音${dayNaYin}；查月時`, `${key} 支${b}`);
    }
    // 卷上64頁採日支查年月時，不把另一年主取法合併或查日柱自身。
    if (key !== 'DAY' && dayGroup.huaGai === b) push('huagai', '華蓋', `日支${dayBranch}三合局華蓋位${b}；查年月時`, `${key} 支${b}`);
    for (const anchor of [{ br: yearBranch, tag: '年支' }, { br: dayBranch, tag: '日支' }]) {
      const g = TRINE_GROUP[anchor.br];
      // 卷上65頁兼述年主、日主兩法；分開保存錨點證據，不自查。
      if (key !== (anchor.tag === '年支' ? 'YEAR' : 'DAY') && g.yiMa === b) push('yima', '驛馬', `${anchor.tag}${anchor.br}三合局驛馬位${g.yiMa}`, `${key} 支${b}`);
    }
  }
  // 去重（同 id + evidence）
  const seen = new Set<string>();
  return out.filter((s) => { const k = s.id + s.evidence + s.rule; if (seen.has(k)) return false; seen.add(k); return true; });
}

// ==================== Debug 摘要 ====================

export function debugBaziCore(core: BaziProfessionalResult): Record<string, unknown> {
  return {
    engine: core.engine,
    chartMode: core.chartMode,
    timePrecision: core.timePrecision,
    四柱: {
      年柱: core.pillars.year.ganZhi,
      月柱: core.pillars.month.ganZhi,
      日柱: core.pillars.day.ganZhi,
      時柱: core.pillars.hour === 'UNKNOWN' ? 'UNKNOWN（未知時辰，不冒充）' : core.pillars.hour.ganZhi,
    },
    日主: `${core.dayMaster.stem}${core.dayMaster.element}（${core.dayMaster.yinYang}）`,
    節氣: `${core.calendar.solarTerm} @ ${core.calendar.solarTermTime}`,
    空亡: `年柱旬空 ${core.kongWang.yearXunKong}｜日柱旬空 ${core.kongWang.dayXunKong}`,
    命宮: core.mingGong,
    身宮: core.shenGong,
    胎元: core.taiYuan,
    胎息: core.taiXi,
    十二長生: core.twelveStages,
    驗證: core.verification,
  };
}
