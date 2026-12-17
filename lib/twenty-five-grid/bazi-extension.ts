/**
 * 二十五宮格頁的「八字延伸（由本站八字模組計算）」轉接層。
 * 只 import 既有八字／紫微模組（唯讀，不改任何核心演算法），呼叫順序與 /dual-chart 後端 calculateDualChart 相同：
 *   runBaziLayer → analyzeBazi＋attachBaziProfessionalCoreV5（＝/bazi 分析路徑）→ runZiweiLayer＋verifyFourPillars（四柱核對）
 *   → buildDualChartShenSha（古典神煞）→ calculateSupplementaryPattern／resolveSupplementaryPatternStatus（格局）→ flowYearAt／flowYears（流年）。
 * 原樣帶出各模組的狀態字與標籤，不自行分級、不標 VERIFIED、不補時辰；缺時辰／性別或非國曆就不算。
 * 這一層的資料來自八字模組，與二十五宮格公式無關。
 */
import { flowYearAt, flowYears, type BaziProfessionalResult, type Stem } from '../bazi/engine';
import { analyzeBazi } from '../bazi-engine';
import { attachBaziProfessionalCoreV5, type BaziRuntimeInput } from '../bazi-professional-result-v5';
import { isZiweiCertified, runBaziLayer, runZiweiLayer } from '../three-core-engine';
import { verifyFourPillars } from '../four-pillar-verification';
import { buildDualChartShenSha } from '../dual-chart-iching-shensha';
import { calculateSupplementaryPattern } from '../dual-chart';
import type { BaziCrossFacts } from './math-facts';

import { BAZI_EXTENSION_NOTE, BAZI_EXTENSION_TITLE } from './bazi-extension-ready';
export { BAZI_EXTENSION_NOTE, BAZI_EXTENSION_TITLE, baziExtensionReadiness, type BaziExtensionReadiness, type CanonicalProfileLike } from './bazi-extension-ready';

const LABEL = { year: '年柱', month: '月柱', day: '日柱', hour: '時柱' } as const;
type Key = keyof typeof LABEL;

/** /bazi 分析路徑（runBaziJob 同款呼叫）：給測試比對用。 */
export function baziPathDirect(input: { birthDate: string; birthTime: string; gender: 'male' | 'female' }) {
  const runtime: BaziRuntimeInput = { name: '', gender: input.gender, birthDate: input.birthDate, birthTime: input.birthTime, country: '台灣', city: '台北', calendarType: 'solar' };
  return attachBaziProfessionalCoreV5(analyzeBazi(runtime), runtime);
}

export function buildBaziExtension(input: { birthDate: string; birthTime: string; gender: 'male' | 'female' }, referenceDate: string) {
  const { core } = runBaziLayer({ birthDate: input.birthDate, birthTime: input.birthTime, gender: input.gender });
  if (!core.verification.readyForInterpretation || core.pillars.hour === 'UNKNOWN') return { state: 'blocked' as const, reason: '八字資料核對未通過，暫不顯示八字延伸。' };
  const runtime: BaziRuntimeInput = { name: '', gender: input.gender, birthDate: input.birthDate, birthTime: input.birthTime, country: '台灣', city: '台北', calendarType: 'solar' };
  const professional = attachBaziProfessionalCoreV5(analyzeBazi(runtime, core), runtime, core);
  const gate = professional.professionalChart.traditionalInterpretationGate;
  const ganZhi = (k: Key) => { const p = (core as BaziProfessionalResult).pillars[k]; return p === 'UNKNOWN' ? '' : p.ganZhi; };
  const pillars = (Object.keys(LABEL) as Key[]).map((k) => ({ key: k, label: LABEL[k], ganZhi: ganZhi(k) }));
  const ziweiLayer = runZiweiLayer({ birthDate: input.birthDate, birthTime: input.birthTime, gender: input.gender }, core);
  const check = ziweiLayer.status === 'READY'
    ? verifyFourPillars({ year: ganZhi('year'), month: ganZhi('month'), day: ganZhi('day'), hour: ganZhi('hour') }, { year: ziweiLayer.analysis.bazi.year, month: ziweiLayer.analysis.bazi.month, day: ziweiLayer.analysis.bazi.day, hour: ziweiLayer.analysis.bazi.hour })
    : { passed: false, differences: [] as { pillar: Key; bazi: string; ziwei: string }[] };
  const mismatches = ziweiLayer.status === 'READY' ? check.differences.map((d) => LABEL[d.pillar as Key] + '：八字' + d.bazi + '、紫微' + (d.ziwei || '缺')) : ['紫微命盤未完成，無法核對四柱'];
  const stars = gate ? buildDualChartShenSha(core, gate, input.gender, { passed: mismatches.length === 0, mismatches }) : null;
  const h = core.pillars.hour;
  const pattern = calculateSupplementaryPattern({
    dayStem: core.dayMaster.stem as Stem, monthBranch: core.pillars.month.earthlyBranch,
    monthHidden: professional.professionalChart.pillars.month.hiddenStems,
    branches: [core.pillars.year, core.pillars.month, core.pillars.day, h].map((p) => p.earthlyBranch),
    exposedStems: [core.pillars.year.heavenlyStem, core.pillars.month.heavenlyStem, h.heavenlyStem],
    primaryPattern: professional.professionalChart.structurePattern.primaryPattern,
    complete: true, coreVerified: Boolean(gate?.coreReady) && mismatches.length === 0,
  });
  const [ry, rm, rd] = referenceDate.split('-').map(Number);
  const currentFlowYear = flowYearAt(ry, rm, rd);
  const years = flowYears(core.dayMaster.stem, currentFlowYear - 2, 5).map((y) => ({ year: y.year, ganZhi: y.ganZhi, stemTenGod: y.stemTenGod, branchTenGod: y.branchTenGod, current: y.year === currentFlowYear }));
  const daYun = core.daYun === 'NOT_CALCULATED' ? 'NOT_CALCULATED' as const : core.daYun.map((d) => ({ ...d, current: d.startYear <= currentFlowYear && currentFlowYear < d.startYear + 10 }));
  const cur = daYun === 'NOT_CALCULATED' ? null : daYun.find((d) => d.current) ?? null;
  const facts: BaziCrossFacts = { dayMasterStem: core.dayMaster.stem, dayMasterElement: core.dayMaster.element, pillars: pillars.map(({ label, ganZhi: g }) => ({ label, ganZhi: g })), currentDaYun: cur ? cur.ganZhi : null, currentFlowYear: years.find((y) => y.current) ? { year: currentFlowYear, ganZhi: years.find((y) => y.current)!.ganZhi } : null };
  return {
    state: 'ready' as const,
    title: BAZI_EXTENSION_TITLE, note: BAZI_EXTENSION_NOTE,
    // Only expose the checked projection. Never send the profile or the full chart to the display.
    lifeEvidence: gate?.coreReady && check.passed && ziweiLayer.status === 'READY' && isZiweiCertified(ziweiLayer)
      ? (() => {
        const ming = ziweiLayer.analysis.allPalaces.find(p => p.key === 'MING');
        if (!ming?.branch || !pillars.every(p => p.ganZhi)) return null;
        const chart = professional.professionalChart;
        return {
          ming: ming.branch, stars: ming.majorStars, version: ziweiLayer.analysis.methodVersion,
          water: core.fiveElements.rawCount['水'], partyShare: core.seasonalStrength.partyShare,
          strength: gate.interpretationReady ? chart.strengthAnalysis.verdict : null,
          gods: gate.interpretationReady ? { joy: chart.gods.joyGod, useful: chart.gods.usefulGod } : null,
          classicsStatus: gate.classicsStatus, godsStatus: gate.fiveGodsStatus,
        };
      })() : null,
    engineVersion: core.engine.version, shenShaVersion: stars ? String((stars as { version?: string }).version ?? '') : '',
    pillars, dayMaster: core.dayMaster,
    pillarCheck: { passed: mismatches.length === 0, mismatches },
    daYun, currentFlowYear, flowYears: years,
    coreShenShaStatus: Array.isArray(core.shenSha) ? null : String(core.shenSha),
    coreShenSha: (Array.isArray(core.shenSha) ? core.shenSha : []).map((x) => ({ id: x.id, name: x.name, rule: x.rule, evidence: x.evidence, source: x.source ? x.source.title + (x.source.printedPage ? '｜' + x.source.printedPage : '') : null })),
    classicShenSha: stars ? { card: stars.card, coverage: (stars.coverage ?? []).map((c: { id: string; name: string; status: string; reason?: string }) => ({ id: c.id, name: c.name, status: c.status, reason: c.reason ?? null })), unavailable: (stars.unavailableRules ?? []).map((u: { name: string; status: string; reason: string }) => ({ name: u.name, status: u.status, reason: u.reason })) } : null,
    pattern: { label: pattern.label, status: pattern.status, displayText: pattern.displayText, reasonCode: pattern.reasonCode, sourceStatus: pattern.sourceStatus, primaryPattern: pattern.primaryPattern, formationStatus: pattern.formationStatus },
    luckCycles: professional.luckCycles,
    facts,
  };
}
export type BaziExtensionView = ReturnType<typeof buildBaziExtension>;
