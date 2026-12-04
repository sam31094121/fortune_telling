import { buildZhongQiMingGong, flowYearAt, flowYears, calculateTenGod, STEM_YINYANG, type Stem, type BaziShenShaItem } from './bazi/engine';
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
    ...column, hits: column.hits.filter(hit => !['xueren', 'fude', 'fuyin', 'fuxing'].includes(hit.id) && !shenSha.byPillar[column.pillar].find(raw => raw.id === hit.id)?.supplementaryOnly),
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
  const patternTarget = (patternMethod.table as Record<string, string>)[bazi.dayMaster.stem];
  const supplementaryPatternReady = professional.professionalChart.traditionalInterpretationGate.coreReady && mismatches.length === 0;
  const supplementaryPattern = {
    version: patternMethod.version, sourceStatus: patternMethod.status, sourceUrl: patternMethod.url,
    label: patternMethod.label, text: supplementaryPatternReady && patternTarget === bazi.pillars.month.earthlyBranch ? patternMethod.title : null,
    status: !supplementaryPatternReady ? 'BLOCKED_CORE' : patternTarget === bazi.pillars.month.earthlyBranch ? 'MATCHED' : 'NOT_MATCHED',
    displayText: !supplementaryPatternReady ? patternMethod.displayStatus.BLOCKED_CORE : patternTarget === bazi.pillars.month.earthlyBranch ? patternMethod.title : patternMethod.displayStatus.NOT_MATCHED,
    dayStem: bazi.dayMaster.stem, monthBranch: bazi.pillars.month.earthlyBranch,
    scope: patternMethod.scope, exclusions: patternMethod.exclusions,
    shortName: null as string | null,
  };
  const classification = baziSkill.supplementaryClassification;
  const monthBranch = bazi.pillars.month.earthlyBranch;
  const exposed = new Set([bazi.pillars.year.heavenlyStem, bazi.pillars.month.heavenlyStem, bazi.pillars.hour.heavenlyStem]);
  const candidates = professional.professionalChart.pillars.month.hiddenStems
    .filter(h => exposed.has(h.stem as Stem) && classification.ordinary.includes(h.tenGod));
  const names: string[] = [];
  let classificationBasis = 'UNRESOLVED';
  if (supplementaryPatternReady) {
    if (patternTarget === monthBranch) { names.push(patternMethod.title); classificationBasis = 'MONTH_YANGREN'; }
    else if ((classification.lu as Record<string, string>)[bazi.dayMaster.stem] === monthBranch) { names.push('建祿格（月令條件）'); classificationBasis = 'MONTH_LU'; }
    else if (STEM_YINYANG[bazi.dayMaster.stem as Stem] === '陰' && !classification.zaqi.includes(monthBranch) && bazi.pillars.month.hiddenStems[0]?.tenGod === '劫財') {
      // 《子平真詮評注》論建祿月劫：陽干為刃、陰干為劫。
      // 只分類月令，不將財官煞食的後續取用冒稱已裁決。
      names.push('月劫格（月令條件）'); classificationBasis = 'MONTH_JIE';
    }
    else if (classification.zaqi.includes(monthBranch)) {
      names.push(...new Set(candidates.map(h => h.tenGod + '格'))); classificationBasis = 'ZAQI_EXPOSED';
    } else if (candidates.length === 1) { names.push(candidates[0].tenGod + '格'); classificationBasis = 'SINGLE_EXPOSED'; }
  }
  const meetingConditions = evaluateSupplementaryMeetings({
    dayStem: bazi.dayMaster.stem, monthBranch,
    branches: [bazi.pillars.year, bazi.pillars.month, bazi.pillars.day, bazi.pillars.hour].map(p => p.earthlyBranch),
    exposed: [...exposed], complete: supplementaryPatternReady,
  });
  names.push(...meetingConditions.filter(rule => rule.status === 'CONDITION_MATCHED').map(rule => rule.label));
  Object.assign(supplementaryPattern, {
    version: classification.version, sourceUrl: classification.sourceUrl,
    scope: classification.scope, exclusions: classification.exclusions,
    text: names.length ? names.join('、') : null,
    status: !supplementaryPatternReady ? 'BLOCKED_CORE' : names.length ? 'CLASSIFIED_PENDING_FORMATION' : 'PENDING_JUDGMENT',
    displayText: !supplementaryPatternReady ? classification.display.blocked : names.length ? names.join('、') + classification.display.suffix : classification.display.pending,
    classifications: names, classificationBasis, formationStatus: 'UNRESOLVED', meetingConditions,
    externalGate: evaluateSupplementaryExternalGate(
      [bazi.pillars.year, bazi.pillars.month, bazi.pillars.hour].map(p => calculateTenGod(bazi.dayMaster.stem as Stem, p.heavenlyStem)), supplementaryPatternReady),
    evidence: candidates.map(h => ({ stem: h.stem, tenGod: h.tenGod })),
  });
  // 補充判格只顯示一個格局名稱：由後端取名後去掉括號說明；沒有名稱時沿用後端的待判定字樣。
  Object.assign(supplementaryPattern, { shortName: names.length ? names.map(n => n.replace('（月令條件）', '')).join('、') : supplementaryPattern.displayText });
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
    bazi: { input: professional.input, professionalChart: dualProfessionalChart, luckCycles: professional.luckCycles },
    pillarLifeStages: baziSkill.pillarLifeStageDisplay,
    baziSourceGuide: { ...baziSkill.customerSourceGuide, sections: baziSkill.customerSourceGuide.sections.map(section => section.title === '血刃與月空' ? { ...section, text: `${section.text}${bloodbladeCalculation}${bloodbladeAdditional}`, links: [...section.links, {label:baziSkill.bloodbladeYearDayReference.title,url:baziSkill.bloodbladeYearDayReference.url}] } : section), versionText: `本盤八字引擎：${bazi.engine.version}；神煞版本：${specialStars.version}；血刃：XUEREN_MULTI_REFERENCE_20261203_V2` },
    core: dualCore,
    specialStars: { ...specialStars, flow, share: buildShenShaShare(specialStars.card, ichingView, flow) },
    annual: annual.map(a => ({ ...a, annualShenSha: buildAnnualShenSha(bazi, professional.professionalChart.traditionalInterpretationGate!, flowCheck, a.ganzhi, input.gender as "male" | "female"),
      // 流年格局名稱：與補充判格同一套取名，後端逐年算出；前端只顯示。
      annualPattern: buildAnnualPattern({ dayStem: bazi.dayMaster.stem, dayYinYang: STEM_YINYANG[bazi.dayMaster.stem as Stem] as '陽' | '陰', monthBranch, monthHidden: professional.professionalChart.pillars.month.hiddenStems.map(h => ({ stem: h.stem, tenGod: h.tenGod })), natalExposedStems: [...exposed], flowStem: a.ganzhi.slice(0, 1), meetingLabels: evaluateSupplementaryMeetings({ dayStem: bazi.dayMaster.stem, monthBranch, branches: natalBranches, exposed: [...exposed, a.ganzhi.slice(0, 1)], complete: supplementaryPatternReady }).filter(rule => rule.status === 'CONDITION_MATCHED').map(rule => rule.label), ready: supplementaryPatternReady, rules: { ordinary: classification.ordinary, zaqi: classification.zaqi, lu: classification.lu as Record<string, string>, yangren: patternMethod.table as Record<string, string>, yangrenTitle: patternMethod.title, pendingText: classification.display.pending } }) })),
    ziwei: ziweiWithPeriods,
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
