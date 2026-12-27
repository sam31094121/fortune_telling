import { printLunarBirth } from './dual-chart-print-label';
import { buildZhongQiMingGong, flowYearAt, flowYears, calculateTenGod, BAZI_ENGINE, type BaziPillarModel, STEMS, STEM_ELEMENT, STEM_YINYANG, type Stem, type BaziShenShaItem } from './bazi/engine';
import { LunarUtil } from 'lunar-typescript';
import baziSkill from '../docs/技能戰鬥檔案/八字/八字.json';
import { getZodiacSign } from './zodiac';
import { createZiweiCore, createZiweiAstrolabe, hourToTimeIndex } from './ziwei/engine';
import { analyzeBazi } from './bazi-engine';
import { attachBaziProfessionalCoreV5, type BaziRuntimeInput } from './bazi-professional-result-v5';
import { runBaziLayer, runIChingLayer, runZiweiLayer } from './three-core-engine';
import { buildShenShaIChing } from './iching-shensha-iching';
import { buildShenShaGhost, GHOST_SEALED, sealShenShaGhost, type ShenShaGhostView, type ShenShaGhostSealed } from './iching-shensha-ghost';
import { buildShenShaAsura, type ShenShaAsuraView } from './iching-shensha-asura';

export function buildSeasonalElementDisplay(monthBranch?: string, dayStem?: Stem, pillars: BaziPillarModel[] = []) {
  const method = baziSkill.seasonalElementDisplay;
  const scores: Record<string, number> = {};
  if (dayStem) for (const pillar of pillars) {
    const add = (stem: Stem, weight: number) => { const god = calculateTenGod(dayStem, stem); scores[god] = (scores[god] ?? 0) + weight; };
    add(pillar.heavenlyStem, 1);
    for (const hidden of pillar.hiddenStems) add(hidden.stem, hidden.weight * (pillar.key === 'MONTH' ? BAZI_ENGINE.monthQiMultiplier : 1));
  }
  const total = Object.values(scores).reduce((sum, score) => sum + score, 0);
  const season = (Object.keys(method.monthGroups) as (keyof typeof method.monthGroups)[]).find(key => (method.monthGroups[key] as string[]).includes(monthBranch ?? ''));
  return { status: season ? 'CALCULATED' as const : 'INSUFFICIENT_DATA' as const,
    title: method.title, note: method.note, version: method.version, source: method.source,
    monthBranch: monthBranch ?? null, season: season ?? null,
    elements: (['木', '火', '土', '金', '水'] as const).map(element => ({ element,
      classicalText: season ? method.table[season][element] : null,
      text: season ? (method.table[season][element] === '死' ? method.displayAliases['死'] : method.table[season][element]) : method.unavailable,
      tenGodShares: dayStem && total > 0 ? STEMS.filter(stem => STEM_ELEMENT[stem] === element).map(stem => { const name = calculateTenGod(dayStem, stem); return { name, score: Number((scores[name] ?? 0).toFixed(2)), percentage: Number((((scores[name] ?? 0) / total) * 100).toFixed(1)) }; }) : [],
      tenGodText: dayStem ? STEMS.filter(stem => STEM_ELEMENT[stem] === element).map(stem => calculateTenGod(dayStem, stem)).join('、') : method.unavailable })) };
}

const sealedGhost = (view: ShenShaGhostView, reveal?: boolean): ShenShaGhostView | ShenShaGhostSealed => GHOST_SEALED && !reveal ? sealShenShaGhost(view) : view;

// 原文具名條件的有限匹配；不以三支齊備代替全局合化／成格裁決。
export function evaluateSupplementaryMeetings(input: { dayStem: string; monthBranch: string; branches: string[]; exposed: string[]; complete: boolean }) {
  return baziSkill.supplementaryClassification.meetingRules.map(rule => ({
    ruleId: rule.id, label: rule.label, sourceUrl: baziSkill.supplementaryClassification.sourceUrl,
    sourceLocation: rule.location,
    status: !input.complete ? 'INSUFFICIENT_DATA' :
      input.dayStem === rule.dayStem && input.monthBranch === rule.monthBranch &&
      rule.branches.every(branch => input.branches.includes(branch)) &&
      rule.exposedAll.every(stem => input.exposed.includes(stem)) &&
      !rule.excludedExposed.some(stem => input.exposed.includes(stem)) ? 'CONDITION_MATCHED' : 'NOT_MATCHED',
  }));
}

// 本命接續條件獨立於流年規則；分類命中不等於完整成格。
export function evaluateSupplementaryNatalContinuations(input: Parameters<typeof evaluateSupplementaryMeetings>[0]) {
  const method = baziSkill.supplementaryNatalContinuations20261206;
  return method.rules.map(rule => ({
    ruleId: rule.id, label: rule.label, sourceUrl: method.sourceUrl,
    sourceLocation: rule.location, sourceLayer: rule.layer, version: method.version,
    status: !input.complete ? 'INSUFFICIENT_DATA' :
      input.dayStem === rule.dayStem && input.monthBranch === rule.monthBranch &&
      rule.branches.every(branch => input.branches.includes(branch)) &&
      rule.exposedAll.every(stem => input.exposed.includes(stem)) &&
      !rule.excludedExposed.some(stem => input.exposed.includes(stem)) ? 'CONDITION_MATCHED' : 'NOT_MATCHED',
  }));
}

export function evaluateSupplementaryExternalGate(exposedGods: string[], complete: boolean) {
  const rule = baziSkill.supplementaryClassification.externalGate;
  const reasons = complete ? [
    ...(exposedGods.some(god => rule.officials.includes(god)) ? ['EXPOSED_OFFICIAL_OR_KILLING'] : []),
    ...(exposedGods.filter(god => rule.wealth.includes(god)).length >= rule.wealthExposureLimit ? ['MULTIPLE_EXPOSED_WEALTH'] : []),
  ] : [];
  return { version: rule.version, sourceUrl: rule.sourceUrl, chapter: rule.chapter,
    status: !complete ? 'INSUFFICIENT_DATA' : reasons.length ? 'EXCLUDED_BY_EXPLICIT_CLAUSE' : 'PENDING_JUDGMENT',
    reasons, scope: rule.scope };
}

type SupplementaryEvaluation = 'MATCHED' | 'NO_MATCH' | 'MISSING_DATA' | 'RULE_GAP' | 'ERROR';
// 無命中只有在已完整執行適用規則時才是 NOT_APPLICABLE。
export function resolveSupplementaryPatternStatus(evaluation: SupplementaryEvaluation, names: string[]) {
  const display = baziSkill.supplementaryPatternContract.display;
  const status = evaluation === 'MISSING_DATA' ? 'INSUFFICIENT_DATA' : evaluation === 'NO_MATCH' ? 'NOT_APPLICABLE' : evaluation === 'MATCHED' && names.length ? 'CALCULATED' : 'CALCULATION_ERROR';
  return { status, displayText: status === 'CALCULATED' ? names.join('、') : display[status as keyof typeof display],
    reasonCode: evaluation === 'RULE_GAP' ? 'RULE_COVERAGE_INCOMPLETE' : evaluation === 'ERROR' || evaluation === 'MATCHED' && !names.length ? 'EVALUATION_FAILED' : evaluation };
}

export interface SupplementaryPatternInput {
  dayStem?: Stem;
  monthBranch?: string;
  monthHidden: { stem: string; tenGod: string }[];
  branches: string[];
  exposedStems: string[];
  primaryPattern: string | null;
  complete: boolean;
  coreVerified: boolean;
}

// 僅補充分類引擎：輸入既有四柱證據，不重排盤、不改主格或流年。
export function calculateSupplementaryPattern(input: SupplementaryPatternInput) {
  const method = baziSkill.supplementaryNatalReferences20261204.yangrenPattern;
  const rules = baziSkill.supplementaryClassification;
  const contract = baziSkill.supplementaryPatternContract;
  const cardinal = baziSkill.supplementaryFourCardinalBase;
  const completion = baziSkill.supplementaryCompletion20261206;
  const ruleVersion = `${rules.version}+${baziSkill.supplementaryNatalContinuations20261206.version}+${contract.version}+${cardinal.version}+${completion.version}`;
  const base = {
    label: method.label, version: rules.version, ruleSet: contract.ruleSet, ruleVersion,
    primaryPattern: input.primaryPattern, sourceStatus: rules.status, sourceUrl: rules.sourceUrl,
    scope: rules.scope, exclusions: rules.exclusions, dayStem: input.dayStem ?? null, monthBranch: input.monthBranch ?? null,
    formationStatus: 'UNRESOLVED' as const,
  };
  type Evidence = { ruleId: string; sourceUrl: string; sourceLocation: string; stem?: string; tenGod?: string };
  const evidence: Evidence[] = [];
  const names: string[] = [];
  let classificationBasis = 'UNRESOLVED';
  let meetingConditions: ReturnType<typeof evaluateSupplementaryMeetings> = [];
  let natalContinuations: ReturnType<typeof evaluateSupplementaryNatalContinuations> = [];
  let externalGate = evaluateSupplementaryExternalGate([], false);
  let evaluation: SupplementaryEvaluation = 'RULE_GAP';
  try {
    if (!input.complete || !input.dayStem || !input.monthBranch || input.branches.length !== 4 || input.exposedStems.length !== 3 || !input.monthHidden.length) {
      evaluation = 'MISSING_DATA';
    } else if (!input.coreVerified) {
      evaluation = 'ERROR';
    } else {
      const { dayStem, monthBranch } = input;
      const exposed = new Set(input.exposedStems);
      const candidates = input.monthHidden.filter(h => exposed.has(h.stem) && rules.ordinary.includes(h.tenGod));
      if ((method.table as Record<string,string>)[dayStem] === monthBranch) { names.push(method.title); classificationBasis = 'MONTH_YANGREN'; }
      else if ((rules.lu as Record<string,string>)[dayStem] === monthBranch) { names.push('建祿格（月令條件）'); classificationBasis = 'MONTH_LU'; }
      else if (STEM_YINYANG[dayStem] === '陰' && !rules.zaqi.includes(monthBranch) && input.monthHidden[0].tenGod === '劫財') { names.push('月劫格（月令條件）'); classificationBasis = 'MONTH_JIE'; }
      else if (rules.zaqi.includes(monthBranch)) {
        // 雜氣月：透出者兼用；無透無會則「僅以土論」，不取格（規則已完整執行，不是無法完成）。
        names.push(...new Set((candidates.length ? candidates : input.monthHidden.filter(h => rules.ordinary.includes(h.tenGod))).map(h => h.tenGod + '格'))); classificationBasis = candidates.length ? 'ZAQI_EXPOSED' : 'ZAQI_NO_EXPOSE';
      }
      else if (candidates.length === 1) { names.push(candidates[0].tenGod + '格'); classificationBasis = 'SINGLE_EXPOSED'; }
      else if (candidates.length > 1) {
        // 非雜氣月多透：依補完規則取藏干順序最前者（本氣、中氣、餘氣；四正月本氣依四正月表）。
        const baseStem = (cardinal.table as Record<string,string>)[monthBranch] ?? input.monthHidden[0].stem;
        const ordered = [...input.monthHidden].sort((a, b) => Number(b.stem === baseStem) - Number(a.stem === baseStem));
        const strongest = ordered.find(h => candidates.some(c => c.stem === h.stem))!;
        names.push(strongest.tenGod + '格'); classificationBasis = 'MULTI_EXPOSED_STRONGEST';
      }
      else {
        // 非雜氣月無透：取月令本氣；本氣是比劫則不取格。
        const baseStem = (cardinal.table as Record<string,string>)[monthBranch] ?? input.monthHidden[0].stem;
        const baseGod = input.monthHidden.find(h => h.stem === baseStem);
        if (baseGod && rules.ordinary.includes(baseGod.tenGod)) {
          names.push(baseGod.tenGod + '格'); classificationBasis = (cardinal.table as Record<string,string>)[monthBranch] ? 'FOUR_CARDINAL_BASE_UNEXPOSED' : 'MONTH_BASE_UNEXPOSED';
          const ref = (cardinal.table as Record<string,string>)[monthBranch] ? { url: cardinal.sourceUrl, loc: cardinal.location } : { url: completion.sourceUrl, loc: completion.rules.MONTH_BASE_UNEXPOSED.sourceLocation };
          evidence.push({stem:baseGod.stem,tenGod:baseGod.tenGod,ruleId:classificationBasis,sourceUrl:ref.url,sourceLocation:ref.loc});
        } else classificationBasis = 'BASE_IS_BIJIE';
      }
      const completionRule = (completion.rules as Record<string, { sourceLocation: string }>)[classificationBasis];
      const clause = classificationBasis === 'MONTH_YANGREN' ? rules.sources.ren : ['MONTH_LU','MONTH_JIE'].includes(classificationBasis) ? rules.sources.lu : classificationBasis === 'ZAQI_EXPOSED' ? rules.sources.zaqi : completionRule?.sourceLocation ?? rules.sources.month;
      if (names.length && !['FOUR_CARDINAL_BASE_UNEXPOSED', 'MONTH_BASE_UNEXPOSED'].includes(classificationBasis)) evidence.push({ruleId:classificationBasis,sourceUrl:rules.sourceUrl,sourceLocation:clause});
      evidence.push(...candidates.map(h => ({...h,ruleId:classificationBasis,sourceUrl:rules.sourceUrl,sourceLocation:clause})));
      const conditionInput = {dayStem,monthBranch,branches:input.branches,exposed:[...exposed],complete:true};
      meetingConditions = evaluateSupplementaryMeetings(conditionInput);
      natalContinuations = evaluateSupplementaryNatalContinuations(conditionInput);
      for (const rule of [...meetingConditions,...natalContinuations]) if (rule.status === 'CONDITION_MATCHED') {
        if (!names.includes(rule.label)) names.push(rule.label);
        evidence.push({ruleId:rule.ruleId,sourceUrl:rule.sourceUrl,sourceLocation:rule.sourceLocation});
      }
      externalGate = evaluateSupplementaryExternalGate(input.exposedStems.map(stem => calculateTenGod(dayStem, stem as Stem)), true);
      // 規則已依技能檔 supplementaryCompletion20261206 完整執行：沒有命中就是「無符合條件」，不是暫時無法完成。
      evaluation = names.length ? 'MATCHED' : 'NO_MATCH';
    }
  } catch {
    names.length = 0;
    evidence.length = 0;
    evaluation = 'ERROR';
  }
  const secondaryPatterns = [...new Set(names.map(name => contract.labelSuffixes.reduce((text,suffix) => text.replace(suffix,''),name)))];
  const resolved = resolveSupplementaryPatternStatus(evaluation, secondaryPatterns);
  return {...base,...resolved, secondaryPatterns, text:names.length ? names.join('、') : null,
    shortName:resolved.displayText, classifications:names, classificationBasis, evidence,
    meetingConditions,natalContinuations,externalGate,
    detailText:names.length ? names.join('、') + rules.display.suffix : rules.display.pending,
    legacyStatus:evaluation === 'MATCHED' ? 'CLASSIFIED_PENDING_FORMATION' : evaluation === 'MISSING_DATA' || evaluation === 'ERROR' ? 'BLOCKED_CORE' : 'PENDING_JUDGMENT'};
}

// ── 五行分佈對比（後端運算，前端只照印）──────────────────────────────────────
// 八字：沿用八字卡同一份 elementStatistics 百分比（含藏干與月令權重），兩處數字一致。
// 紫微：五行局依《紫微斗數全書》（水二局、木三局、金四局、土五局、火六局，見 data/ziwei/quanshu-rules.md），
//       排盤引擎已與古籍逐盤核對。星曜五行的分佈尚無核定的古籍對照表，不自行編造，照實標「暫時無法取得」。
const BUREAU_ELEMENT: Record<string, string> = { 水二局: '水', 木三局: '木', 金四局: '金', 土五局: '土', 火六局: '火' };
export interface ElementComparison {
  elements: readonly string[];
  bazi: { state: 'READY' | 'UNAVAILABLE'; percentages: Record<string, number>; basis: string };
  ziwei: { state: 'READY' | 'UNAVAILABLE'; bureau: string; element: string; basis: string; distribution: { state: 'UNAVAILABLE'; note: string } };
}
function buildElementComparison(percentages: Record<string, number> | undefined, bureau: string): ElementComparison {
  const elements = ['金', '木', '水', '火', '土'] as const;
  const baziReady = !!percentages && elements.every(e => typeof percentages[e] === 'number');
  const element = BUREAU_ELEMENT[bureau] ?? '';
  return {
    elements,
    bazi: { state: baziReady ? 'READY' : 'UNAVAILABLE', percentages: baziReady ? Object.fromEntries(elements.map(e => [e, percentages![e]])) : {}, basis: '天干、地支、藏干與月令權重（與八字卡同一份統計）' },
    ziwei: { state: element ? 'READY' : 'UNAVAILABLE', bureau: element ? bureau : '', element, basis: '依《紫微斗數全書》五行局', distribution: { state: 'UNAVAILABLE', note: '星曜五行分佈暫時無法取得（尚無核定的古籍對照表）' } },
  };
}
import { verifyFourPillars } from './four-pillar-verification';
import { getBaziTraditionalOutputGate } from './bazi-traditional-gate';
import { buildDualChartShenSha, buildFlowYearShenSha, buildAnnualShenSha } from './dual-chart-iching-shensha';
import { buildAnnualPattern } from './bazi-annual-pattern';
import { buildShenShaFlow } from './iching-shensha-flow-year';
import { buildShenShaShare } from './iching-shensha-share';
import { buildShenShaVisibility } from './dual-chart-shensha-visibility';
import { buildZiweiFlowYearLifePalace } from './ziwei-flow-year-life-palace';

/** revealSealedGhost 只給測試核對後端話術用；對外 API 一律不帶，鬼魅老師封印中只送卡頭。 */
export function calculateDualChart(body: unknown, options: { revealSealedGhost?: boolean } = {}) {
  if (!body || typeof body !== 'object') throw new Error('請填寫出生資料。');
  const input = body as Record<string, unknown>;
  if (input.calendarType !== 'solar' || input.timezone !== 'Asia/Taipei') throw new Error('基礎版僅支援國曆及台灣標準時間（UTC+8）。');
  if (input.gender !== 'male' && input.gender !== 'female') throw new Error('請選擇排盤性別。');
  if (typeof input.birthDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.birthDate)) throw new Error('請填寫完整國曆出生日期。');
  const [y, m, d] = input.birthDate.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  if (y < 1901 || check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d || input.birthDate > today) throw new Error('請輸入 1901 年起至今天的有效出生日期。');
  if (input.timeUnknown === true || input.birthHourBranch === 'unknown' || input.birthHourBranch === 'pending' || typeof input.birthTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.birthTime)) throw new Error('請補齊出生時辰，才能排出完整八字與紫微命盤。');
  const hourChoices = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'];
  const hourBranchIndex = input.birthHourBranch === undefined ? undefined : hourChoices.indexOf(String(input.birthHourBranch));
  if (hourBranchIndex === -1) throw new Error('出生時辰無法辨識，請重新選擇。');
  const { core: bazi, bazi: baziLayer } = runBaziLayer({ birthDate: input.birthDate, birthTime: input.birthTime, gender: input.gender, hourBranchIndex });
  if (!bazi.verification.readyForInterpretation || bazi.pillars.hour === 'UNKNOWN') throw new Error('八字資料核對未通過，暫不繼續排盤。');
  if (!getBaziTraditionalOutputGate(bazi.verification.readyForInterpretation).coreReady) throw new Error('八字來源核對未通過，暫不繼續排盤。');
  const ziwei = createZiweiCore({ date: input.birthDate, calendarType: 'solar', gender: input.gender === 'male' ? '男' : '女', timeIndex: hourToTimeIndex(Number(input.birthTime.slice(0, 2))) });
  if (!ziwei.validation.passed || !bazi.verification.pillarsVerified || !bazi.verification.calendarVerified) throw new Error('命盤結構驗證未通過，請重新核對出生資料。');
  const runtimeInput: BaziRuntimeInput = { name: typeof input.name === 'string' ? input.name.slice(0, 60) : '', gender: input.gender, birthDate: input.birthDate, birthTime: input.birthTime, country: '台灣', city: '台北', calendarType: 'solar' };
  const professional = attachBaziProfessionalCoreV5(analyzeBazi(runtimeInput, bazi), runtimeInput, bazi);
  const samePillars = (['year', 'month', 'day', 'hour'] as const).every(key => {
    const pillar = bazi.pillars[key];
    return pillar !== 'UNKNOWN' && professional.professionalChart.pillarDetails[key]?.ganzhi === pillar.ganZhi;
  });
  if (!samePillars || professional.professionalChart.traditionalInterpretationGate?.coreReady !== true) throw new Error('命盤資料核對未通過，暫不提供結果，請重新排盤。');
  // 特星神煞衍生鏈：客戶資料 → 八字 → 紫微 → 四柱逐字核對（沿用三合一的 runZiweiLayer＋verifyFourPillars）→ 神煞。
  // 對不上就停在核對關，原樣列出哪一柱不同；不自動改任何一套。
  const baziInput = { birthDate: input.birthDate, birthTime: input.birthTime, gender: input.gender as 'male' | 'female', hourBranchIndex };
  const ziweiLayer = runZiweiLayer(baziInput, bazi);
  const pillarLabels = { year: '年柱', month: '月柱', day: '日柱', hour: '時柱' } as const;
  const ganZhiOf = (key: 'year' | 'month' | 'day' | 'hour') => { const p = bazi.pillars[key]; return p === 'UNKNOWN' ? '' : p.ganZhi; };
  const baziPillars = { year: ganZhiOf('year'), month: ganZhiOf('month'), day: ganZhiOf('day'), hour: ganZhiOf('hour') };
  const pillarCheck = ziweiLayer.status === 'READY'
    ? verifyFourPillars(baziPillars, { year: ziweiLayer.analysis.bazi.year, month: ziweiLayer.analysis.bazi.month, day: ziweiLayer.analysis.bazi.day, hour: ziweiLayer.analysis.bazi.hour })
    : { passed: false, differences: [] };
  const mismatches = ziweiLayer.status === 'READY'
    ? pillarCheck.differences.map(d => `${pillarLabels[d.pillar]}：八字${d.bazi}、紫微${d.ziwei || '缺'}`)
    : ['紫微命盤未完成，無法核對四柱'];
  const shenSha = buildDualChartShenSha(bazi, professional.professionalChart.traditionalInterpretationGate, input.gender, { passed: mismatches.length === 0, mismatches });
  // 《神煞易經》第④層：同一張已核對的命盤，沿用三合一帶憑證起卦，把特星神煞串進易經解盤。
  const iching = runIChingLayer({ input: baziInput, core: bazi, bazi: baziLayer, ziwei: ziweiLayer });
  // 血刃僅獲准參考查表，尚無核定話術；不讓通用敘事／數量推論替它補解讀。
  const interpretationCard = { ...shenSha.card, columns: shenSha.card.columns.map(column => ({
    ...column, hits: column.hits.filter(hit => !['xueren', 'fude', 'tianxi', 'fuyin', 'fuxing'].includes(hit.id) && !shenSha.byPillar[column.pillar].find(raw => raw.id === hit.id)?.supplementaryOnly),
  })) };
  const ichingView = buildShenShaIChing({ pillars: baziPillars, pillarCheckPassed: mismatches.length === 0, card: interpretationCard, iching });
  // 鬼魅老師（茅山道士話術分身）：同一張盤、同一個卦，後端另組一套說法。
  // 阿修羅（戰神解盤）：同一張盤、同一個卦，後端用霸道話術另組第三套說法。
  const specialStars = { ...shenSha, iching: ichingView, ghost: sealedGhost(buildShenShaGhost(ichingView, iching.status === 'READY' ? iching.reading : null), options.revealSealedGhost), asura: buildShenShaAsura(ichingView, iching.status === 'READY' ? iching.reading : null) };
  const bloodbladeMonth = bazi.pillars.month.earthlyBranch;
  const bloodbladeTarget = baziSkill.bloodbladeReference.table[bloodbladeMonth];
  const bloodbladePillars = specialStars.card.columns.filter(column => specialStars.bloodbladeMethods[0].matchedPillars.includes(column.pillar)).map(column => column.label);
  const bloodbladeCoverage = specialStars.coverage.find(item => item.id === 'xueren')!;
  const bloodbladeCalculation = !['MATCHED', 'NOT_MATCHED'].includes(bloodbladeCoverage.status) ? bloodbladeCoverage.reason : baziSkill.bloodbladeReference.calculationDisplay
    .replace('{month}', bloodbladeMonth).replace('{target}', bloodbladeTarget)
    .replace('{pillars}', bloodbladePillars.join('、') || baziSkill.bloodbladeReference.noMatchedPillars);
  const bloodbladeAdditional = specialStars.bloodbladeMethods.slice(1).map(method => `${method.title}：${method.anchor === 'year' ? '年' : '日'}支${method.branch}查${method.target}；符合柱位：${specialStars.card.columns.filter(col=>method.matchedPillars.includes(col.pillar)).map(col=>col.label).join('、') || baziSkill.bloodbladeReference.noMatchedPillars}。`).join('');
  // Reuse the existing backend extension over the verified pillars; the UI only renders its results.
  // 參考取法項目沒有原典頁碼（source 省略）；所有讀取 source 的畫面都先判斷是否存在。
  const dualShenSha = specialStars.raw as BaziShenShaItem[];
  const patternMethod = baziSkill.supplementaryNatalReferences20261204.yangrenPattern;
  const supplementaryPatternReady = professional.professionalChart.traditionalInterpretationGate.coreReady && mismatches.length === 0;
  const classification = baziSkill.supplementaryClassification;
  const monthBranch = bazi.pillars.month.earthlyBranch;
  const exposed = new Set([bazi.pillars.year.heavenlyStem, bazi.pillars.month.heavenlyStem, bazi.pillars.hour.heavenlyStem]);
  const supplementaryPattern = calculateSupplementaryPattern({
    dayStem: bazi.dayMaster.stem as Stem, monthBranch,
    monthHidden: professional.professionalChart.pillars.month.hiddenStems,
    branches: [bazi.pillars.year,bazi.pillars.month,bazi.pillars.day,bazi.pillars.hour].map(p => p.earthlyBranch),
    exposedStems: [bazi.pillars.year.heavenlyStem,bazi.pillars.month.heavenlyStem,bazi.pillars.hour.heavenlyStem],
    primaryPattern: professional.professionalChart.structurePattern.primaryPattern,
    complete: true, coreVerified: supplementaryPatternReady,
  });
  const mingGongResolution = buildZhongQiMingGong(bazi, hourBranchIndex !== undefined);
  const dualCore = { ...bazi, shenSha: dualShenSha, mingGong: mingGongResolution.text, mingGongResolution };
  const dualProfessionalChart = { ...professional.professionalChart, shenSha: dualShenSha, mingGong: mingGongResolution.text, lifePalace: mingGongResolution.text,
    traditionalCore: dualCore,
    traditionalInterpretationGate: { ...professional.professionalChart.traditionalInterpretationGate, shenShaRules: specialStars.rules } };
  const raw = createZiweiAstrolabe(ziwei.birthInput);
  const periods = raw.palaces.map(palace => ({ branch: String(palace.earthlyBranch), range: palace.decadal?.range ?? [], stage: String(palace.changsheng12 ?? ''), ages: [...palace.ages], boshi: String(palace.boshi12), suiqian: String(palace.suiqian12), jiangqian: String(palace.jiangqian12) }));
  // 流年只用排盤核心的公式；起算年以立春為界（立春前仍屬上一年）。
  const [ty, tm, td] = today.split('-').map(Number);
  const currentFlowYear = flowYearAt(ty, tm, td);
  const natalBranches = [bazi.pillars.year, bazi.pillars.month, bazi.pillars.day, bazi.pillars.hour].map(p => p.earthlyBranch);
  const annual = flowYears(bazi.dayMaster.stem, currentFlowYear - 7, 15).map(item => ({ year: item.year, age: item.year - y + 1, ganzhi: item.ganZhi, stemGod: item.stemTenGod, branchGod: item.branchTenGod }));
  // 流年神煞：今年＋明年（annual 以立春後的年干支為準），沿用本卡取法，後端算好話術。
  const flowCheck = { passed: mismatches.length === 0, mismatches };
  const flow = buildShenShaFlow(annual.filter(a => a.year === currentFlowYear || a.year === currentFlowYear + 1).map(a => buildFlowYearShenSha(bazi, professional.professionalChart.traditionalInterpretationGate!, input.gender as 'male' | 'female', flowCheck, { year: a.year, ganZhi: a.ganzhi })));
  const ziweiProfile = { polarity: STEM_YINYANG[raw.chineseDate[0] as Stem] ?? '', zodiac: raw.zodiac };

  // 【米其林穩定層】後端預計算的顯示可見性（消除前端 shenShaAvailability 邏輯）
  const gate = professional.professionalChart.traditionalInterpretationGate;
  const shenShaVisibility = buildShenShaVisibility(gate);

  // 【米其林穩定層】紫微宮位預關聯周期（消除前端查詢邏輯）
  const periodsByBranch = new Map(periods.map(p => [p.branch, p]));
  const ziweiWithPeriods = {
    ...ziwei,
    palaces: ziwei.palaces.map(palace => ({
      ...palace,
      period: periodsByBranch.get(String(palace.earthlyBranch)) ?? null
    }))
  };

  return {
    supplementaryPattern,
    printLunarBirth: printLunarBirth(bazi.calendar.lunarDate, bazi.pillars.hour.earthlyBranch),
    bazi: { input: professional.input, professionalChart: dualProfessionalChart, luckCycles: professional.luckCycles },
    pillarLifeStages: baziSkill.pillarLifeStageDisplay,
    baziSourceGuide: { ...baziSkill.customerSourceGuide, sections: baziSkill.customerSourceGuide.sections.map(section => section.title === '血刃與月空' ? { ...section, text: `${section.text}${bloodbladeCalculation}${bloodbladeAdditional}`, links: [...section.links, {label:baziSkill.bloodbladeYearDayReference.title,url:baziSkill.bloodbladeYearDayReference.url}] } : section), versionText: `本盤八字引擎：${bazi.engine.version}；神煞版本：${specialStars.version}；血刃：XUEREN_MULTI_REFERENCE_20261203_V2` },
    core: dualCore,
    specialStars: { ...specialStars, flow, share: buildShenShaShare(specialStars.card, ichingView, flow) },
    annual: annual.map(a => ({ ...a, annualShenSha: buildAnnualShenSha(bazi, professional.professionalChart.traditionalInterpretationGate!, flowCheck, a.ganzhi, input.gender as "male" | "female"),
      // 流年格局名稱：與補充判格同一套取名，後端逐年算出；前端只顯示。
      annualPattern: buildAnnualPattern({ dayStem: bazi.dayMaster.stem, dayYinYang: STEM_YINYANG[bazi.dayMaster.stem as Stem] as '陽' | '陰', monthBranch, monthHidden: professional.professionalChart.pillars.month.hiddenStems.map(h => ({ stem: h.stem, tenGod: h.tenGod })), natalExposedStems: [...exposed], flowStem: a.ganzhi.slice(0, 1), meetingLabels: evaluateSupplementaryMeetings({ dayStem: bazi.dayMaster.stem, monthBranch, branches: natalBranches, exposed: [...exposed, a.ganzhi.slice(0, 1)], complete: supplementaryPatternReady }).filter(rule => rule.status === 'CONDITION_MATCHED').map(rule => rule.label), ready: supplementaryPatternReady, rules: { ordinary: classification.ordinary, zaqi: classification.zaqi, lu: classification.lu as Record<string, string>, yangren: patternMethod.table as Record<string, string>, yangrenTitle: patternMethod.title, pendingText: classification.display.pending, cardinalBase: baziSkill.supplementaryFourCardinalBase.table as Record<string, string> } }) })),
    ziwei: ziweiWithPeriods,
    ziweiFlowYearLifePalace: buildZiweiFlowYearLifePalace(ziweiWithPeriods.palaces),
    seasonalElements: buildSeasonalElementDisplay(monthBranch, bazi.dayMaster.stem as Stem, [bazi.pillars.year, bazi.pillars.month, bazi.pillars.day, bazi.pillars.hour]),
    elementComparison: buildElementComparison(professional.professionalChart.elementStatistics?.percentages as Record<string, number> | undefined, String(raw.fiveElementsClass ?? "")),
    periods,
    ziweiProfile,
    shenShaVisibility,  // 【新增】米其林層級穩定化
    zodiac: getZodiacSign(professional.input.birthDate),
    tianYun: {
      yearPillar: baziPillars.year,
      naYin: LunarUtil.NAYIN[baziPillars.year] ?? '',
      element: (LunarUtil.NAYIN[baziPillars.year] ?? '').slice(-1),
      method: 'YEAR_PILLAR_NAYIN' as const,
    },
  };
}
export type DualChartResult = ReturnType<typeof calculateDualChart> & {
  guide?: {
    tenGodMapping?: Array<{ tenGod: string; baziMeaning: string; synthesis: string }>;
    comparisonHint?: string;
  };
};
