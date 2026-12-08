/**
 * 鬼魅阿修羅 — 後端顯示組裝（server-only）
 *
 * 客戶生辰 → calculateDualChart（既有八字／紫微／神煞後端，未改）
 * → buildGhostAsuraReading（既有 adapter → registry → translator → narrative → battle → guard，未改）
 * → 本檔只把管線輸出原樣搬進可直接顯示的文字契約（四柱欄位分組沿用原卡片規則），不改寫、不摘要。
 *
 * 前端不得引用本檔；`server-only` 會讓任何 client bundle 引用直接編譯失敗。
 * features/ghost-asura 本身仍被 node 測試直接載入，故不在那裡加 server-only，改由本包裝層守門。
 */

import { buildLifeStageView } from '@/lib/ghost-asura-life-stages';
import 'server-only';
import { buildReadingGuidance } from './asura-reading-guidance';
import { Solar } from 'lunar-typescript';
import { calculateDualChart, type DualChartResult } from '@/lib/dual-chart';
import { createZiweiAstrolabe, hourToTimeIndex } from '@/lib/ziwei/engine';
import { buildFlowYearShenSha, buildAnnualShenSha, annualTwelveAt } from '@/lib/dual-chart-iching-shensha';
import { flowYearAt, yearPillarOf, createBaziCore, computeInteractions, calculateTenGod, HIDDEN_STEM_DICTIONARY, type BaziInteraction, type BaziPillarModel, type Stem, type Branch } from '@/lib/bazi/engine';
import { asuraDeepScrub, asuraScrub, ASURA_FORBIDDEN_TERMS, ASURA_GANZHI_PAIR } from '@/lib/asura-display-alias';
import { AsuraSkillError, asuraPlainLineOf, resolveAsuraInterpretation } from '@/features/ghost-asura/skill';
import { ASURA_PLAIN, ASURA_TIMELINE, ASURA_VOICE, TIME_VOICE, composeTime, type AsuraPillarKey, type AsuraWhen, voiceLead } from '@/lib/server/ghost-asura-voice';
import { analyzePersona, runNatureGates } from '@/lib/server/ghost-asura-persona';
import ownerGold from "@/docs/技能戰鬥檔案/鬼魅阿修羅/業主含金量話術-100句.json";
import { AGE_BRIDGE_KIND, PALACE_VERSE_ONION, PALACE_VERSE_SUIQIAN } from '@/lib/server/ghost-asura-translation-layer';
import { asuraLinkStory, asuraTranslateDisplay, buildAgeTimeline, buildDecreeAnchors, buildPinnedSummary, buildTimelineDecree, sanitizeViewerName, toPublic, translateAsNature, type AgeTimelineViewer, type PalaceVerseCell } from '@/lib/server/ghost-asura-translation-layer';
import type { AsuraNatureCardServer } from '@/lib/ghost-asura-nature-contract';
import { completeAsuraColumns, completeAsuraStats } from '@/lib/server/ghost-asura-supplement-seals';
import { goldWordingViewFor, ownerGoldClosingViewFor } from '@/lib/ghost-asura-gold-wording';
import {
  buildGhostAsuraReading,
  GHOST_ASURA_UI,
  PILLAR_UI,
  type GhostAsuraDisplayItem,
  type GhostAsuraPillarKey,
  type GhostAsuraReading,
} from '@/features/ghost-asura';
import {
  ASURA_DISPLAY_CONTRACT,
  type AsuraDisplay,
  type AsuraDisplaySection,
  type AsuraDisplayColumn,
  type AsuraDisplayRestGroup,
  type AsuraDisplayAudit,
  type AsuraDisplayEntry,
  type AsuraDisplaySeal,
  type AsuraAgeGate,
} from '@/lib/ghost-asura-display-contract';

const PILLAR_ORDER: GhostAsuraPillarKey[] = ['year', 'month', 'day', 'hour'];
const HOUR_BRANCHES = new Set(['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai', 'unknown', 'pending']);

const CONCRETE_BRANCHES = new Set(['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai']);
/** 時辰未知時的預設：子時（早子 00:00，出生當日）。 */
export const ASSUMED_HOUR_TIME = '00:00';
export const ASSUMED_HOUR_LABEL = '子時' as const;
export const HOUR_ASSUMED_NOTE = '時辰未知，以子時排。';
export const ASURA_MIN_AGE = 18 as const;
export const ASURA_AGE_GATE_LABEL = '18 歲禁忌｜未滿 18 歲禁止進入';
export const ASURA_AGE_WITHHELD_MESSAGE =
  '本卡設有 18 歲禁忌限制：須同時滿足今日實歲與查詢日期實歲滿 18 歲（以過完生日當日為準），未滿 18 歲暫不展開過去、現在、未來三時段戰局。';

function calcCompletedAge(birthYmd: string, refYmd: string): { age: number; birthdayPassed: boolean } {
  const [by, bm, bd] = birthYmd.split('-').map(Number);
  const [ry, rm, rd] = refYmd.split('-').map(Number);
  const birthdayPassed = rm > bm || (rm === bm && rd >= bd);
  const age = Math.max(0, ry - by - (birthdayPassed ? 0 : 1));
  return { age, birthdayPassed };
}

/**
 * 鬼魅阿修羅專屬 18 歲禁忌守門：同時檢查「今日（Asia/Taipei）實歲」與「查詢日期（targetDate）實歲」。
 * 兩者皆須滿 18 歲（過完生日當日始加 1 歲）方回傳 AVAILABLE；任一未達標即回傳 WITHHELD 與中性提示。
 */
export function evaluateAsuraAgeGate(
  birthDate: string | undefined,
  targetDate?: string | undefined,
  now: Date = new Date(),
): AsuraAgeGate {
  const todayTaipei = new Date(now.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
  const effectiveTarget =
    typeof targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(targetDate.trim())
      ? targetDate.trim()
      : todayTaipei;
  if (typeof birthDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate.trim())) {
    return {
      status: 'WITHHELD',
      minimumAge: ASURA_MIN_AGE,
      label: ASURA_AGE_GATE_LABEL,
      todayTaipei,
      targetDate: effectiveTarget,
      todayAge: 0,
      targetAge: 0,
      birthdayPassedToday: false,
      birthdayPassedOnTarget: false,
      message: ASURA_AGE_WITHHELD_MESSAGE,
    };
  }
  const cleanBirth = birthDate.trim();
  const todayCheck = calcCompletedAge(cleanBirth, todayTaipei);
  const targetCheck = calcCompletedAge(cleanBirth, effectiveTarget);
  const eligible =
    cleanBirth <= todayTaipei &&
    cleanBirth <= effectiveTarget &&
    todayCheck.age >= ASURA_MIN_AGE &&
    targetCheck.age >= ASURA_MIN_AGE;
  return {
    status: eligible ? 'AVAILABLE' : 'WITHHELD',
    minimumAge: ASURA_MIN_AGE,
    label: ASURA_AGE_GATE_LABEL,
    todayTaipei,
    targetDate: effectiveTarget,
    todayAge: todayCheck.age,
    targetAge: targetCheck.age,
    birthdayPassedToday: todayCheck.birthdayPassed,
    birthdayPassedOnTarget: targetCheck.birthdayPassed,
    message: eligible ? null : ASURA_AGE_WITHHELD_MESSAGE,
  };
}

/**
 * 只收既有阿修羅表單會送的欄位；曆法與時區沿用既有頁面固定值。
 * 時辰未知（birthTime 空白／'unknown'、timeUnknown、birthHourBranch 為 unknown/pending、或「不知道時辰」）
 * → 不留空、不要求補填：以子時（早子 00:00，出生當日）排，並標 hourAssumed: true。
 * 為何是 00:00 而非 23:00：lib/bazi/engine.ts 用 setSect(2)（晚子 23:00 日柱不換日、時柱起子）；
 * 00:00 一定落在出生當日的子時，23:00 雖時支同為子，卻依晚子規則另算時干，故取 00:00。
 * 只改輸入，不動任何引擎與計算。
 */
export function normalizeAsuraInput(raw: unknown): Record<string, unknown> {
  const body = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const input: Record<string, unknown> = {
    calendarType: 'solar',
    timezone: 'Asia/Taipei',
  };
  if (typeof body.birthDate === 'string') input.birthDate = body.birthDate.trim().slice(0, 10);
  if (typeof body.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.targetDate.trim())) input.targetDate = body.targetDate.trim();
  const time = typeof body.birthTime === 'string' ? body.birthTime.trim().slice(0, 7) : '';
  const branch = typeof body.birthHourBranch === 'string' ? body.birthHourBranch : '';
  const hourUnknown =
    body.hourAssumed === true ||
    body.timeUnknown === true ||
    body.birthTimeKnown === false ||
    branch === 'unknown' ||
    branch === 'pending' ||
    ((time === '' || time.toLowerCase() === 'unknown') && !CONCRETE_BRANCHES.has(branch));
  if (hourUnknown) {
    input.birthTime = ASSUMED_HOUR_TIME;
    input.birthHourBranch = 'zi';
    input.hourAssumed = true;
  } else {
    if (time) input.birthTime = time.slice(0, 5);
    if (HOUR_BRANCHES.has(branch)) input.birthHourBranch = branch;
  }
  if (body.gender === 'male' || body.gender === 'female') input.gender = body.gender;
  if (typeof body.name === 'string') input.name = body.name.slice(0, 60);
  if (body.identityTarget === 'self' || body.identityTarget === 'guest') input.identityTarget = body.identityTarget;
  else if (body.analysisTarget === 'self' || body.analysisTarget === 'guest') input.identityTarget = body.analysisTarget;
  else input.identityTarget = 'self';
  return input;
}

/**
 * 既有管線中的佔位／不完整文案（features/ghost-asura/uiText.ts GHOST_ASURA_UI，narrative.ts 缺話術時填入）。
 * 只用來判斷「是不是真實文案」，不改寫任何文字。
 */
const PLACEHOLDER_COPY = new Set<string>([
  GHOST_ASURA_UI.noReading,
  GHOST_ASURA_UI.wordingGapHint,
  GHOST_ASURA_UI.pendingHint,
  GHOST_ASURA_UI.pendingBackendHint,
  GHOST_ASURA_UI.pendingNeutralLabel,
  GHOST_ASURA_UI.incompleteBanner,
]);

/** 真實文案才回傳原字串；空白或佔位字回傳 null。 */
export function realCopy(text: string | null | undefined): string | null {
  if (typeof text !== 'string') return null;
  const trimmed = text.trim().replace(/[。.]$/, '');
  if (!trimmed) return null;
  for (const placeholder of PLACEHOLDER_COPY) {
    if (trimmed === placeholder.replace(/[。.]$/, '')) return null;
  }
  return text;
}

type DropReason = 'dormant' | 'pending' | 'no-pillar' | 'not-cross-verified' | 'placeholder';

function dropReason(item: GhostAsuraDisplayItem, crossChecked: boolean): DropReason {
  if (item.sealStatus === 'dormant') return 'dormant';
  if (item.sealStatus !== 'awakened') return 'pending';
  if (item.pillarLabels.length === 0) return 'no-pillar';
  if (!crossChecked) return 'not-cross-verified';
  return 'placeholder';
}

/**
 * 交叉精準對上：只讀既有後端欄位 specialStars.rules[id]（不改任何狀態）。
 * 依 docs/技能戰鬥檔案/八字/shensha-rule-integrity/SKILL.md 第 15 行與 references/參考命盤取法.md 第 6 行：
 * 只有 status === 'VERIFIED' 可稱「已通過交叉比對」；PENDING_POOL＋referenceMethod 不得寫成已通過。
 */
export function crossCheckedRuleIds(result: unknown): Set<string> {
  const ids = new Set<string>();
  const rules = (result as { specialStars?: { rules?: Record<string, unknown> } } | null)?.specialStars?.rules;
  if (!rules || typeof rules !== 'object') return ids;
  for (const [id, raw] of Object.entries(rules)) {
    const rule = raw as { status?: unknown; referenceMethod?: unknown } | null;
    if (rule && rule.status === 'VERIFIED' && rule.referenceMethod !== true) ids.add(id);
  }
  return ids;
}

/** 命中＝印記覺醒且後端給了柱位；有真實文案＝短宣告、核心、判語至少一項不是佔位字。 */
export function isQualifyingHit(item: GhostAsuraDisplayItem): boolean {
  if (item.sealStatus !== 'awakened' || item.pillarLabels.length === 0) return false;
  return Boolean(realCopy(item.shortDeclaration) || realCopy(item.coreMeaning) || realCopy(item.verdict));
}

function toSeal(item: GhostAsuraDisplayItem): AsuraDisplaySeal {
  const clash = [item.battleSignificance, item.verdict].filter(Boolean).join(' ');
  return {
    id: item.resultId,
    name: item.displayName,
    tone: item.sealStatus,
    sealLabel: item.sealLabel,
    declaration: item.sealStatus === 'pending' ? null : item.shortDeclaration,
    meaning: item.sealStatus === 'pending' ? item.pendingReason ?? GHOST_ASURA_UI.pendingHint : item.coreMeaning,
    clash: item.sealStatus === 'pending' || !clash ? null : clash,
  };
}

/* ── 時間軸（過去／現在／未來）各自的觸發來源 ──────────────────────────────
 * 只用既有後端：大運＝result.bazi.luckCycles（lib/bazi/engine.ts getYun，sect 2，起運不改）；
 * 運／歲觸發＝lib/dual-chart-iching-shensha.ts buildFlowYearShenSha（既有「流年干支當第五柱」取法，
 * 本卡同一函式也用於大運干支；未改任何規則、registry、gate）。
 * 流年以立春為界；「今天」以 Asia/Taipei 計。
 *   過去＝本命已醒＋已走完的大運＋出生那一歲起至今年立春前的每一個流年
 *   現在＝只看今年（今年立春至明年立春）的流年＋今年所在的大運
 *   未來＝明年立春起 10 個流年＋涵蓋這 10 年的大運
 */
export const FUTURE_FLOW_YEARS = 10;
type Trigger = { id: string; source: 'natal' | 'luck' | 'flow'; ganZhi: string; year: number };
export interface AsuraTimeAxis {
  todayTaipei: string;
  flowYear: number;
  flowGanZhi: string;
  ageShi: number;
  ageXu: number;
  past: { luck: string[]; flowYears: [number, number] | null; triggers: Trigger[] };
  present: { luck: string[]; flowYears: [number, number]; triggers: Trigger[] };
  future: { luck: string[]; flowYears: [number, number]; triggers: Trigger[] };
}

const yearGanZhi = (year: number) => yearPillarOf(year).ganZhi;
/** 某日落在哪一個「立春年」（立春前屬前一年）。 */
function liChunYearOf(y: number, m: number, d: number): { year: number; ganZhi: string } {
  const year = flowYearAt(y, m, d);
  return { year, ganZhi: yearGanZhi(year) };
}

export function computeTimeAxis(result: DualChartResult, gender: 'male' | 'female', now: Date = new Date()): AsuraTimeAxis | null {
  const r = result as unknown as {
    core: Parameters<typeof buildFlowYearShenSha>[0];
    bazi: { input?: { birthDate?: string }; professionalChart: { traditionalInterpretationGate?: Parameters<typeof buildFlowYearShenSha>[1] }; luckCycles?: Array<{ pillar: string; startYear: number; endYear: number }> };
    specialStars: { flow?: { state?: string } };
  };
  const gate = r.bazi.professionalChart.traditionalInterpretationGate;
  const birth = String(r.bazi.input?.birthDate ?? '');
  const lucks = r.bazi.luckCycles ?? [];
  if (!gate || !/^\d{4}-\d{2}-\d{2}$/.test(birth) || lucks.length === 0) return null;
  const check = { passed: r.specialStars.flow?.state === 'READY', mismatches: [] as string[] };
  const touched = (year: number, ganZhi: string) => buildFlowYearShenSha(r.core, gate, gender, check, { year, ganZhi })?.touched.map((t) => t.id) ?? [];

  const today = new Date(now.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
  const [ty, tm, td] = today.split('-').map(Number);
  const [by, bm, bd] = birth.split('-').map(Number);
  const flowNow = liChunYearOf(ty, tm, td);
  const flowBirth = liChunYearOf(by, bm, bd);
  const birthdayPassed = tm > bm || (tm === bm && td >= bd);
  const ageShi = ty - by - (birthdayPassed ? 0 : 1);
  const ageXu = flowNow.year - flowBirth.year + 1;

  const fromLuck = (step: { pillar: string; startYear: number }): Trigger[] =>
    touched(step.startYear, step.pillar).map((id) => ({ id, source: 'luck' as const, ganZhi: step.pillar, year: step.startYear }));
  const fromFlow = (year: number): Trigger[] => {
    const ganZhi = yearGanZhi(year);
    return touched(year, ganZhi).map((id) => ({ id, source: 'flow' as const, ganZhi, year }));
  };
  const range = (a: number, b: number) => (b < a ? [] : Array.from({ length: b - a + 1 }, (_, i) => a + i));

  const pastLuck = lucks.filter((s) => s.endYear < flowNow.year);
  const nowLuck = lucks.filter((s) => s.startYear <= flowNow.year && flowNow.year <= s.endYear);
  const futA = flowNow.year + 1;
  const futB = flowNow.year + FUTURE_FLOW_YEARS;
  const futLuck = lucks.filter((s) => s.endYear >= futA && s.startYear <= futB);
  const pastYears = range(flowBirth.year, flowNow.year - 1);
  return {
    todayTaipei: today,
    flowYear: flowNow.year,
    flowGanZhi: flowNow.ganZhi,
    ageShi,
    ageXu,
    past: {
      luck: pastLuck.map((s) => `${s.pillar}（${s.startYear}–${s.endYear}）`),
      flowYears: pastYears.length ? [pastYears[0], pastYears[pastYears.length - 1]] : null,
      triggers: [...pastLuck.flatMap(fromLuck), ...pastYears.flatMap(fromFlow)],
    },
    present: {
      luck: nowLuck.map((s) => `${s.pillar}（${s.startYear}–${s.endYear}）`),
      flowYears: [flowNow.year, flowNow.year],
      triggers: [...nowLuck.flatMap(fromLuck), ...fromFlow(flowNow.year)],
    },
    future: {
      luck: futLuck.map((s) => `${s.pillar}（${s.startYear}–${s.endYear}）`),
      flowYears: [futA, futB],
      triggers: [...futLuck.flatMap(fromLuck), ...range(futA, futB).flatMap(fromFlow)],
    },
  };
}

export function toAsuraDisplay(
  reading: GhostAsuraReading,
  crossChecked: ReadonlySet<string>,
  options: { hourAssumed?: boolean; timeAxis?: AsuraTimeAxis | null; targetName?: string | null; identityTarget?: 'self' | 'guest' | null; declaredSex?: 'MALE' | 'FEMALE' | null; birthDate?: string; now?: Date } = {},
): AsuraDisplay {
  const hourAssumed = options.hourAssumed === true;
  const columns: AsuraDisplayColumn[] = PILLAR_ORDER.map((key) => {
    const label = PILLAR_UI[key].label;
    const seals = reading.items
      .filter((item) => item.sealStatus === 'awakened' && item.pillarLabels.includes(label))
      .map(toSeal);
    return {
      key,
      heading: PILLAR_UI[key].traditional,
      lead: seals[0]?.name ?? '暫無命中',
      countText: `共 ${seals.length} 枚印記`,
      seals,
      life: buildLifeStageView(key, options.birthDate, options.now ?? new Date(), seals.length),
    };
  });

  const restOf = (status: 'dormant' | 'pending') => reading.items.filter((item) => item.sealStatus === status).map(toSeal);
  const dormantSeals = restOf('dormant');
  const pendingSeals = restOf('pending');
  const rest: AsuraDisplayRestGroup[] = [
    // 沉眠印記已隱藏（2026-10-06）
    // { key: 'dormant' as const, heading: `沉眠印記（${dormantSeals.length}項）`, note: '本次無落印柱位', seals: dormantSeals },
    { key: 'pending' as const, heading: `待校核印記（${pendingSeals.length}項）`, note: '印記待校核', seals: pendingSeals },
  ].filter((group) => group.seals.length > 0);

  // 上方統計＝下方清單：覺醒依柱位列在四柱（落多柱者各柱各列一次），沉眠與待校核列在「其餘印記」。
  const columnRows = columns.reduce((sum, column) => sum + column.seals.length, 0);
  const listedDistinct = new Set([
    ...columns.flatMap((column) => column.seals.map((seal) => seal.id)),
    ...dormantSeals.map((seal) => seal.id),
    ...pendingSeals.map((seal) => seal.id),
  ]).size;
  const awakenedListed = new Set(columns.flatMap((column) => column.seals.map((seal) => seal.id))).size;
  const listingOk =
    awakenedListed === reading.awakenedCount &&
    dormantSeals.length === reading.dormantCount &&
    pendingSeals.length === reading.pendingCount &&
    listedDistinct === reading.items.length;
  const placementsById = new Map<string, number>();
  for (const column of columns) for (const seal of column.seals) placementsById.set(seal.id, (placementsById.get(seal.id) ?? 0) + 1);
  const multiPlaceKinds = [...placementsById.values()].filter((n) => n >= 2).length;
  const total = reading.items.length;
  const statsLines = [
    `這次共檢查 ${total} 種印記：${reading.awakenedCount} 種覺醒＋${reading.dormantCount} 種沉眠${reading.pendingCount > 0 ? `＋${reading.pendingCount} 種待校核` : ''}＝${total} 種。`,
    reading.awakenedCount > 0
      ? multiPlaceKinds > 0
        ? `覺醒的 ${reading.awakenedCount} 種，依所在位置列在上方四柱清單。其中 ${multiPlaceKinds} 種同時落在不只一處，所以清單共列 ${columnRows} 處，但仍是 ${reading.awakenedCount} 種，不是 ${columnRows} 種。`
        : `覺醒的 ${reading.awakenedCount} 種，依所在位置列在上方四柱清單，每種只落在一處。`
      : '',
    // 沉眠印記說明已隱藏（2026-10-06）
    // reading.dormantCount > 0 ? `沉眠的 ${reading.dormantCount} 種沒有落在任何位置，列在「沉眠印記」，點開可逐項查看。` : '',
    reading.pendingCount > 0 ? `待校核的 ${reading.pendingCount} 種還不能確定有沒有出現，列在「待校核印記」。` : '',
  ].filter(Boolean);
  const statsHint = statsLines.join('');

  const failed = reading.guard.status === 'FAILED';
  const pendingNames = reading.pendingEntries.slice(0, 8).map((entry) => entry.label || entry.resultId);
  const alert = !failed && !listingOk
    ? '清單與統計暫時對不上，請重新讀取後再看。'
    : failed
    ? [
        GHOST_ASURA_UI.incompleteBanner,
        reading.pendingEntries.length > 0
          ? `待補 ${reading.pendingEntries.length} 筆：${pendingNames.join('、')}${reading.pendingEntries.length > 8 ? '…' : ''}`
          : '',
      ].filter(Boolean).join(' ')
    : null;

  const bf = reading.battleField;
  const battleRows: AsuraDisplayEntry[] = (
    [
      ['主戰魂', bf.mainSoul],
      ['主要護印', bf.mainGuardian],
      ['主要劫印', bf.mainTribulation],
      ['主要陰影', bf.mainShadow],
      ['魅緣力量', bf.charmPower],
      ['權勢力量', bf.authorityPower],
      ['財庫力量', bf.treasurePower],
      ['移動力量', bf.movementPower],
      ['突破口', bf.breakthrough],
      ['戰局宣判', bf.finalVerdict],
    ] as const
  ).map(([label, text]) => ({ label, text }));

  // 三格（過去／現在／未來）只輸出「命中（印記覺醒且有柱位）＋交叉精準對上＋有真實文案」的印記；
  // 沉眠、待校核、文案為佔位字的一律不輸出（前端不再篩選，照印）。只做輸出挑選，不改任何判定。
  // 交叉精準對上＝管線自身 provenance.verifiedRuleIds ∩ 後端 rules 的 VERIFIED（非自家取法）。
  const pipelineVerified = new Set(reading.provenance.verifiedRuleIds);
  const isCrossChecked = (item: GhostAsuraDisplayItem) => pipelineVerified.has(item.resultId) && crossChecked.has(item.resultId);
  const qualifying = reading.items.filter((item) => isQualifyingHit(item) && isCrossChecked(item));
  const dropped = reading.items
    .filter((item) => !qualifying.includes(item))
    .map((item) => ({ item, reason: dropReason(item, isCrossChecked(item)) }));

  // 白話：既有手寫（ASURA_PLAIN）優先；沒有才用 Skill 母版的固定核心意義。
  const plainTextOf = (id: string): string | null => ASURA_PLAIN[id] ?? asuraPlainLineOf(id);

  // 三張卡同一引擎：一段連續讀盤（依柱位人生階段排序、同柱合拍、轉場、收束）→ 白話區（每印一行，對應時間）→ 收尾金句。
  const pillarKeyOf = (item: GhostAsuraDisplayItem): AsuraPillarKey =>
    (PILLAR_ORDER.find((key) => item.pillarLabels.includes(PILLAR_UI[key].label)) ?? 'year') as AsuraPillarKey;
  const natalMarks = qualifying.map((item) => ({
    resultId: item.resultId,
    name: item.displayName,
    pillar: pillarKeyOf(item),
    fallback: [realCopy(item.shortDeclaration), realCopy(item.verdict)].filter((t): t is string => Boolean(t)),
  }));
  // 時間軸：各卡由自己的時段觸發；同一道篩選＝交叉精準對上（VERIFIED）＋有真實文案（既有核可話術）。
  const axis = options.timeAxis ?? null;
  const itemById = new Map(reading.items.map((item) => [item.resultId, item]));
  const verifiedId = (id: string) => pipelineVerified.has(id) && crossChecked.has(id);
  const approvedCopy = (item: GhostAsuraDisplayItem): string[] => {
    if (isQualifyingHit(item)) return [realCopy(item.shortDeclaration), realCopy(item.verdict)].filter((t): t is string => Boolean(t));
    // 時間觸發的印記：話術一律由 Skill 母版以編號解析（不再用顯示名稱查表）。
    // 解析失敗只會是 Skill 條目缺漏／不完整；回空陣列讓下方記成 no-copy 稽核項，不寫任何佔位字。
    try {
      const pillars = PILLAR_ORDER.filter((key) => item.pillarLabels.includes(PILLAR_UI[key].label));
      const r = resolveAsuraInterpretation(item.resultId, { pillars });
      return [realCopy(r.meaningStrong), realCopy(r.advice)].filter((t): t is string => Boolean(t));
    } catch (error) {
      if (error instanceof AsuraSkillError) return [];
      throw error;
    }
  };
  type TimeDrop = { id: string; name: string; reason: 'not-cross-verified' | 'no-copy' | 'unknown-id' };
  const timeMarks = (when: AsuraWhen, base: typeof natalMarks) => {
    const triggers = axis ? axis[when].triggers : [];
    const marks = [...base];
    const dropped: TimeDrop[] = [];
    for (const t of triggers) {
      if (marks.some((m) => m.resultId === t.id) || dropped.some((d) => d.id === t.id)) continue;
      const item = itemById.get(t.id);
      if (!item) { dropped.push({ id: t.id, name: t.id, reason: 'unknown-id' }); continue; }
      if (!verifiedId(t.id)) { dropped.push({ id: t.id, name: item.displayName, reason: 'not-cross-verified' }); continue; }
      const copy = approvedCopy(item);
      if (copy.length === 0) { dropped.push({ id: t.id, name: item.displayName, reason: 'no-copy' }); continue; }
      marks.push({ resultId: t.id, name: item.displayName, pillar: t.source === 'luck' ? 'luck' : 'flow', fallback: copy });
    }
    return { marks, dropped };
  };
  // 過去含本命底盤；現在、未來只看各自時段（沒有時間軸資料時退回本命，與舊行為相同）。
  const perCard = {
    past: timeMarks('past', natalMarks),
    present: axis ? timeMarks('present', []) : { marks: natalMarks, dropped: [] as TimeDrop[] },
    future: axis ? timeMarks('future', []) : { marks: natalMarks, dropped: [] as TimeDrop[] },
  };
  const timeSection = (
    when: AsuraWhen,
    frame: { key: AsuraDisplaySection['key']; heading: string; label: string },
  ): AsuraDisplaySection => {
    const { marks } = perCard[when];
    const reading = composeTime(when, marks, { name: options.targetName, target: options.identityTarget });
    const items: AsuraDisplayEntry[] = marks.map((mark) => ({
      id: mark.resultId,
      label: mark.name,
      text: '',
      ...(ASURA_TIMELINE[mark.resultId]
        ? { plain: ASURA_TIMELINE[mark.resultId][when].plain }
        : plainTextOf(mark.resultId)
          ? { plain: plainTextOf(mark.resultId) as string }
          : {}),
    }));
    return {
      key: frame.key,
      guidance: buildReadingGuidance(columns, reading?.blocks.flatMap(block => block.ids) ?? [], when === 'present'),
      heading: frame.heading,
      label: frame.label,
      lead: '',
      narrative: reading?.narrative ?? null,
      blocks: reading
        ? reading.blocks.map((block) => ({
            text: block.text,
            plain: block.ids.flatMap((id) => {
              const entry = items[marks.findIndex((m) => m.resultId === id)];
              return entry?.plain ? [{ label: entry.label, plain: entry.plain }] : [];
            }),
          }))
        : null,
      coda: reading?.coda ?? null,
      items,
      // 0 印：narrative／blocks／coda 皆為 null，整段不出字，前端只留卡框與標題列
    };
  };
  const hitsSection = timeSection('past', { key: 'hits', heading: '過去', label: '命中神煞' });
  const pillarsSection = timeSection('present', { key: 'pillars', heading: '現在', label: '柱位與封印' });
  const futureBase = timeSection('future', { key: 'verdict', heading: '未來', label: '阿修羅判語' });

  // 總判若提到任何未輸出的印記（或用到未輸出印記的計數），整句不輸出：被隱藏的印記不得被讀到。
  const hiddenNames = reading.items.filter((item) => !qualifying.includes(item)).map((item) => item.displayName).filter(Boolean);
  const rawLead = failed ? null : realCopy(bf.finalVerdict);
  const leadMentionsHidden = rawLead ? hiddenNames.some((name) => rawLead.includes(name)) : false;
  const leadCountsHidden = rawLead ? /^覺醒 \d+ 印；/.test(rawLead) && hiddenNames.length > 0 : false;
  const lead = rawLead && !leadMentionsHidden && !leadCountsHidden ? voiceLead(rawLead) : '';
  const verdictSection: AsuraDisplaySection = {
    ...futureBase,
    lead: axis ? '' : lead,
  };

  const audit: AsuraDisplayAudit = {
    listing: {
      total: reading.items.length,
      awakened: reading.awakenedCount,
      dormant: reading.dormantCount,
      pending: reading.pendingCount,
      columnRows,
      listedDistinct,
      ok: listingOk,
    },
    pipelineTotal: reading.items.length,
    emitted: qualifying.length,
    droppedDormant: dropped.filter((d) => d.reason === 'dormant').length,
    droppedDormantNames: dropped.filter((d) => d.reason === 'dormant').map((d) => d.item.displayName),
    droppedPendingNames: dropped.filter((d) => d.reason === 'pending').map((d) => d.item.displayName),
    droppedNoPillarNames: dropped.filter((d) => d.reason === 'no-pillar').map((d) => d.item.displayName),
    timelineMissingNames: qualifying.filter((item) => !ASURA_TIMELINE[item.resultId]).map((item) => item.displayName),
    verdictNoCopyNames: qualifying
      .filter((item) => !ASURA_TIMELINE[item.resultId] && !(ASURA_VOICE[item.resultId]?.verdict ?? realCopy(item.verdict)))
      .map((item) => item.displayName),
    droppedPending: dropped.filter((d) => d.reason === 'pending').length,
    droppedNoPillar: dropped.filter((d) => d.reason === 'no-pillar').length,
    droppedNotCrossVerified: dropped.filter((d) => d.reason === 'not-cross-verified').length,
    droppedNotCrossVerifiedNames: dropped.filter((d) => d.reason === 'not-cross-verified').map((d) => d.item.displayName),
    droppedPlaceholder: dropped.filter((d) => d.reason === 'placeholder').length,
    droppedPlaceholderNames: dropped.filter((d) => d.reason === 'placeholder').map((d) => d.item.displayName),
    leadHidden: Boolean(rawLead) && !lead,
    hourPillarNames: qualifying.filter((item) => item.pillarLabels.includes(PILLAR_UI.hour.label)).map((item) => item.displayName),
    hourDependentNames: hourAssumed
      ? qualifying.filter((item) => item.pillarLabels.includes(PILLAR_UI.hour.label)).map((item) => item.displayName)
      : [],
    timeAxis: axis
      ? {
          todayTaipei: axis.todayTaipei,
          flowYear: axis.flowYear,
          flowGanZhi: axis.flowGanZhi,
          ageShi: axis.ageShi,
          ageXu: axis.ageXu,
          cards: (['past', 'present', 'future'] as const).map((when) => ({
            when,
            luck: axis[when].luck,
            flowYears: axis[when].flowYears,
            triggered: [...new Set(axis[when].triggers.map((t) => t.id))],
            shown: perCard[when].marks.map((m) => m.name),
            dropped: perCard[when].dropped.map((d) => `${d.name}：${d.reason}`),
          })),
        }
      : null,
    plainMissingNames: qualifying.filter((item) => !ASURA_TIMELINE[item.resultId] && !plainTextOf(item.resultId)).map((item) => item.displayName),
    voiceRewritten: qualifying.filter((item) => ASURA_VOICE[item.resultId] || ASURA_TIMELINE[item.resultId]).length,
  };

  // ====== 性別表達個人化增強層 ======
  // 注入：如有性別與人格數據，生成個人化話術補充卡片
  const personalizedEnhancements: Record<string, any> = {};
  if (options.declaredSex) {
    // 預留：未來可在此注入性別表達技能生成的個人化話術
    personalizedEnhancements.declaredSex = options.declaredSex;
    personalizedEnhancements.personalizationAvailable = true;
  }

  return {
    contract: ASURA_DISPLAY_CONTRACT,
    hourAssumed,
    assumedHour: hourAssumed ? ASSUMED_HOUR_LABEL : null,
    hourNote: hourAssumed ? HOUR_ASSUMED_NOTE : null,
    title: reading.cardTitle,
    subtitle: `${GHOST_ASURA_UI.natalAsura}｜${GHOST_ASURA_UI.battleField}｜${GHOST_ASURA_UI.secretScroll}`,
    lines: ['別人還沒看見風暴，阿修羅先看見。', '命盤是戰場，不是保護區。你已經站上去了。'],
    alert,
    scrollHint: '左右滑動查看四柱，印記依柱對齊。',
    columns,
    rest,
    stats: [
      { value: String(total), label: '項印記', caption: '這次逐一檢查的種類', target: 'pillars' as const },
      { value: String(reading.awakenedCount), label: GHOST_ASURA_UI.sealAwakened, tone: 'awakened', caption: '你的命盤上有出現', ...(reading.awakenedCount > 0 ? { target: 'pillars' as const } : {}) },
      { value: String(reading.dormantCount), label: GHOST_ASURA_UI.sealDormant, tone: 'dormant', caption: '你的命盤上沒出現', ...(reading.dormantCount > 0 ? { target: 'dormant' as const } : {}) },
      { value: String(reading.pendingCount), label: GHOST_ASURA_UI.sealPending, tone: 'pending', caption: reading.pendingCount > 0 ? '還在確認中' : '沒有待確認的項目', ...(reading.pendingCount > 0 ? { target: 'pending' as const } : {}) },
    ],
    statsHint,
    statsLines,
    supplements: [
      {
        key: 'dual' as const,
        heading: GHOST_ASURA_UI.printClash,
        entries: reading.dualClashes.map((clash) => ({
          id: clash.comboId,
          title: clash.title,
          members: `${clash.memberDisplayNames.join(' ↔ ')}${clash.pillarLabel ? `｜${clash.pillarLabel}` : ''}`,
          text: clash.evidenceText,
        })),
      },
      {
        key: 'chain' as const,
        heading: GHOST_ASURA_UI.asuraChain,
        entries: reading.chains.map((chain) => ({
          id: chain.comboId,
          title: chain.title,
          members: chain.memberDisplayNames.join('、'),
          text: chain.evidenceText,
        })),
      },
    ].filter((group) => group.entries.length > 0),
    battleField: { heading: GHOST_ASURA_UI.battleField, rows: battleRows },
    sections: [hitsSection, pillarsSection, verdictSection],
    glowIds: qualifying.map((item) => item.resultId),
    audit,
    scopeNote: '印記故事用於文化象徵與自我反思，不代表心理診斷或必然發生的預言。',
    targetName: options.targetName || null,
    identityTarget: options.identityTarget || 'self',
    personalizedEnhancements, // 性別表達個人化層
  };
}

/** 生辰 → 既有後端排盤 → 既有阿修羅管線 → 顯示契約。錯誤訊息沿用既有後端的中文驗證訊息。 */
export function computeGhostAsuraDisplay(raw: unknown, now: Date = new Date()): AsuraDisplay {
  const { hourAssumed, identityTarget, targetDate, ...engineInput } = normalizeAsuraInput(raw);
  const result = calculateDualChart(engineInput);
  const timeAxis = computeTimeAxis(result, engineInput.gender === 'female' ? 'female' : 'male', now);
  const targetName = sanitizeViewerName(engineInput.name);
  const effectiveTarget = (identityTarget === 'guest' ? 'guest' : 'self') as 'self' | 'guest';

  const declaredSex = engineInput.gender === 'female' ? 'FEMALE' : engineInput.gender === 'male' ? 'MALE' : null;

  // 顯示別名層：運算結果不動，只把要上畫面的字換成阿修羅語彙（lib/asura-display-alias.ts）
  const display = asuraDeepScrub(toAsuraDisplay(buildGhostAsuraReading({ result }), crossCheckedRuleIds(result), {
    hourAssumed: hourAssumed === true,
    timeAxis,
    targetName,
    identityTarget: effectiveTarget,
    declaredSex,
    birthDate: typeof engineInput.birthDate === 'string' ? engineInput.birthDate : undefined,
    now,
  }));
  // 本性卡：四道關 → 人格解析層（主證據）→ 阿修羅翻譯層（只翻譯）→ toPublic；瀏覽器只拿 AsuraNatureCardPublic（零術語）。
  // 三卡：同一翻譯層只換字＋依 natureKey／riskKeys 加一句故事線（新增 story 欄），篩選與項目不動。
  const nature = computeNatureCard(engineInput, hourAssumed === true);
  // 話術含金量一句：後端依客戶資料從句庫挑一句，前端只照印（新增欄位，只增不改）。
  const goldWording = asuraDeepScrub(goldWordingViewFor(engineInput, hourAssumed === true));
  const goldClosing = asuraDeepScrub(ownerGoldClosingViewFor(engineInput, hourAssumed === true));
  const viewer = computeViewer(engineInput.name, typeof engineInput.birthDate === 'string' ? engineInput.birthDate : undefined, now);
  const ageGate = evaluateAsuraAgeGate(
    typeof engineInput.birthDate === 'string' ? engineInput.birthDate : undefined,
    typeof targetDate === 'string' ? targetDate : undefined,
    now,
  );
  const linked = asuraLinkStory(asuraTranslateDisplay(display), nature);
  const finalSections =
    ageGate.status === 'WITHHELD'
      ? linked.sections.map((section) => ({
          ...section,
          lead: '',
          narrative: null,
          blocks: null,
          coda: null,
          story: null,
          items: [],
        }))
      : linked.sections;
  const columns = completeAsuraColumns(linked.columns, result.specialStars.byPillar);
  return {
    ...linked,
    sections: finalSections,
    columns,
    stats: completeAsuraStats(linked.stats, linked.columns, columns),
    nature: nature ? toPublic(nature) : null,
    goldWording,
    goldClosing,
    ageGate,
    timelineDecree: buildTimelineDecree(),
    ...ageTimelineFields(ageGate.status === 'WITHHELD' ? null : computeAgeTimeline(result, now, viewer.name), viewer),
    viewer,
    annualReading: annualCustomerView(buildAsuraAnnualReading(result, now, hourAssumed === true, ageGate)),
  };
}

/** 只轉譯真正顯示的年度欄位；未有固定對應的原始盤值不得充當口語。 */
function annualCustomerView(data: NonNullable<AsuraDisplay['annualReading']>): NonNullable<AsuraDisplay['annualReading']> {
  const text = (value: string) => {
    const translated = asuraScrub(value);
    return ASURA_FORBIDDEN_TERMS.some(term => translated.includes(term)) || ASURA_GANZHI_PAIR.test(translated)
      || /[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]{2}.*(?:合|會|沖|刑|害|破)|宮內星|夫妻位/.test(translated)
      ? '暫時無法取得' : translated;
  };
  return { ...data, years: data.years.map(year => ({ ...year,
    displayAudit: { theme: year.theme, threeWaves: year.threeWaves },
    message: text(year.message),
    theme: year.theme ? text(year.theme) : undefined,
    focus: year.focus ? text(year.focus) : undefined,
    paragraphs: year.paragraphs?.map(text),
    threeWaves: year.threeWaves?.map(wave => ({ ...wave, line: text(wave.line),
      layers: wave.layers?.map(layer => ({ ...layer, title: text(layer.title), texts: layer.texts.map(text) })) })),
  })) };
}

/** Five annual choices; never substitute natal/decadal prose for unverified annual interpretation. */
/** Annual audit only: never relabel natal palace copy as an annual interpretation. */
export function buildAsuraZiweiAnnualContext(result: DualChartResult, targetDate: string) {
  if (!result.ziwei.validation.passed) return null;
  const chart = createZiweiAstrolabe(result.ziwei.birthInput);
  const scope = chart.horoscope(targetDate);
  const surrounded = scope.surroundPalaces('命宮', 'yearly');
  if (!surrounded) return null;
  const mutagen = [...scope.yearly.mutagen];
  // Same approved Quanshu rule as lib/ziwei/engine.ts; scoped to this adapter.
  if (String(scope.yearly.heavenlyStem) === '壬') mutagen[2] = '天府';
  return {
    targetDate,
    birthInput: { ...result.ziwei.birthInput },
    solarDate: scope.solarDate,
    lunarDate: String(scope.lunarDate).replace(/闰/g, '閏'),
    yearly: { ...scope.yearly, mutagen },
    // Existing engine positions only; no inferred auspiciousness or new copy.
    annualSurroundingPalaceIndices: [surrounded.target, surrounded.opposite, surrounded.wealth, surrounded.career].map(palace => palace.index),
    decadalPalaceIndex: scope.decadal.index,
    minorLimitPalaceIndex: scope.age.index,
    palaces: chart.palaces.map((palace, index) => ({
      annualName: scope.yearly.palaceNames[index],
      natalName: palace.name,
      earthlyBranch: palace.earthlyBranch,
      majorStars: palace.majorStars.map(star => ({ name: star.name, brightness: star.brightness })),
      minorStars: palace.minorStars.map(star => ({ name: star.name, brightness: star.brightness })),
    })),
    source: 'docs/技能戰鬥檔案/紫微斗數/紫微斗數.json; lib/ziwei/engine.ts; iztro@2.5.8',
    interpretationStatus: 'UNAVAILABLE_ANNUAL_MAPPING' as const,
  };
}

/** 流年十二位神煞名 → 阿修羅技能檔「歲前」層已有話術的名稱。沒有對應者一律誠實顯示暫時無法取得。 */
const ANNUAL_STAR_TO_SUIQIAN: Readonly<Record<string, string>> = { 太歲: '歲建', 喪門: '喪門', 龍德: '龍德', 白虎: '白虎', 病符: '病符', 歲破: '大耗', 死符: '小耗' };
const ANNUAL_STAR_LABELS = ['第一顆星', '第二顆星', '第三顆星（現在）', '第四顆星（未來）', '第五顆星（未來）'] as const;

/** 客人看得到的星名：死符在客戶畫面一律寫小耗（同一位置的另一名稱，來源表「死符（小耗）」，紙本也寫小耗；畫面不出現「死」字）。 */
const customerStarName = (name: string) => (name === '死符' ? '小耗' : name);

function buildAnnualYearStar(name: string, rule: string): NonNullable<NonNullable<AsuraDisplay['annualReading']>['years'][number]['yearStar']> {
  const key = ANNUAL_STAR_TO_SUIQIAN[name];
  const row = key ? PALACE_VERSE_ONION.decree[key] : undefined;
  const shownName = customerStarName(name);
  const shownRule = rule.replace(name, shownName);
  if (!key || !row) return { name: shownName, rule: shownRule, available: false, message: '這一年的星象解讀暫時無法取得。' };
  const verse = PALACE_VERSE_SUIQIAN[key];
  return {
    name: shownName, rule: shownRule, available: true,
    headline: row.headline,
    lines: [row.depth.basis.text, row.depth.basis.hook].filter(Boolean),
    action: row.depth.action[0],
    close: row.depth.close,
    wave: ({ rise: "好事", hold: "好事", cut: "壞事", loss: "壞事", clash: "壞事" } as const)[AGE_BRIDGE_KIND.decree[key] ?? "hold"],
    sourceNote: verse ? `${verse.note}${verse.sourceLevel === 'later' ? '（後世整理）' : '（古籍有載）'}` : undefined,
  };
}

/** 業主 2026-11-26 提供的含金量話術：好事／壞事／愛情各取固定子集（編號見 JSON），依「日柱＋年份」穩定輪替，同一人同一年永遠同一句。 */
const OWNER_GOLD_POOL: Readonly<Record<"好事" | "壞事" | "愛情", readonly number[]>> = {
  壞事: [1, 2, 4, 6, 13, 14, 17, 18, 20, 5],
  好事: [81, 82, 92, 93, 94, 9, 19, 79],
  愛情: [83, 84, 85, 86, 88, 89, 90, 91, 95, 96],
};
function pickOwnerGold(wave: "好事" | "壞事" | "愛情", dayPillar: string, year: number): { id: string; line: string } | undefined {
  const pool = OWNER_GOLD_POOL[wave];
  const seed = [...dayPillar].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) + year * 7 + ["好事", "壞事", "愛情"].indexOf(wave) * 3;
  const entry = ownerGold.lines[pool[seed % pool.length] - 1];
  return entry ? { id: entry.id, line: entry.line } : undefined;
}

type AnnualYear = NonNullable<AsuraDisplay["annualReading"]>["years"][number];
function buildThreeWaves(yearStar: AnnualYear["yearStar"], relations: RelationView[], love: AnnualYear["love"], seed: string, year: number): NonNullable<AnnualYear["threeWaves"]> {
  const goldLayer = (wave: "好事" | "壞事" | "愛情") => { const g = pickOwnerGold(wave, seed, year); return g ? { gold: g, layer: { title: "含金量一句", texts: [g.line] } } : { gold: undefined, layer: null }; };
  const describe = (r: RelationView) => `${r.name}（${r.participants}）撞上你的${natalOnly(r.pillars)}`;
  const waveOf = (label: "好事" | "壞事") => {
    const g = goldLayer(label);
    const mine = relations.filter(r => (label === "好事") === /合/.test(r.name));
    const starHere = yearStar?.available === true && yearStar.wave === label;
    const layers: Array<{ title: string; texts: string[] }> = [];
    if (starHere && yearStar?.lines?.length) layers.push({ title: "看見", texts: yearStar.lines });
    if (mine.length) layers.push({ title: "碰到的時刻", texts: mine.map(describe) });
    if (starHere && yearStar?.action) layers.push({ title: "怎麼做", texts: [yearStar.action] });
    if (starHere && yearStar?.close) layers.push({ title: "收尾", texts: [yearStar.close] });
    if (g.layer) layers.push(g.layer);
    let line = starHere ? (yearStar?.headline ?? "") : mine.length ? describe(mine[0]) : yearStar?.available ? "" : "暫時無法取得";
    let shown = layers;
    // 表面沒有星象句時，直接拿含金量一句當表面，不留空白，也不重複放進內層
    if ((!line || line === "暫時無法取得") && g.gold) { line = g.gold.line; shown = layers.filter(l => l.title !== "含金量一句"); }
    return { label, line, available: starHere || mine.length > 0, gold: g.gold, layers: shown };
  };
  const g = goldLayer("愛情");
  const loveLayers: Array<{ title: string; texts: string[] }> = [];
  if (love && love.facts.length > 1) loveLayers.push({ title: "宮內星", texts: love.facts.slice(1) });
  if (love?.message) loveLayers.push({ title: "解讀", texts: [love.message] });
  if (g.layer) loveLayers.push(g.layer);
  return [waveOf("好事"), waveOf("壞事"), { label: "愛情" as const, line: love?.facts[0] ?? "暫時無法取得", available: Boolean(love?.facts.length), gold: g.gold, layers: loveLayers }];
}
type RelationView = { name: string; participants: string; pillars: string };
const natalOnly = (pillars: string) => pillars.split("、").filter(p => p !== "流年").join("、");
function buildEncounter(relations: RelationView[]): NonNullable<AnnualYear["encounter"]> {
  return relations.length
    ? { lines: relations.map(r => `${r.name}（${r.participants}）撞上你的${natalOnly(r.pillars)}`), message: "這一年碰到的時刻" }
    : { lines: [], message: "這一年與你的出生四柱沒有沖、合、刑、害" };
}
function buildYearTheme(yearStar: AnnualYear["yearStar"], relations: RelationView[]): string | undefined {
  if (yearStar?.available && yearStar.headline) return yearStar.headline;
  const hit = relations.find(r => /沖/.test(r.name)) ?? relations[0];
  return hit ? `${hit.name}：這一年會撞上你的${natalOnly(hit.pillars)}` : undefined;
}

function buildAnnualLove(audit: NonNullable<ReturnType<typeof buildAsuraZiweiAnnualContext>>): NonNullable<NonNullable<AsuraDisplay["annualReading"]>["years"][number]["love"]> {
  const palace = audit.palaces.find(p => p.annualName === "夫妻");
  if (!palace) return { palace: "暫時無法取得", facts: [], message: "這一年的愛情解讀暫時無法取得。" };
  const stars = [...palace.majorStars, ...palace.minorStars].map(s => s.name).join("、");
  return { palace: palace.earthlyBranch + "宮", facts: [`流年夫妻位落在${palace.earthlyBranch}宮（本命為${palace.natalName}宮）`, stars ? `宮內星：${stars}` : "宮內無星曜"], message: "愛情的解讀暫時無法取得：技能檔尚無這一年的愛情話術。" };
}

/** 時辰沒填：年星與沖合只用年、月、日三柱（不看時辰）。生日剛好落在換年、換月交界而時辰會改變柱時，一律不算，維持暫時無法取得。 */
function buildHourUnknownYear(result: DualChartResult, year: number): Partial<AnnualYear> | null {
  // 四柱與流年干支一律走八字引擎（createBaziCore／既有流年取法），不另算：
  // 同一天分別以 00:00 與 23:59 排盤，年、月、日柱完全相同才表示時辰不影響這三柱。
  const gender = result.bazi.input.gender === "female" ? "female" : "male";
  const at = (birthTime: string) => createBaziCore({ gender, birthDate: result.bazi.input.birthDate, birthTimeKnown: true, birthTime }).pillars;
  const early = at("00:00"), late = at("23:59");
  if ((["year", "month", "day"] as const).some(key => (early[key] as BaziPillarModel).ganZhi !== (late[key] as BaziPillarModel).ganZhi)) return null;
  const natalYear = result.core.pillars.year as BaziPillarModel;
  const flowGanZhi = yearGanZhi(year);
  const star = annualTwelveAt(natalYear.earthlyBranch, flowGanZhi[1], gender);
  if (!star) return null;
  const natal = (["year", "month", "day"] as const).map(key => ({ key: key.toUpperCase(), pillar: result.core.pillars[key] as BaziPillarModel }));
  const labels: Record<string, string> = { YEAR: "年柱", MONTH: "月柱", DAY: "日柱", FLOW: "流年" };
  const scan = computeInteractions as unknown as (pillars: Array<{ key: string; heavenlyStem: string; earthlyBranch: string }>) => BaziInteraction[];
  const relations: RelationView[] = scan([...natal.map(n => ({ key: n.key, heavenlyStem: n.pillar.heavenlyStem, earthlyBranch: n.pillar.earthlyBranch })), { key: "FLOW", heavenlyStem: flowGanZhi[0], earthlyBranch: flowGanZhi[1] }])
    .filter(row => row.affectedPillars.includes("FLOW")).map(row => ({ name: row.interactionType, participants: row.participants.join("、"), pillars: row.affectedPillars.filter(k => k !== "FLOW").map(k => labels[k] ?? k).join("、") }));
  const yearStar = buildAnnualYearStar(star.name, star.rule);
  const love = { palace: "暫時無法取得", facts: [] as string[], message: "愛情要補上出生時辰才看得到。" };
  return {
    status: "PARTIAL", message: "時辰未填：先看這一年的星象與沖合，愛情要補上出生時辰才看得到。",
    yearStar, theme: buildYearTheme(yearStar, relations), encounter: buildEncounter(relations),
    threeWaves: buildThreeWaves(yearStar, relations, love, `${natalYear.heavenlyStem}${natalYear.earthlyBranch}`, year),
    love,
  };
}

export function buildAsuraAnnualReading(result: DualChartResult, now: Date, hourAssumed: boolean, ageGate: AsuraAgeGate): NonNullable<AsuraDisplay['annualReading']> {
  const today = taipeiYmd(now);
  const [currentYear, month, day] = today.split('-').map(Number);
  const birth = result.bazi.input.birthDate;
  const gate = result.bazi.professionalChart.traditionalInterpretationGate;
  const reading = buildGhostAsuraReading({ result });
  const labels: Record<string, string> = { YEAR: '年柱', MONTH: '月柱', DAY: '日柱', HOUR: '時柱', FLOW: '流年' };
  const relationView = (row: BaziInteraction) => ({ name: row.interactionType, participants: row.participants.join('、'), pillars: row.affectedPillars.map(key => labels[key] ?? key).join('、'), sourceRule: row.sourceRule });
  // The existing scanner reads only stem, branch and opaque placement keys. Keep
  // all four natal keys intact; FLOW is a separate placement, never a fake hour.
  const scan = computeInteractions as unknown as (pillars: Array<Pick<BaziPillarModel, 'heavenlyStem' | 'earthlyBranch'> & { key: string }>) => BaziInteraction[];
  return {
    title: '阿修羅秘卷',
    selectedYear: currentYear,
    years: [-2, -1, 0, 1, 2].map(offset => {
      const year = currentYear + offset;
      const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const referenceDate = `${year}-${String(month).padStart(2, '0')}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
      const age = calcCompletedAge(birth, referenceDate).age;
      const message = hourAssumed
        ? '暫時無法取得：請補齊出生時辰，才能核對這一年的解盤。'
        : ageGate.status === 'WITHHELD' || age < ASURA_MIN_AGE
        ? ASURA_AGE_WITHHELD_MESSAGE
        : '解讀暫時無法取得。';
      const base = { year, ageLabel: `${age}實歲`, isCurrent: offset === 0, heading: `${year} 年`, starLabel: ANNUAL_STAR_LABELS[offset + 2], status: 'UNAVAILABLE' as const, message };
      if (hourAssumed && ageGate.status !== 'WITHHELD' && age >= ASURA_MIN_AGE && reading.guard.status === 'PASSED') {
        const unknownHour = buildHourUnknownYear(result, year);
        if (unknownHour) return { ...base, ...unknownHour };
      }
      if (hourAssumed || ageGate.status === 'WITHHELD' || age < ASURA_MIN_AGE || !gate?.coreReady || reading.guard.status !== 'PASSED' || result.core.pillars.hour === 'UNKNOWN') return base;
      // Annual Bazi interval follows the existing Li-Chun convention. July is
      // only an in-interval lookup anchor, not a substitute birth/consultation date.
      const axis = computeTimeAxis(result, result.bazi.input.gender === 'female' ? 'female' : 'male', new Date(`${year}-07-01T04:00:00Z`));
      if (!axis || axis.flowYear !== year) return base;
      const ganZhi = axis.flowGanZhi;
      const stem = ganZhi[0] as Stem, branch = ganZhi[1] as Branch;
      const check = { passed: result.specialStars.flow.state === 'READY', mismatches: [] as string[] };
      if (!check.passed) return base;
      const annualStar = buildAnnualShenSha(result.core, gate, check, ganZhi, result.bazi.input.gender === "female" ? "female" : "male");
      const ziweiInput = result.ziwei.birthInput;
      if (ziweiInput.calendarType !== 'solar' || ziweiInput.date !== result.bazi.input.birthDate
        || ziweiInput.gender !== (result.bazi.input.gender === 'female' ? '女' : '男')
        || ziweiInput.timeIndex !== hourToTimeIndex(Number(result.bazi.input.birthTime.slice(0, 2)))) return base;
      const ziweiAnnualAudit = buildAsuraZiweiAnnualContext(result, `${year}-07-01`);
      // July lies inside both year conventions; this does not merge their boundaries.
      if (!ziweiAnnualAudit || `${ziweiAnnualAudit.yearly.heavenlyStem}${ziweiAnnualAudit.yearly.earthlyBranch}` !== ganZhi) return base;
      const pillars = PILLAR_ORDER.map(key => result.core.pillars[key] as BaziPillarModel);
      const relations = scan([...pillars, { key: 'FLOW', heavenlyStem: stem, earthlyBranch: branch }])
        .filter(row => row.affectedPillars.includes('FLOW')).map(relationView);
      const marks: Parameters<typeof composeTime>[1][number][] = [];
      for (const trigger of axis.present.triggers) {
        // Luck remains audit context; only this year's flow can select annual copy.
        if (trigger.source !== 'flow') continue;
        const rule = result.specialStars.rules[trigger.id];
        // Match the established annual shensha producer's output gate; selected
        // editions remain reference evidence, never promoted to VERIFIED.
        if (!rule?.ready || rule.outputStatus !== 'READY' || (rule.status !== 'VERIFIED' && !rule.referenceMethod)
          || marks.some(mark => mark.resultId === trigger.id)) continue;
        try {
          const copy = resolveAsuraInterpretation(trigger.id, { pillars: [] });
          const fallback = [realCopy(copy.meaningStrong), realCopy(copy.advice)].filter((line): line is string => Boolean(line));
          if (fallback.length) marks.push({ resultId: trigger.id, name: copy.displayName, pillar: 'flow', fallback });
        } catch (error) { if (!(error instanceof AsuraSkillError)) throw error; }
      }
      const annualWhen = offset < 0 ? 'past' : offset > 0 ? 'future' : 'present';
      const annualSpeech = composeTime(annualWhen, marks, { scope: 'single-year' });
      const annualWordingSource = (text: string, resultId: string): string => {
        const voice = TIME_VOICE[annualWhen];
        const pairKey = marks.map(mark => mark.resultId).sort().join('+');
        const pairIndex = marks.length === 2 ? (voice.pair[pairKey]?.indexOf(text) ?? -1) : -1;
        if (pairIndex >= 0) return `TIME_VOICE.${annualWhen}.pair[${pairKey}][${pairIndex}]`;
        const beatIndex = voice.beat[resultId]?.indexOf(text) ?? -1;
        if (beatIndex >= 0) return `TIME_VOICE.${annualWhen}.beat.${resultId}[${beatIndex}]`;
        const copy = resolveAsuraInterpretation(resultId, { pillars: [] });
        const fields = (['meaningStrong', 'advice'] as const).filter(field => realCopy(copy[field]) === text);
        if (!fields.length) throw new Error('Annual wording has no matching source field');
        return `resolveAsuraInterpretation(${resultId}, pillars=[]).${fields.join('+')}`;
      };
      const annualLineAudit: NonNullable<NonNullable<AsuraDisplay['annualReading']>['years'][number]['annualLineAudit']> = (annualSpeech?.blocks ?? []).flatMap(block => block.ids.map(resultId => ({
        year, resultId, scope: 'flow' as const, text: asuraDeepScrub(block.text),
        wordingSource: annualWordingSource(block.text, resultId),
        interpretationBasis: 'BAZI_ONLY' as const,
        sourceStatus: result.specialStars.rules[resultId]?.status,
        referenceMethod: result.specialStars.rules[resultId]?.referenceMethod === true,
      })));
      // Quanshu's explicit example only; editorial reminder, not an annual verdict.
      const palaceIndex = (branch: string) => ziweiAnnualAudit.palaces.findIndex(palace => palace.earthlyBranch === branch);
      const hasAnnualStar = (branch: string, name: string) => ziweiAnnualAudit.yearly.stars?.[palaceIndex(branch)]?.some(star => String(star.name) === name) === true;
      const youPalace = ziweiAnnualAudit.palaces[palaceIndex('酉')];
      if (result.ziwei.raw.chineseDate.startsWith('庚') && result.ziwei.lifePalace.earthlyBranch === '卯'
        && youPalace?.natalName === '遷移' && youPalace.minorStars.some(star => String(star.name) === '擎羊')
        && ziweiAnnualAudit.yearly.heavenlyStem === '庚'
        && hasAnnualStar('申', '流祿') && hasAnnualStar('酉', '流羊') && hasAnnualStar('未', '流陀')) {
        annualLineAudit.push({ year, resultId: 'ZW-ANNUAL-YANGTUO-EXAMPLE-01', scope: 'flow',
          text: TIME_VOICE.present.pair['yangren+yuanchen'][2],
          wordingSource: 'TIME_VOICE.present.pair.yangren+yuanchen[2]; ZW-RESEARCH-QUANSHU-V3-YANGTUO-01',
          interpretationBasis: 'ZIWEI_PRODUCT_REMINDER' });
      }
      const annualLines = [...new Set(annualLineAudit.map(line => line.text))];
      const yearStar = annualStar ? buildAnnualYearStar(annualStar.name, annualStar.rule) : undefined;
      const love = buildAnnualLove(ziweiAnnualAudit);
      const hasReading = annualLines.length > 0 || yearStar?.available === true;
      return { ...base, status: hasReading ? 'PARTIAL' as const : 'UNAVAILABLE' as const,
        message: hasReading ? '目前僅有部分解讀，完整解讀暫時無法取得。' : '解讀暫時無法取得。',
        yearStar,
        love,
        theme: buildYearTheme(yearStar, relations),
        encounter: buildEncounter(relations),
        threeWaves: buildThreeWaves(yearStar, relations, love, `${(result.core.pillars.day as BaziPillarModel).heavenlyStem}${(result.core.pillars.day as BaziPillarModel).earthlyBranch}`, year),
        facts: [
          { label: '年度干支（立春換年）', value: ganZhi },
          { label: '年干十神', value: calculateTenGod(result.core.dayMaster.stem, stem) },
          { label: '年支主氣十神', value: calculateTenGod(result.core.dayMaster.stem, HIDDEN_STEM_DICTIONARY[branch].primary) },
          { label: '年度神煞（原取法待原頁核對）', value: annualStar ? customerStarName(annualStar.name) : '暫時無法取得' },
          { label: '大運（既有年度區間）', value: axis.present.luck.join('、') || '此年尚無適用大運' },
        ], relations, natalRelations: result.core.interactions.map(relationView),
        paragraphs: annualLines.slice(1),
        focus: annualLines[0],
        readingSourceIds: [...new Set(annualLineAudit.map(line => line.resultId))],
        ziweiAnnualAudit,
        annualLineAudit,
      };
    }),
  };
}

/** ageTimeline 與由它推得的戰神令四卡定位（decreeAnchors）＋置頂摘要（pinnedSummary）。 */
function ageTimelineFields(ageTimeline: AsuraDisplay['ageTimeline'], viewer: AgeTimelineViewer | null = null): Pick<AsuraDisplay, 'ageTimeline' | 'decreeAnchors' | 'pinnedSummary'> {
  const enriched: AgeTimelineViewer | null = viewer && ageTimeline?.viewerLine
    ? { ...viewer, nominalAge: viewer.nominalAge ?? (/(?:虛歲)\s*(\d+)/.exec(ageTimeline.viewerLine) ? Number(/(?:虛歲)\s*(\d+)/.exec(ageTimeline.viewerLine)![1]) : null) }
    : viewer;
  return {
    ageTimeline: ageTimeline ?? null,
    decreeAnchors: buildDecreeAnchors(ageTimeline, enriched),
    pinnedSummary: buildPinnedSummary(ageTimeline, enriched),
  };
}

/** 台北今日 YYYY-MM-DD。 */
function taipeiYmd(now: Date): string {
  return new Date(now.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
}

/** 客人本人（display.viewer）：姓名清洗（sanitizeViewerName）＋今日台北實歲（calcCompletedAge，與 ageGate 同算法）。 */
export function computeViewer(rawName: unknown, birthDate: string | undefined, now: Date = new Date()): AgeTimelineViewer {
  const name = sanitizeViewerName(rawName);
  const age = typeof birthDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(birthDate) ? calcCompletedAge(birthDate, taipeiYmd(now)).age : null;
  return { name, age };
}

/**
 * 十二陣・四十八道戰痕：只搬 calculateDualChart 已算好的 ziwei.palaces[].period（與紫微命盤頁 palaceCycles 同一份），
 * 不另行排盤、不改紫微運算。虛歲＝今日（台北）農曆年 − 出生農曆年 ＋ 1（與 iztro 大限虛歲同制）。
 */
export function computeAgeTimeline(result: DualChartResult, now: Date = new Date(), viewerName: string | null = null): AsuraDisplay['ageTimeline'] {
  try {
    const palaces = (result.ziwei?.palaces ?? []) as unknown as Array<{ key: string; period?: { range?: number[]; stage?: string; boshi?: string; suiqian?: string; jiangqian?: string } | null }>;
    const cells: PalaceVerseCell[] = palaces.map((p) => ({
      palaceKey: String(p.key),
      range: [...(p.period?.range ?? [])],
      stage: String(p.period?.stage ?? ''),
      boshi: String(p.period?.boshi ?? ''),
      suiqian: String(p.period?.suiqian ?? ''),
      jiangqian: String(p.period?.jiangqian ?? ''),
    }));
    const [by, bm, bd] = String(result.ziwei?.raw?.solarDate ?? '').split('-').map(Number);
    if (!by || !bm || !bd) return null;
    const birthLunarYear = Solar.fromYmd(by, bm, bd).getLunar().getYear();
    const t = new Date(now.getTime() + 8 * 3600_000);
    const nowLunarYear = Solar.fromYmd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()).getLunar().getYear();
    const age = calcCompletedAge(`${by}-${String(bm).padStart(2, '0')}-${String(bd).padStart(2, '0')}`, taipeiYmd(now)).age;
    const nominalAge = nowLunarYear - birthLunarYear + 1;
    return buildAgeTimeline(cells, nominalAge, { name: sanitizeViewerName(viewerName), age, nominalAge });
  } catch {
    return null;
  }
}

/** 生辰 → 四道關 → analyzePersona → translateAsNature（後端完整版，含 natureKey／riskKeys／evidence）；任一關未過＝null。 */
export function computeNatureCard(engineInput: Record<string, unknown>, hourAssumed: boolean): AsuraNatureCardServer | null {
  const { birthDate, birthTime, gender } = engineInput;
  if (typeof birthDate !== 'string' || typeof birthTime !== 'string' || (gender !== 'male' && gender !== 'female')) return null;
  const run = runNatureGates({ birthDate, birthTime, gender, hourAssumed });
  const evidence = analyzePersona(run.gates, run.materials);
  if (!evidence) return null;
  try {
    return translateAsNature(evidence);
  } catch {
    return null;
  }
}
