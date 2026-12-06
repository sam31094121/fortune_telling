import { getShichenInfo } from './shichen-engine';
import { computeDetail } from './bazi-detail';
import type { BaziDetail } from './bazi-detail';
import { assertReusableExactBaziCore } from './bazi-reuse';
import { BAZI_STRENGTH_METHOD, createBaziCore, timeInHourBranch, type BaziBirthInput, type BaziPillarModel, type Branch as CoreBranch } from './bazi/engine';

const HEAVENLY_STEMS = ['\u7532', '\u4e59', '\u4e19', '\u4e01', '\u620a', '\u5df1', '\u5e9a', '\u8f9b', '\u58ec', '\u7678'] as const;
const EARTHLY_BRANCHES = ['\u5b50', '\u4e11', '\u5bc5', '\u536f', '\u8fb0', '\u5df3', '\u5348', '\u672a', '\u7533', '\u9149', '\u620c', '\u4ea5'] as const;

const PILLAR_KEYS = ['year', 'month', 'day', 'hour'] as const;
const ELEMENTS = ['\u91d1', '\u6728', '\u6c34', '\u706b', '\u571f'] as const;

type Stem = (typeof HEAVENLY_STEMS)[number];
type Branch = (typeof EARTHLY_BRANCHES)[number];
type TraditionalElement = (typeof ELEMENTS)[number];
type PillarKey = (typeof PILLAR_KEYS)[number];
type YinYang = 'yang' | 'yin';
type BrandElement = 'SPACE' | 'AIR' | 'WATER' | 'FIRE' | 'EARTH';

const STEM_ELEMENT: Record<Stem, TraditionalElement> = {
  '\u7532': '\u6728', '\u4e59': '\u6728', '\u4e19': '\u706b', '\u4e01': '\u706b', '\u620a': '\u571f', '\u5df1': '\u571f', '\u5e9a': '\u91d1', '\u8f9b': '\u91d1', '\u58ec': '\u6c34', '\u7678': '\u6c34',
};

const STEM_YINYANG: Record<Stem, YinYang> = {
  '\u7532': 'yang', '\u4e59': 'yin', '\u4e19': 'yang', '\u4e01': 'yin', '\u620a': 'yang', '\u5df1': 'yin', '\u5e9a': 'yang', '\u8f9b': 'yin', '\u58ec': 'yang', '\u7678': 'yin',
};

const GENERATES: Record<TraditionalElement, TraditionalElement> = { '\u6728': '\u706b', '\u706b': '\u571f', '\u571f': '\u91d1', '\u91d1': '\u6c34', '\u6c34': '\u6728' };
const CONTROLS: Record<TraditionalElement, TraditionalElement> = { '\u6728': '\u571f', '\u571f': '\u6c34', '\u6c34': '\u706b', '\u706b': '\u91d1', '\u91d1': '\u6728' };
const ELEMENT_DISPLAY: Record<TraditionalElement, { brandElement: BrandElement; displayName: string; actionName: string }> = {
  '\u91d1': { brandElement: 'SPACE', displayName: '\u7a7a\u5143\u7d20', actionName: '\u7a7a' },
  '\u6728': { brandElement: 'AIR', displayName: '\u98a8\u5143\u7d20', actionName: '\u98a8' },
  '\u6c34': { brandElement: 'WATER', displayName: '\u6c34\u5143\u7d20', actionName: '\u6c34' },
  '\u706b': { brandElement: 'FIRE', displayName: '\u706b\u5143\u7d20', actionName: '\u706b' },
  '\u571f': { brandElement: 'EARTH', displayName: '\u5730\u5143\u7d20', actionName: '\u5730' },
};

export type BaziGender = 'male' | 'female';

export type BaziAnalysisInput = {
  name?: string;
  birthDate: string;
  birthTime: string;
  gender: BaziGender;
  country?: string;
  city?: string;
  birthTimeKnown?: boolean;
  timeUnknown?: boolean;
  birthHourBranch?: string;
  traditionalHour?: string;
  calendarType?: 'solar' | 'lunar' | 'SOLAR' | 'LUNAR';
  isLeapMonth?: boolean;
};

export type BaziHiddenStem = { stem: Stem; element: TraditionalElement; tenGod: string };
export type BaziPillar = { label: string; stem: Stem; branch: Branch; stemElement: TraditionalElement; branchElement: TraditionalElement; stemTenGod: string; hiddenStems: BaziHiddenStem[] };
export type BaziLuckCycle = { ageRange: string; pillar: string; focus: string; element: TraditionalElement; startAge?: number; endAge?: number; startYear?: number; endYear?: number; tenGod?: string; direction?: 'forward' | 'backward' };
export type BaziAnnualFortune = { year: number; pillar: string; focus: string; element: TraditionalElement; tenGod?: string };
export type BaziPillars = Record<PillarKey, BaziPillar>;
export type BaziInputSnapshot = Required<Pick<BaziAnalysisInput, 'birthDate' | 'birthTime' | 'gender' | 'country' | 'city'>> & { name: string | null };

type HiddenStemRole = 'main' | 'middle' | 'residual';
type StrengthFactorStatus = 'support' | 'pressure' | 'neutral';
type PatternStability = 'stable' | 'mixed' | 'unstable';

export type BaziCalendarProfile = {
  solarDate: string;
  birthTime: string;
  /** 顯示用的出生時間：精確到分才顯示分鐘；只知道時辰時顯示時辰範圍，不冒充分鐘（由後端決定，前端照印）。 */
  birthTimeDisplay?: string;
  /** 出生時間精度：EXACT_TIME／TRADITIONAL_HOUR／UNKNOWN_TIME。 */
  inputPrecision?: string;
  calendarType: 'solar';
  lunarConverted: false;
  trueSolarTimeApplied: false;
  shichen: { branchIndex: number; label: string; range: string; branch: string };
  note: string;
};

export type BaziPillarDetail = {
  key: PillarKey;
  label: string;
  ganzhi: string;
  stem: Stem;
  branch: Branch;
  stemElement: TraditionalElement;
  branchElement: TraditionalElement;
  stemYinYang: YinYang;
  branchMainElement: TraditionalElement;
  stemTenGod: string;
  branchMainTenGod: string;
  hiddenStemLabels: string[];
};

export type BaziHiddenStemLayer = {
  role: HiddenStemRole;
  roleLabel: string;
  stem: Stem;
  element: TraditionalElement;
  tenGod: string;
  weight: number;
};

export type BaziTenGodDistribution = {
  counts: Record<string, number>;
  ranked: Array<{ tenGod: string; score: number; level: 'strong' | 'medium' | 'light' }>;
  dominant: string[];
  missing: string[];
};

export type BaziElementStatistics = {
  stems: Record<TraditionalElement, number>;
  branches: Record<TraditionalElement, number>;
  hiddenStems: Record<TraditionalElement, number>;
  total: Record<TraditionalElement, number>;
  percentages: Record<TraditionalElement, number>;
};

export type BaziStrengthFactor = {
  id: string;
  label: string;
  status: StrengthFactorStatus;
  score: number;
  detail: string;
};

export type BaziStructurePattern = {
  primaryPattern: string;
  supportingPattern: string;
  stability: PatternStability;
  mixed: boolean;
  brokenBy: string[];
  specialNotes: string[];
};

export type BaziGodSet = {
  joyGod: TraditionalElement;
  usefulGod: TraditionalElement;
  avoidGod: TraditionalElement;
  neutralGod: TraditionalElement;
  enemyGod: TraditionalElement;
  reason: string;
};

export type BaziVerificationGate = {
  calendarVerified: boolean;
  pillarsVerified: boolean;
  tenGodsVerified: boolean;
  luckCyclesVerified: boolean;
  readyForInterpretation: boolean;
  checksum: string;
  evidence: string[];
  failedReasons: string[];
};

export type BaziTraditionalInterpretationGate = import('./bazi-traditional-gate').BaziTraditionalOutputGate;

export type BaziProfessionalChart = {
  layer: 'professional_chart';
  generatedFrom: 'normalized_birth_input';
  recalculationAllowed: false;
  input: BaziInputSnapshot;
  timezone: { country: string; city: string; note: string };
  calendar: BaziCalendarProfile;
  pillars: BaziPillars;
  pillarDetails: Record<PillarKey, BaziPillarDetail>;
  hiddenStems: Record<PillarKey, BaziHiddenStem[]>;
  hiddenStemStructure: Record<PillarKey, BaziHiddenStemLayer[]>;
  tenGods: Record<PillarKey, { stem: string; branchMain: string; hidden: string[] }>;
  tenGodDistribution: BaziTenGodDistribution;
  dayMaster: { stem: Stem; element: TraditionalElement; strength: number; level: string };
  elementCounts: Record<TraditionalElement, number>;
  elementStatistics: BaziElementStatistics;
  strengthAnalysis: { monthSeason: string; supportScore: number; pressureScore: number; verdict: string; explanation: string };
  strengthFactors: BaziStrengthFactor[];
  gods: BaziGodSet;
  luckCycles: BaziLuckCycle[];
  annualFortunes: BaziAnnualFortune[];
  structurePattern: BaziStructurePattern;
  structureFocus: string;
  verification: BaziVerificationGate;
  /**
   * 與 verification 分開：verification 只驗證排盤計算；這一道才決定
   * 格局、旺衰、五神、神煞與老師解讀能否對客戶輸出。
   */
  traditionalInterpretationGate?: BaziTraditionalInterpretationGate;
  detail: BaziDetail;
};

export type BaziElementPriority = {
  rank: 1 | 2 | 3 | 4 | 5;
  element: TraditionalElement;
  brandElement: BrandElement;
  displayName: string;
  count: number;
  needScore: number;
  source: 'professional_chart';
  judgementLevel: 'primary' | 'secondary' | 'supporting';
  /** 給客人看的中文標籤（用神／喜神／閒神／忌神／仇神／其他），由後端依喜用忌判定組好；前端只照印，不印英文 judgementLevel。 */
  judgementLabel: string;
  professionalBasis: string[];
  reason: string;
};

export type BaziDeepAnalysis = {
  layer: 'ai_deep_analysis';
  sourceLayer: 'professional_chart';
  sourceChecksum: string;
  recalculationAllowed: false;
  summary: string;
  plainText: string;
  chartSummary: string;
  keyFindings: string[];
  userReadableSections: Array<{ title: string; content: string; basis?: string }>;
  professionalSignals: {
    dayMaster: string;
    structure: string;
    tenGodFocus: string[];
    strengthFocus: string;
    elementFocus: string;
    timingFocus: string;
  };
  logicTrace: Array<{ step: string; source: 'professional_chart'; output: string }>;
  elementPriority: BaziElementPriority[];
};

export type BaziReinforcementItem = {
  rank: 1 | 2 | 3;
  element: TraditionalElement;
  brandElement: BrandElement;
  displayName: string;
  title: string;
  judgement: string;
  action: string;
  suggestion: string;
  basis: string[];
  intensity: 'core' | 'important' | 'follow_up';
  sequenceNote: string;
};

export type BaziReinforcementPlan = {
  layer: 'ai_reinforcement_plan';
  sourceLayer: 'ai_deep_analysis';
  sourceChecksum: string;
  recalculationAllowed: false;
  principle: string;
  basisSummary: string;
  elementSequenceExplanation: string;
  first: BaziReinforcementItem;
  second: BaziReinforcementItem;
  third: BaziReinforcementItem;
  priorityOrder: BaziReinforcementItem[];
};

export type BaziDataFlow = {
  direction: 'forward_only';
  pipeline: ['\u751f\u6210\u8cc7\u6599', '\u7b2c\u4e00\u5c64\u5c08\u696d\u547d\u76e4', '\u7b2c\u4e8c\u5c64 AI \u89e3\u8b80', '\u7b2c\u4e09\u5c64 AI \u88dc\u5f37'];
  rules: {
    professionalChartOnlyBuildsChart: true;
    deepAnalysisReadsProfessionalChartOnly: true;
    reinforcementReadsDeepAnalysisOnly: true;
    noReverseFlow: true;
    noRepeatedChartCalculation: true;
  };
};

export type BaziAnalysisResult = {
  ok: true;
  mode: 'bazi';
  moduleId: 'BAZI';
  engineVersion: string;
  input: BaziInputSnapshot;
  timezone: BaziProfessionalChart['timezone'];
  pillars: BaziPillars;
  hiddenStems: BaziProfessionalChart['hiddenStems'];
  tenGods: BaziProfessionalChart['tenGods'];
  dayMaster: BaziProfessionalChart['dayMaster'];
  elementCounts: BaziProfessionalChart['elementCounts'];
  strengthAnalysis: BaziProfessionalChart['strengthAnalysis'];
  gods: BaziProfessionalChart['gods'];
  luckCycles: BaziLuckCycle[];
  annualFortunes: BaziAnnualFortune[];
  structureFocus: string;
  aiReading: { summary: string; plainText: string; chartSummary: string; encouragement: string };
  plainReading: string;
  detail: BaziDetail;
  professionalChart: BaziProfessionalChart;
  aiDeepAnalysis: BaziDeepAnalysis;
  aiReinforcementPlan: BaziReinforcementPlan;
  dataFlow: BaziDataFlow;
};

function clampScore(value: number) { return Math.max(0, Math.min(100, Math.round(value))); }
function hashText(text: string) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function analysisChecksum(analysis: Pick<BaziDeepAnalysis, 'summary' | 'plainText' | 'elementPriority'>) {
  return hashText(JSON.stringify({ summary: analysis.summary, plainText: analysis.plainText, elementPriority: analysis.elementPriority }));
}

function getTenGod(dayStem: Stem, targetStem: Stem) {
  const dayElement = STEM_ELEMENT[dayStem];
  const targetElement = STEM_ELEMENT[targetStem];
  const samePolarity = STEM_YINYANG[dayStem] === STEM_YINYANG[targetStem];
  if (dayElement === targetElement) return samePolarity ? '\u6bd4\u80a9' : '\u52ab\u8ca1';
  if (GENERATES[dayElement] === targetElement) return samePolarity ? '\u98df\u795e' : '\u50b7\u5b98';
  if (GENERATES[targetElement] === dayElement) return samePolarity ? '\u504f\u5370' : '\u6b63\u5370';
  if (CONTROLS[dayElement] === targetElement) return samePolarity ? '\u504f\u8ca1' : '\u6b63\u8ca1';
  if (CONTROLS[targetElement] === dayElement) return samePolarity ? '\u4e03\u6bba' : '\u6b63\u5b98';
  return '\u5e73\u8861';
}

function emptyElementRecord(): Record<TraditionalElement, number> {
  return { '金': 0, '木': 0, '水': 0, '火': 0, '土': 0 };
}

function roundElementRecord(record: Record<TraditionalElement, number>) {
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [key, Number(value.toFixed(2))])) as Record<TraditionalElement, number>;
}

function buildPillarDetails(pillars: BaziPillars) {
  return Object.fromEntries(PILLAR_KEYS.map((key) => {
    const item = pillars[key];
    const mainHidden = item.hiddenStems[0];
    const detail: BaziPillarDetail = {
      key,
      label: item.label,
      ganzhi: item.stem + item.branch,
      stem: item.stem,
      branch: item.branch,
      stemElement: item.stemElement,
      branchElement: item.branchElement,
      stemYinYang: STEM_YINYANG[item.stem],
      branchMainElement: mainHidden?.element ?? item.branchElement,
      stemTenGod: item.stemTenGod,
      branchMainTenGod: mainHidden?.tenGod ?? '平衡',
      hiddenStemLabels: item.hiddenStems.map((hidden) => hidden.stem + hidden.element + hidden.tenGod),
    };
    return [key, detail];
  })) as Record<PillarKey, BaziPillarDetail>;
}

function buildHiddenStemStructure(pillars: BaziPillars) {
  const roles: HiddenStemRole[] = ['main', 'middle', 'residual'];
  const roleLabels: Record<HiddenStemRole, string> = { main: '主氣', middle: '中氣', residual: '餘氣' };
  const weights = [0.6, 0.35, 0.2];
  return Object.fromEntries(PILLAR_KEYS.map((key) => [key, pillars[key].hiddenStems.map((hidden, index) => {
    const role = roles[index] ?? 'residual';
    return { role, roleLabel: roleLabels[role], stem: hidden.stem, element: hidden.element, tenGod: hidden.tenGod, weight: weights[index] ?? 0.2 };
  })])) as Record<PillarKey, BaziHiddenStemLayer[]>;
}

function buildTenGodDistribution(pillars: BaziPillars): BaziTenGodDistribution {
  const allTenGods = ['比肩', '劫財', '食神', '傷官', '偏財', '正財', '七殺', '正官', '偏印', '正印'];
  const counts: Record<string, number> = Object.fromEntries(allTenGods.map((name) => [name, 0]));
  Object.values(pillars).forEach((item) => {
    counts[item.stemTenGod] = (counts[item.stemTenGod] ?? 0) + 1.2;
    item.hiddenStems.forEach((hidden, index) => {
      counts[hidden.tenGod] = (counts[hidden.tenGod] ?? 0) + (index === 0 ? 0.8 : 0.4);
    });
  });
  const normalized = Object.fromEntries(Object.entries(counts).map(([key, value]) => [key, Number(value.toFixed(2))]));
  const ranked = Object.entries(normalized)
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([tenGod, score]) => ({ tenGod, score, level: score >= 2 ? 'strong' as const : score >= 1 ? 'medium' as const : 'light' as const }));
  return {
    counts: normalized,
    ranked,
    dominant: ranked.filter((item) => item.level === 'strong').map((item) => item.tenGod),
    missing: allTenGods.filter((name) => (normalized[name] ?? 0) === 0),
  };
}

function buildElementStatistics(pillars: BaziPillars): BaziElementStatistics {
  const stems = emptyElementRecord();
  const branches = emptyElementRecord();
  const hiddenStems = emptyElementRecord();
  Object.values(pillars).forEach((item) => {
    stems[item.stemElement] += 1;
    branches[item.branchElement] += 1;
    item.hiddenStems.forEach((hidden, index) => { hiddenStems[hidden.element] += index === 0 ? 0.6 : 0.35; });
  });
  const total = emptyElementRecord();
  ELEMENTS.forEach((element) => { total[element] = stems[element] + branches[element] + hiddenStems[element]; });
  const totalScore = ELEMENTS.reduce((sum, element) => sum + total[element], 0) || 1;
  const percentages = emptyElementRecord();
  ELEMENTS.forEach((element) => { percentages[element] = Number(((total[element] / totalScore) * 100).toFixed(1)); });
  return { stems: roundElementRecord(stems), branches: roundElementRecord(branches), hiddenStems: roundElementRecord(hiddenStems), total: roundElementRecord(total), percentages };
}

function buildStrengthFactors(pillars: BaziPillars, counts: Record<TraditionalElement, number>, strength: BaziProfessionalChart['strengthAnalysis']): BaziStrengthFactor[] {
  const dayElement = pillars.day.stemElement;
  const source = ELEMENTS.find((element) => GENERATES[element] === dayElement) ?? dayElement;
  const wealth = CONTROLS[dayElement];
  const officer = ELEMENTS.find((element) => CONTROLS[element] === dayElement) ?? dayElement;
  const rootCount = Object.values(pillars).filter((item) => item.hiddenStems.some((hidden) => hidden.element === dayElement)).length;
  const sameStemCount = Object.values(pillars).filter((item) => item.stemElement === dayElement).length;
  return [
    {
      id: 'month_command',
      label: '得令（月令）',
      status: pillars.month.branchElement === dayElement ? 'support' : pillars.month.branchElement === officer ? 'pressure' : 'neutral',
      score: pillars.month.branchElement === dayElement ? 28 : pillars.month.branchElement === source ? 18 : pillars.month.branchElement === officer ? -18 : 4,
      detail: '月支主氣為' + pillars.month.branchElement + '，用來判定日主是否得令。',
    },
    {
      id: 'root',
      label: '有根（地支藏干）',
      status: rootCount >= 2 ? 'support' : rootCount === 0 ? 'pressure' : 'neutral',
      score: rootCount * 10,
      detail: '四支藏干中有 ' + rootCount + ' 處含日主同氣，代表根氣深淺。',
    },
    {
      id: 'peer_stems',
      label: '天干幫扶',
      status: sameStemCount >= 2 ? 'support' : sameStemCount === 0 ? 'pressure' : 'neutral',
      score: sameStemCount * 8,
      detail: '四柱天干同五行出現 ' + sameStemCount + ' 次，作為比劫幫身訊號。',
    },
    {
      id: 'seal_support',
      label: '印星生扶',
      status: counts[source] >= 2 ? 'support' : counts[source] <= 0.7 ? 'pressure' : 'neutral',
      score: Math.round(counts[source] * 9),
      detail: source + '生扶日主' + dayElement + '，統計分數為 ' + counts[source] + '。',
    },
    {
      id: 'output_wealth_officer',
      label: '食傷財官消耗',
      status: strength.pressureScore > strength.supportScore ? 'pressure' : 'neutral',
      score: -Math.round((counts[GENERATES[dayElement]] + counts[wealth] + counts[officer]) * 5),
      detail: '食傷、財星、官殺會消耗或制約日主，合併作為壓力訊號。',
    },
  ];
}

const YANGREN_MONTH: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };

function buildStructurePattern(pillars: BaziPillars, hourKnown: boolean, distribution: BaziTenGodDistribution, strength: BaziProfessionalChart['strengthAnalysis']): BaziStructurePattern {
  const top = distribution.ranked[0]?.tenGod ?? '平衡';
  // 格局（本派固定取法，業主定案 2026-11-26「透干取格」）：
  //   依《子平真詮》以月令為主、看月令藏干透出天干者取格；多干並透時依透出柱位年、月、時取先者
  //   （業主定案 2026-11-30 照紙本：1965 乙巳年未月取年干正官）；都沒透出，取月令本氣。日干不算透出。
  const exposedStems: string[] = [pillars.year.stem, pillars.month.stem, ...(hourKnown ? [pillars.hour.stem] : [])]; // 時辰未知時時柱是替代資料，不算透出
  const monthMain = (exposedStems.map((stem) => pillars.month.hiddenStems.find((h) => h.stem === stem)).find(Boolean) ?? pillars.month.hiddenStems[0])?.tenGod ?? pillars.month.stemTenGod;
  const mixed = distribution.dominant.length >= 3;
  const brokenBy = distribution.ranked.filter((item) => item.score >= 1.6 && item.tenGod !== top).map((item) => item.tenGod);
  return {
    // 陽干日主逢月支為其羊刃（甲卯、丙午、戊午、庚酉、壬子）：紙本（1972-06-24 丙午月）取名陽刃格。
    primaryPattern: YANGREN_MONTH[pillars.day.stem] === pillars.month.branch ? '陽刃格' : monthMain + '格',
    supportingPattern: top + '主導',
    stability: mixed ? 'mixed' : strength.verdict === '中和' ? 'stable' : 'unstable',
    mixed,
    brokenBy,
    specialNotes: [
      '第一層僅建立格局資料，不輸出吉凶斷語。',
      '月令藏干透出取' + monthMain + '作格局核心（無透出則取本氣），十神分布以' + top + '為主要訊號。',
    ],
  };
}

/**
 * 五神：用神、喜神、忌神、仇神、閒神——五個一定是五個不同的五行。
 *
 * 定義依任鐵樵《滴天髓闡微》：喜神是「輔格助用之神」、忌神是「破格損用之神」，其餘為閒神；
 * 仇神取坊間通行說法「生助忌神之神」。用神依扶抑：
 *   身弱：用印（生扶日主）、喜比劫；忌神取食傷財官中最重的，仇神取生它的五行。
 *   身旺：用食傷財官中最缺的、喜神取生用神者（不取印比）；忌、仇為印與比劫（重者為忌）。
 *   中和：用最缺的五行，喜＝生用神、忌＝剋用神、仇＝生忌神、閒＝用神所生。
 *
 * 2026-09-21 修正：舊版喜神直接取「數量最少的五行」，身弱時常常剛好是剋用神的那一個，
 * 於是同一個五行同時被標成喜神與仇神（例：乙木日主用水，喜神、仇神都是土）——
 * 喜神應該幫用神，不能剋用神。守門：tests/soul-match.test.ts〈五神〉。
 */
function chooseGods(counts: Record<TraditionalElement, number>, strength: string, dayElement: TraditionalElement): BaziGodSet {
  const generatorOf = (target: TraditionalElement) => ELEMENTS.find((element) => GENERATES[element] === target) as TraditionalElement;
  const controllerOf = (target: TraditionalElement) => ELEMENTS.find((element) => CONTROLS[element] === target) as TraditionalElement;
  // 同數量時依金木水火土的固定順序，同樣資料每次結果都一樣。
  const lightToHeavy = (list: readonly TraditionalElement[]) => [...list].sort((a, b) => counts[a] - counts[b] || ELEMENTS.indexOf(a) - ELEMENTS.indexOf(b));
  const seal = generatorOf(dayElement);
  const support: TraditionalElement[] = [seal, dayElement];
  const drain: TraditionalElement[] = [GENERATES[dayElement], CONTROLS[dayElement], controllerOf(dayElement)];
  let useful: TraditionalElement;
  let joy: TraditionalElement;
  let avoid: TraditionalElement;
  let enemy: TraditionalElement;

  if (strength === '偏弱') {
    useful = seal;
    joy = dayElement;
    const [, middle, heaviest] = lightToHeavy(drain);
    avoid = heaviest;
    // 忌神是食傷時，生它的是比劫（喜神），仇神改取另外兩者中較重的。
    enemy = drain.includes(generatorOf(avoid)) ? generatorOf(avoid) : middle;
  } else if (strength === '偏旺') {
    useful = lightToHeavy(drain)[0];
    // 用神是食傷時，生它的是比劫（身旺不取），喜神改取用神所生的財星。
    joy = drain.includes(generatorOf(useful)) ? generatorOf(useful) : GENERATES[useful];
    [enemy, avoid] = lightToHeavy(support);
  } else {
    useful = lightToHeavy(ELEMENTS)[0];
    joy = generatorOf(useful);
    avoid = controllerOf(useful);
    enemy = generatorOf(avoid);
  }
  const neutral = ELEMENTS.find((element) => ![useful, joy, avoid, enemy].includes(element)) as TraditionalElement;

  return {
    joyGod: joy,
    usefulGod: useful,
    avoidGod: avoid,
    neutralGod: neutral,
    enemyGod: enemy,
    reason: '八字引擎依四柱、藏干、十神與日主旺衰判斷：用神為' + useful + '，喜神為' + joy + '，忌神為' + avoid + '，仇神為' + enemy + '，閒神為' + neutral + '。',
  };
}

/** 忌神、仇神不是補強對象：補強分數上限（低於 50 的「不列入補強」區）。 */
const NOT_A_REINFORCEMENT_TARGET_CEILING = 40;

function buildElementPriority(chart: BaziProfessionalChart): BaziElementPriority[] {
  const percentages = chart.elementStatistics.percentages;
  const maxPercent = Math.max(...ELEMENTS.map((element) => percentages[element]), 1);
  const lowToHigh = [...ELEMENTS].sort((a, b) => percentages[a] - percentages[b]);
  const ordered = Array.from(new Set([chart.gods.usefulGod, chart.gods.joyGod, chart.gods.neutralGod, ...lowToHigh]));
  // 補強分數必須跟補強先後同向（排後面的不會比排前面的高）；忌神、仇神不是補強對象，最高 40。
  // 舊版只看「越少越高」，數量少的仇神會拿到 85，配對頁兩人平均時把仇神排到另一人的用神前面。
  let ceiling = 100;
  return ordered.map((element, index) => {
    const display = ELEMENT_DISPLAY[element];
    const count = chart.elementCounts[element];
    const percent = percentages[element] ?? 0;
    const godBonus = element === chart.gods.usefulGod ? 28 : element === chart.gods.joyGod ? 18 : element === chart.gods.neutralGod ? 8 : 0;
    const avoidPenalty = element === chart.gods.avoidGod ? 14 : element === chart.gods.enemyGod ? 8 : 0;
    const rootNeed = chart.strengthAnalysis.verdict === '偏弱' && (element === chart.gods.usefulGod || element === chart.dayMaster.element) ? 12 : 0;
    const notATarget = element === chart.gods.avoidGod || element === chart.gods.enemyGod;
    const needScore = Math.min(clampScore(100 - (percent / maxPercent) * 54 + godBonus + rootNeed - avoidPenalty), notATarget ? NOT_A_REINFORCEMENT_TARGET_CEILING : 100, ceiling);
    ceiling = needScore;
    const judgementLevel = index === 0 ? 'primary' : index === 1 ? 'secondary' : 'supporting';
    const judgementLabel = element === chart.gods.usefulGod ? '用神' : element === chart.gods.joyGod ? '喜神' : element === chart.gods.neutralGod ? '閒神' : element === chart.gods.avoidGod ? '忌神' : element === chart.gods.enemyGod ? '仇神' : '其他';
    const professionalBasis = [
      '第一層五行比例：' + element + '佔 ' + percent + '%，原始權重 ' + count + '。',
      element === chart.gods.usefulGod ? '第一層喜用忌判定：此元素為用神。' : element === chart.gods.joyGod ? '第一層喜用忌判定：此元素為喜神。' : element === chart.gods.neutralGod ? '第一層喜用忌判定：此元素為閒神，可作後續穩定。' : '第一層五行排序列入後續補強觀察。',
      '第一層日主旺衰：' + chart.dayMaster.stem + chart.dayMaster.element + '為' + chart.dayMaster.level + '。',
    ];
    return {
      rank: (index + 1) as BaziElementPriority['rank'],
      element,
      brandElement: display.brandElement,
      displayName: display.displayName,
      count,
      needScore,
      source: 'professional_chart',
      judgementLevel,
      judgementLabel,
      professionalBasis,
      reason: '第二層讀取第一層命盤後判定：' + display.displayName + '補強分數為 ' + needScore + '，依五行比例、喜用忌與日主旺衰排序。',
    };
  }) as BaziElementPriority[];
}

function buildDeepAnalysis(chart: BaziProfessionalChart): BaziDeepAnalysis {
  if (!chart.verification.readyForInterpretation) {
    throw new Error('第一層專業命盤尚未通過驗證，第二層 易經解盤不可啟動：' + chart.verification.failedReasons.join('、'));
  }
  const checksum = chart.verification.checksum;
  const elementPriority = buildElementPriority(chart);
  const dayPillar = chart.pillars.day.stem + chart.pillars.day.branch;
  const topTenGods = chart.tenGodDistribution.ranked.slice(0, 3).map((item) => item.tenGod);
  const pressureFactors = chart.strengthFactors.filter((item) => item.status === 'pressure').map((item) => item.label);
  const supportFactors = chart.strengthFactors.filter((item) => item.status === 'support').map((item) => item.label);
  const firstElement = elementPriority[0];
  const secondElement = elementPriority[1] ?? firstElement;
  const thirdElement = elementPriority[2] ?? secondElement;
  const timingFocus = chart.luckCycles[0]
    ? chart.luckCycles[0].ageRange + '大運為' + chart.luckCycles[0].pillar + '，十神訊號為' + (chart.luckCycles[0].tenGod ?? '未標示') + '。'
    : '第一層未產生大運資料。';
  const professionalSignals = {
    dayMaster: chart.dayMaster.stem + chart.dayMaster.element + '日主，旺衰判定為' + chart.dayMaster.level,
    structure: chart.structurePattern.primaryPattern + '，輔助訊號為' + chart.structurePattern.supportingPattern,
    tenGodFocus: topTenGods,
    strengthFocus: '扶助因子：' + (supportFactors.join('、') || '無明顯扶助') + '；壓力因子：' + (pressureFactors.join('、') || '無明顯壓力') + '。',
    elementFocus: '補強排序：' + [firstElement.displayName, secondElement.displayName, thirdElement.displayName].join(' → '),
    timingFocus,
  };
  const chartSummary = '命盤重點：' + dayPillar + '日主、' + chart.strengthAnalysis.verdict + '、' + chart.structurePattern.primaryPattern + '、用神' + chart.gods.usefulGod + '、喜神' + chart.gods.joyGod + '。';
  const summary = '第二層 易經解讀：直接讀取第一層專業命盤，不重新排盤。本命' + professionalSignals.dayMaster + '，目前優先讀取' + firstElement.displayName + '作第一補強方向。';
  const userReadableSections = [
    { title: '命盤核心', basis: '來源：第一層四柱、日主、格局。', content: chartSummary + '此段只把命盤主軸轉成一般使用者能理解的語言。' },
    { title: '格局與十神', basis: '來源：第一層格局與十神分布。', content: '第一層判定格局為' + professionalSignals.structure + '；十神主訊號為' + (topTenGods.join('、') || '分布平均') + '。這代表第二層解讀會以格局主軸與十神比例作為分析骨架。' },
    { title: '日主強弱', basis: '來源：第一層日主強弱規則。', content: chart.strengthAnalysis.explanation + professionalSignals.strengthFocus },
    { title: '五行補強排序', basis: '來源：第一層五行分層統計、喜用忌神。', content: '第二層判定補強順序為' + [firstElement.displayName, secondElement.displayName, thirdElement.displayName].join('、') + '。此排序交給第三層制定行動，不在第二層直接給補強方案。' },
    { title: '大運流年讀取', basis: '來源：第一層大運與流年資料。', content: timingFocus + '流年資料僅作節奏參考，第二層不重算歲運。' },
  ];
  const keyFindings = [chart.structureFocus, professionalSignals.structure, professionalSignals.strengthFocus, chart.gods.reason, professionalSignals.elementFocus];
  const logicTrace = [
    { step: '驗證第一層命盤', source: 'professional_chart' as const, output: 'verification.readyForInterpretation = true；checksum ' + chart.verification.checksum + '。' },
    { step: '讀取第一層四柱', source: 'professional_chart' as const, output: chart.structureFocus },
    { step: '讀取格局與十神', source: 'professional_chart' as const, output: professionalSignals.structure + '；十神：' + (topTenGods.join('、') || '分布平均') },
    { step: '讀取日主強弱', source: 'professional_chart' as const, output: professionalSignals.dayMaster + '；' + professionalSignals.strengthFocus },
    { step: '讀取五行統計', source: 'professional_chart' as const, output: professionalSignals.elementFocus },
    { step: '交給第三層', source: 'professional_chart' as const, output: '第二層只完成白話分析與排序依據，不輸出行動方案。' },
  ];
  const plainText = [summary, userReadableSections.map((section) => section.content).join(' '), '這一層只讀取第一層專業命盤並轉譯，不重新排盤、不重新起運、不直接制定補強方案。'].join(' ');

  return {
    layer: 'ai_deep_analysis',
    sourceLayer: 'professional_chart',
    sourceChecksum: checksum,
    recalculationAllowed: false,
    summary,
    plainText,
    chartSummary,
    keyFindings,
    userReadableSections,
    professionalSignals,
    logicTrace,
    elementPriority,
  };
}

function buildReinforcementItem(priority: BaziElementPriority, rank: 1 | 2 | 3, analysis: BaziDeepAnalysis): BaziReinforcementItem {
  const display = ELEMENT_DISPLAY[priority.element];
  const rankLabel = rank === 1 ? '第一補強' : rank === 2 ? '第二補強' : '第三補強';
  const intensity = rank === 1 ? 'core' : rank === 2 ? 'important' : 'follow_up';
  const sequenceNote = rank === 1 ? '先處理核心缺口，完成後才進入第二補強。' : rank === 2 ? '承接第一補強後，建立第二層穩定度。' : '最後補上第三順位，避免整體能量失衡。';
  const basis = [...priority.professionalBasis, '第二層專業訊號：' + analysis.professionalSignals.dayMaster + '。', '第二層排序依據：' + analysis.professionalSignals.elementFocus + '。'];
  return {
    rank,
    element: priority.element,
    brandElement: priority.brandElement,
    displayName: priority.displayName,
    title: rankLabel + '：' + priority.displayName,
    judgement: '易經卜卦判定：目前' + rankLabel + '為' + priority.displayName + '，補強分數 ' + priority.needScore + '。',
    action: '請補強：' + priority.displayName + '。',
    suggestion: '行動方向：先對準' + display.actionName + '元素對應的節奏、空間與日常選擇。' + sequenceNote,
    basis,
    intensity,
    sequenceNote,
  };
}

function buildReinforcementPlan(analysis: BaziDeepAnalysis): BaziReinforcementPlan {
  const checksum = analysisChecksum(analysis);
  const first = buildReinforcementItem(analysis.elementPriority[0], 1, analysis);
  const second = buildReinforcementItem(analysis.elementPriority[1] ?? analysis.elementPriority[0], 2, analysis);
  const third = buildReinforcementItem(analysis.elementPriority[2] ?? analysis.elementPriority[1] ?? analysis.elementPriority[0], 3, analysis);
  return {
    layer: 'ai_reinforcement_plan',
    sourceLayer: 'ai_deep_analysis',
    sourceChecksum: checksum,
    recalculationAllowed: false,
    principle: '易經不預測你的命運；易經卜卦判定你目前最需要補強的方向。',
    basisSummary: '第三層只讀取第二層輸出的補強排序與專業訊號：' + analysis.professionalSignals.elementFocus + '。',
    elementSequenceExplanation: '補強順序固定為：' + [first.displayName, second.displayName, third.displayName].join(' → ') + '。先補第一順位，再補第二順位，最後補第三順位。',
    first,
    second,
    third,
    priorityOrder: [first, second, third],
  };
}

function buildDataFlow(): BaziDataFlow {
  return {
    direction: 'forward_only',
    pipeline: ['\u751f\u6210\u8cc7\u6599', '\u7b2c\u4e00\u5c64\u5c08\u696d\u547d\u76e4', '\u7b2c\u4e8c\u5c64 AI \u89e3\u8b80', '\u7b2c\u4e09\u5c64 AI \u88dc\u5f37'],
    rules: {
      professionalChartOnlyBuildsChart: true,
      deepAnalysisReadsProfessionalChartOnly: true,
      reinforcementReadsDeepAnalysisOnly: true,
      noReverseFlow: true,
      noRepeatedChartCalculation: true,
    },
  };
}

const RUNTIME_HOUR_BRANCH_TO_TRADITIONAL: Record<string, CoreBranch> = {
  zi: '子',
  chou: '丑',
  yin: '寅',
  mao: '卯',
  chen: '辰',
  si: '巳',
  wu: '午',
  wei: '未',
  shen: '申',
  you: '酉',
  xu: '戌',
  hai: '亥',
};

function isCoreBranch(value: unknown): value is CoreBranch {
  return typeof value === 'string' && EARTHLY_BRANCHES.includes(value as Branch);
}

function toTraditionalCoreInput(input: BaziAnalysisInput): BaziBirthInput {
  const timeUnknown = input.timeUnknown === true || input.birthHourBranch === 'unknown' || input.birthTimeKnown === false;
  const traditionalHour = !timeUnknown && isCoreBranch(input.traditionalHour)
    ? input.traditionalHour
    : !timeUnknown && input.birthHourBranch
      ? RUNTIME_HOUR_BRANCH_TO_TRADITIONAL[input.birthHourBranch]
      : undefined;
  return {
    name: input.name,
    gender: input.gender,
    birthDate: input.birthDate,
    birthTimeKnown: !timeUnknown && Boolean(input.birthTime || traditionalHour),
    // 時辰卡帶來的時間（含早／晚子時）只要落在該時辰內就交給核心判定；不在該時辰內的殘值丟棄。
    birthTime: !timeUnknown && (!traditionalHour || timeInHourBranch(input.birthTime, traditionalHour)) ? input.birthTime || undefined : undefined,
    traditionalHour,
    birthCountry: input.country,
    birthCity: input.city,
    timezone: 'Asia/Taipei',
    calendarType: input.calendarType === 'lunar' || input.calendarType === 'LUNAR' ? 'LUNAR' : 'SOLAR',
    isLeapMonth: input.isLeapMonth,
  };
}

function corePillarToBaziPillar(label: string, source: BaziPillarModel): BaziPillar {
  return {
    label,
    stem: source.heavenlyStem,
    branch: source.earthlyBranch,
    stemElement: source.element,
    branchElement: source.branchElement,
    stemTenGod: source.tenGodStem === 'DAY_MASTER' ? '日主' : source.tenGodStem,
    hiddenStems: source.hiddenStems.map((hidden) => ({ stem: hidden.stem, element: hidden.element, tenGod: hidden.tenGod })),
  };
}

function unknownHourPillar(dayStem: Stem): BaziPillar {
  return {
    label: '時柱',
    stem: dayStem,
    branch: '子',
    stemElement: STEM_ELEMENT[dayStem],
    branchElement: '水',
    stemTenGod: '未定',
    hiddenStems: [],
  };
}

function buildBaziPillarsFromCore(core: ReturnType<typeof createBaziCore>): BaziPillars {
  const dayStem = core.pillars.day.heavenlyStem;
  return {
    year: corePillarToBaziPillar('年柱', core.pillars.year),
    month: corePillarToBaziPillar('月柱', core.pillars.month),
    day: corePillarToBaziPillar('日柱', core.pillars.day),
    hour: core.pillars.hour === 'UNKNOWN' ? unknownHourPillar(dayStem) : corePillarToBaziPillar('時柱', core.pillars.hour),
  };
}

function activePillars(pillars: BaziPillars, hourKnown: boolean) {
  return [pillars.year, pillars.month, pillars.day, ...(hourKnown ? [pillars.hour] : [])];
}

function elementStatisticsFromCore(core: ReturnType<typeof createBaziCore>, pillars: BaziPillars): BaziElementStatistics {
  const hourKnown = core.pillars.hour !== 'UNKNOWN';
  const stems = emptyElementRecord();
  const branches = emptyElementRecord();
  const hiddenStems = emptyElementRecord();
  activePillars(pillars, hourKnown).forEach((item) => {
    stems[item.stemElement] += 1;
    branches[item.branchElement] += 1;
    item.hiddenStems.forEach((hidden, index) => { hiddenStems[hidden.element] += index === 0 ? 0.6 : 0.35; });
  });
  const total = roundElementRecord(core.fiveElements.weightedStrength as Record<TraditionalElement, number>);
  const totalScore = ELEMENTS.reduce((sum, element) => sum + total[element], 0) || 1;
  const percentages = emptyElementRecord();
  ELEMENTS.forEach((element) => { percentages[element] = Number(((total[element] / totalScore) * 100).toFixed(1)); });
  return { stems: roundElementRecord(stems), branches: roundElementRecord(branches), hiddenStems: roundElementRecord(hiddenStems), total, percentages };
}

function strengthAnalysisFromCore(core: ReturnType<typeof createBaziCore>): BaziProfessionalChart['strengthAnalysis'] {
  const verdict = core.seasonalStrength.tendency === 'STRONG' ? '偏旺' : core.seasonalStrength.tendency === 'WEAK' ? '偏弱' : '中和';
  return {
    monthSeason: `${core.seasonalStrength.monthQi}氣當令`,
    supportScore: core.seasonalStrength.score,
    pressureScore: Math.max(0, 100 - core.seasonalStrength.score),
    verdict,
    explanation: `依同黨（比劫＋印星）占五行加權比例（含全部藏干與月令加權）${Math.round(core.seasonalStrength.partyShare * 1000) / 10}%判定，${BAZI_STRENGTH_METHOD.strongMinimum * 100}%以上偏旺、${BAZI_STRENGTH_METHOD.weakMaximum * 100}%以下偏弱，日主為${verdict}。`,
  };
}

function luckCyclesFromCore(core: ReturnType<typeof createBaziCore>, dayStem: Stem): BaziLuckCycle[] {
  if (core.daYun === 'NOT_CALCULATED') return [];
  const direction = core.daYunMeta === 'NOT_CALCULATED' ? undefined : core.daYunMeta.direction === 'FORWARD' ? 'forward' as const : 'backward' as const;
  return core.daYun.map((item) => ({
    ageRange: `${item.startAge}-${item.endAge}歲`,
    startAge: item.startAge,
    endAge: item.endAge,
    startYear: item.startYear,
    endYear: item.startYear + Math.max(0, item.endAge - item.startAge),
    pillar: item.ganZhi,
    element: STEM_ELEMENT[item.ganZhi[0] as Stem],
    tenGod: item.stemTenGod ?? getTenGod(dayStem, item.ganZhi[0] as Stem),
    direction,
    focus: '大運由 TraditionalBaziCore 依節氣與性別順逆產生，前端只讀取不重算。',
  }));
}

function annualFortunesFromCore(core: ReturnType<typeof createBaziCore>): BaziAnnualFortune[] {
  return core.annualLuck.map((item) => ({
    year: item.year,
    pillar: item.ganZhi,
    element: STEM_ELEMENT[item.ganZhi[0] as Stem],
    tenGod: item.stemTenGod,
    focus: '流年由 TraditionalBaziCore 產生，供解讀層讀取。',
  }));
}

function buildCoreProfessionalChart(input: BaziAnalysisInput, core: ReturnType<typeof createBaziCore>): BaziProfessionalChart {
  const pillars = buildBaziPillarsFromCore(core);
  const hourKnown = core.pillars.hour !== 'UNKNOWN';
  const hiddenStems = Object.fromEntries(PILLAR_KEYS.map((key) => [key, pillars[key].hiddenStems])) as BaziProfessionalChart['hiddenStems'];
  const tenGods = Object.fromEntries(PILLAR_KEYS.map((key) => [key, {
    stem: key === 'hour' && !hourKnown ? '時辰未提供' : pillars[key].stemTenGod,
    branchMain: key === 'hour' && !hourKnown ? '時辰未提供' : pillars[key].hiddenStems[0]?.tenGod ?? '平衡',
    hidden: key === 'hour' && !hourKnown ? [] : pillars[key].hiddenStems.map((item) => item.tenGod),
  }])) as BaziProfessionalChart['tenGods'];
  const shichenIndex = hourKnown ? EARTHLY_BRANCHES.indexOf((core.pillars.hour as BaziPillarModel).earthlyBranch) : -1;
  const shichen = hourKnown ? getShichenInfo(shichenIndex) : null;
  const elementCounts = roundElementRecord(core.fiveElements.rawCount as Record<TraditionalElement, number>);
  const elementStatistics = elementStatisticsFromCore(core, pillars);
  const strengthAnalysis = strengthAnalysisFromCore(core);
  const tenGodDistribution = buildTenGodDistribution(pillars);
  const structurePattern = buildStructurePattern(pillars, hourKnown, tenGodDistribution, strengthAnalysis);
  const gods = chooseGods(elementStatistics.total, strengthAnalysis.verdict, pillars.day.stemElement);
  const luckCycles = luckCyclesFromCore(core, pillars.day.stem);
  const annualFortunes = annualFortunesFromCore(core);
  const detail = computeDetail(pillars, hiddenStems, tenGods);
  const birthTime = hourKnown ? (input.birthTime || core.calendar.normalizedDateTime.slice(11, 16)) : '';
  const inputSnapshot: BaziInputSnapshot = {
    name: input.name?.trim() || null,
    birthDate: input.birthDate,
    birthTime,
    gender: input.gender,
    country: input.country?.trim() || '台灣',
    city: input.city?.trim() || '台北',
  };
  const structureFocus = hourKnown
    ? `四柱已完成：${pillars.year.stem}${pillars.year.branch}、${pillars.month.stem}${pillars.month.branch}、${pillars.day.stem}${pillars.day.branch}、${pillars.hour.stem}${pillars.hour.branch}；時辰為${shichen?.label ?? '已提供'}。`
    : `三柱已完成：${pillars.year.stem}${pillars.year.branch}、${pillars.month.stem}${pillars.month.branch}、${pillars.day.stem}${pillars.day.branch}；時辰未提供，不冒充時柱。`;
  return {
    layer: 'professional_chart',
    generatedFrom: 'normalized_birth_input',
    recalculationAllowed: false,
    input: inputSnapshot,
    timezone: { country: inputSnapshot.country, city: inputSnapshot.city, note: `排盤採台灣標準時間（UTC+8）；出生地「${inputSnapshot.country} ${inputSnapshot.city}」目前只作記錄，尚未用於時區換算或真太陽時。` },
    calendar: {
      solarDate: core.calendar.solarDate,
      birthTime: hourKnown ? birthTime : '時辰未提供',
      birthTimeDisplay: !hourKnown ? '時辰未提供' : core.timePrecision === 'TRADITIONAL_HOUR' ? (shichen?.range ?? birthTime) : birthTime,
      inputPrecision: core.timePrecision,
      calendarType: (input.calendarType === 'lunar' || input.calendarType === 'LUNAR' ? 'lunar' : 'solar') as BaziCalendarProfile['calendarType'],
      lunarConverted: input.calendarType === 'lunar' || input.calendarType === 'LUNAR',
      trueSolarTimeApplied: false,
      shichen: hourKnown
        ? { branchIndex: shichenIndex, label: shichen?.label ?? `${(core.pillars.hour as BaziPillarModel).earthlyBranch}時`, range: shichen?.range ?? '', branch: (core.pillars.hour as BaziPillarModel).earthlyBranch }
        : { branchIndex: -1, label: '時辰未提供', range: '—', branch: 'UNKNOWN' },
      note: '正式排盤由 TraditionalBaziCore 計算，年柱以立春實刻為界，月柱以節氣為界。',
      normalizedDateTime: core.calendar.normalizedDateTime,
      lunarDate: core.calendar.lunarDate,
      solarTerm: core.calendar.solarTerm,
      solarTermTime: core.calendar.solarTermTime,
      yearBoundaryRule: core.calendar.yearBoundaryRule,
      timezone: core.calendar.timezone,
    } as BaziCalendarProfile,
    pillars,
    pillarDetails: buildPillarDetails(pillars),
    hiddenStems,
    hiddenStemStructure: buildHiddenStemStructure(pillars),
    tenGods,
    tenGodDistribution,
    dayMaster: { stem: core.dayMaster.stem, element: core.dayMaster.element, strength: core.seasonalStrength.score, level: strengthAnalysis.verdict },
    elementCounts,
    elementStatistics,
    strengthAnalysis,
    strengthFactors: buildStrengthFactors(pillars, elementStatistics.total, strengthAnalysis),
    gods,
    luckCycles,
    annualFortunes,
    structurePattern,
    structureFocus,
    verification: {
      calendarVerified: core.verification.calendarVerified,
      pillarsVerified: core.verification.pillarsVerified,
      tenGodsVerified: core.verification.tenGodsVerified,
      luckCyclesVerified: core.verification.luckCyclesVerified,
      readyForInterpretation: core.verification.readyForInterpretation,
      checksum: hashText(JSON.stringify({ pillars: core.pillars, calendar: core.calendar, engine: core.engine })),
      evidence: [
        `核心：${core.engine.name} ${core.engine.version}`,
        `年界：${core.engine.yearBoundary}；月界：${core.engine.monthBoundary}`,
        `節氣：${core.calendar.solarTerm} ${core.calendar.solarTermTime}`,
      ],
      failedReasons: core.verification.issues,
    },
    detail,
    engine: core.engine,
    chartMode: core.chartMode,
    timePrecision: core.timePrecision,
    traditionalCore: core,
    kongWang: core.kongWang,
    voidBranches: core.kongWang,
    twelveStages: core.twelveStages,
    interactions: core.interactions,
    shenSha: core.shenSha,
    mingGong: core.mingGong,
    lifePalace: core.mingGong,
    shenGong: core.shenGong,
    taiYuan: core.taiYuan,
    fetalOrigin: core.taiYuan,
    taiXi: core.taiXi,
    fetalBreath: core.taiXi,
    daYunMeta: core.daYunMeta,
    coreDaYun: core.daYun,
    coreAnnualLuck: core.annualLuck,
  } as BaziProfessionalChart;
}

export function analyzeBazi(input: BaziAnalysisInput, existingCore?: ReturnType<typeof createBaziCore>): BaziAnalysisResult {
  const coreInput = toTraditionalCoreInput(input);
  if (existingCore) assertReusableExactBaziCore(coreInput, existingCore);
  const core = existingCore ?? createBaziCore(coreInput);
  const professionalChart = buildCoreProfessionalChart(input, core);
  const aiDeepAnalysis = buildDeepAnalysis(professionalChart);
  const aiReinforcementPlan = buildReinforcementPlan(aiDeepAnalysis);

  return {
    ok: true,
    mode: 'bazi',
    moduleId: 'BAZI',
    engineVersion: `${core.engine.name}_${core.engine.version}`,
    input: professionalChart.input,
    timezone: professionalChart.timezone,
    pillars: professionalChart.pillars,
    hiddenStems: professionalChart.hiddenStems,
    tenGods: professionalChart.tenGods,
    dayMaster: professionalChart.dayMaster,
    elementCounts: professionalChart.elementCounts,
    strengthAnalysis: professionalChart.strengthAnalysis,
    gods: professionalChart.gods,
    luckCycles: professionalChart.luckCycles,
    annualFortunes: professionalChart.annualFortunes,
    structureFocus: professionalChart.structureFocus,
    aiReading: {
      summary: aiDeepAnalysis.summary,
      plainText: aiDeepAnalysis.plainText,
      chartSummary: aiDeepAnalysis.chartSummary,
      encouragement: aiReinforcementPlan.principle,
    },
    plainReading: aiDeepAnalysis.plainText,
    detail: professionalChart.detail,
    professionalChart,
    aiDeepAnalysis,
    aiReinforcementPlan,
    dataFlow: buildDataFlow(),
  };
}
