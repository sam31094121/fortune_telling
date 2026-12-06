// 流年格局名稱（後端運算，前端只顯示名稱）。
// 取名規則與命盤「補充判格」完全同一套（《子平真詮評注》月令分類，狀態 PENDING_POOL）：
//   月令是刃月 → 陽刃格；月令是祿月 → 建祿格；陰干月令本氣劫財 → 月劫格；
//   雜氣月（辰戌丑未）或單透 → 依「透出的月令藏干十神」取名。
// 逐年的差別只有一處：把「該年流年天干」也算進透出的天干（月令分類與會支／兼用透干條件都用這組透干）。月令條件（陽刃、建祿、月劫）
// 不看透干，所以每年名稱不變，不會把戊日午月誤稱「劫財格」。本站取法，不冒稱古籍逐年條文。

export const ANNUAL_PATTERN_VERSION = 'ANNUAL_PATTERN_NAME_20261204_V2';
export const ANNUAL_PATTERN_STATUS = 'PENDING_POOL';

export interface PatternRules {
  ordinary: readonly string[];
  zaqi: readonly string[];
  lu: Readonly<Record<string, string>>;
  /** 陽刃表：日干 → 刃月地支。 */
  yangren: Readonly<Record<string, string>>;
  yangrenTitle: string;
  pendingText: string;
  /** 四正月（子午卯酉）的本氣天干，缺少時用月令藏干第一位。 */
  cardinalBase?: Readonly<Record<string, string>>;
}

export interface PatternNameInput {
  dayStem: string;
  dayYinYang: '陽' | '陰';
  monthBranch: string;
  /** 月令藏干，依本氣、中氣、餘氣順序。 */
  monthHidden: ReadonlyArray<{ stem: string; tenGod: string }>;
  /** 已透出的天干（年干、月干、時干；流年再加該年天干）。 */
  exposedStems: readonly string[];
  rules: PatternRules;
}

/** 命盤與流年共用的取名函式：回傳格名清單與取名依據。 */
export function classifyPatternNames(input: PatternNameInput): { names: string[]; basis: string } {
  const { rules, dayStem, monthBranch, monthHidden } = input;
  if (rules.yangren[dayStem] === monthBranch) return { names: [rules.yangrenTitle], basis: 'MONTH_YANGREN' };
  if (rules.lu[dayStem] === monthBranch) return { names: ['建祿格（月令條件）'], basis: 'MONTH_LU' };
  if (input.dayYinYang === '陰' && !rules.zaqi.includes(monthBranch) && monthHidden[0]?.tenGod === '劫財') {
    return { names: ['月劫格（月令條件）'], basis: 'MONTH_JIE' };
  }
  const exposed = new Set(input.exposedStems);
  const candidates = monthHidden.filter(h => exposed.has(h.stem) && rules.ordinary.includes(h.tenGod));
  if (rules.zaqi.includes(monthBranch)) {
    if (candidates.length) return { names: [...new Set(candidates.map(h => h.tenGod + '格'))], basis: 'ZAQI_EXPOSED' };
    return { names: [...new Set(monthHidden.filter(h => rules.ordinary.includes(h.tenGod)).map(h => h.tenGod + '格'))], basis: 'ZAQI_NO_EXPOSE' };
  }
  if (candidates.length === 1) return { names: [candidates[0].tenGod + '格'], basis: 'SINGLE_EXPOSED' };
  // 與命盤補充判格同一套補完規則（八字.json supplementaryCompletion20261206）：
  // 非雜氣月多透取藏干順序最前者；無透取月令本氣，本氣是比劫則不取格。
  const baseStem = rules.cardinalBase?.[monthBranch] ?? monthHidden[0]?.stem;
  if (candidates.length > 1) {
    const ordered = [...monthHidden].sort((a, b) => Number(b.stem === baseStem) - Number(a.stem === baseStem));
    const strongest = ordered.find(h => candidates.some(c => c.stem === h.stem));
    return strongest ? { names: [strongest.tenGod + '格'], basis: 'MULTI_EXPOSED_STRONGEST' } : { names: [], basis: 'UNRESOLVED' };
  }
  const baseGod = monthHidden.find(h => h.stem === baseStem);
  if (baseGod && rules.ordinary.includes(baseGod.tenGod)) return { names: [baseGod.tenGod + '格'], basis: 'MONTH_BASE_UNEXPOSED' };
  return { names: [], basis: 'BASE_IS_BIJIE' };
}

export interface AnnualPattern {
  /** 這一年的格局名稱；沒有可取的名稱時為 null，前端顯示後端給的待判定字樣。 */
  name: string | null;
  displayText: string;
  basis: string;
  flowStem: string;
  version: string;
  sourceStatus: string;
}

export function buildAnnualPattern(input: Omit<PatternNameInput, 'exposedStems'> & { natalExposedStems: readonly string[]; flowStem: string; ready: boolean; /** 該年會支／兼用透干條件：exposed 已含流年天干時的命中標籤。 */ meetingLabels?: readonly string[] }): AnnualPattern {
  const base = { version: ANNUAL_PATTERN_VERSION, sourceStatus: ANNUAL_PATTERN_STATUS, flowStem: input.flowStem };
  if (!input.ready) return { ...base, name: null, displayText: '資料核對未通過', basis: 'BLOCKED_CORE' };
  const year = classifyPatternNames({ ...input, exposedStems: [...input.natalExposedStems, input.flowStem] });
  // 該年多透一個藏干而判不出單一格名時，沿用本命盤的格名，不留空白。
  const natal = classifyPatternNames({ ...input, exposedStems: input.natalExposedStems });
  // 流年天干讓原本單透變成多透時，沿用本命已定的格名（流年只是路過，不改本命格）。
  const keepNatal = year.basis === 'MULTI_EXPOSED_STRONGEST' && natal.names.length > 0 && natal.basis !== 'MULTI_EXPOSED_STRONGEST';
  const names = !keepNatal && year.names.length ? year.names : natal.names;
  const basis = !keepNatal && year.names.length ? year.basis : natal.names.length ? 'NATAL_FALLBACK' : year.basis;
  // 會支／兼用透干與補充判格同一套：排在月令分類之後。流年天干若觸發排除，該年不沿用本命命中。
  const merged: string[] = [];
  for (const label of [...names, ...(input.meetingLabels ?? [])]) {
    if (label && !merged.includes(label)) merged.push(label);
  }
  const mergedBasis = names.length ? basis : merged.length ? 'MEETING_CONDITION' : basis;
  if (!merged.length) return { ...base, name: null, displayText: input.rules.pendingText, basis: mergedBasis };
  const shown = merged.map(n => n.replace('（月令條件）', '')).join('、');
  return { ...base, name: shown, displayText: shown, basis: mergedBasis };
}
