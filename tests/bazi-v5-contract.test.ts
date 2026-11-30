/**
 * Taiwan Full Traditional Bazi V5 Contract Test
 *
 * TraditionalBaziCore -> Professional Result -> API payload shape.
 * Checks exported data and trace honesty. API field presence is not proof
 * that the customer view rendered the field.
 */

import { analyzeBazi } from '../lib/bazi-engine';
import { createBaziCore } from '../lib/bazi/engine';
import { assertReusableExactBaziCore } from '../lib/bazi-reuse';
import { attachBaziProfessionalCoreV5, isLegalBaziPipelineTransition, type BaziRuntimeInput } from '../lib/bazi-professional-result-v5';

let pass = 0; let fail = 0;
function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) pass++;
  else {
    fail++;
    console.error(`FAIL: ${label}\n  expected=${JSON.stringify(expected)}\n  actual  =${JSON.stringify(actual)}`);
  }
}

function hasValue(value: unknown) {
  if (value == null) return false;
  if (Array.isArray(value)) return true;
  if (typeof value === 'object') return Object.keys(value as Record<string, unknown>).length > 0;
  return value !== '' && value !== 'UNKNOWN' && value !== 'NOT_CALCULATED';
}

const fullInput: BaziRuntimeInput = {
  calculationId: 'bazi_contract_full',
  name: '測試命盤',
  birthDate: '1988-6-15',
  birthTime: '08:30',
  birthTimeKnown: true,
  gender: 'female',
  country: '台灣',
  city: '台北',
  calendarType: 'solar',
};

{
  const result = attachBaziProfessionalCoreV5(analyzeBazi(fullInput), fullInput);
  const pc = result.professionalChart as any;
  const required = ['solarTerm', 'kongWang', 'twelveStages', 'interactions', 'shenSha', 'mingGong', 'taiYuan', 'taiXi'];
  check('V5 chart mode FULL', pc.chartMode, 'FULL_BAZI');
  check('V5 completeness valid', pc.professionalCompleteness.valid, true);
  check('V5 required fields exported', required.every((key) => hasValue(key === 'solarTerm' ? pc.calendar.solarTerm : pc[key])), true);
  check('V5 field traces are valid', pc.fieldTrace.every((trace: any) => trace.professionalResult === 'VALID_VALUE'), true);
  check('V5 calculationId shared by field trace', pc.fieldTrace.every((trace: any) => trace.calculationId === pc.pipeline.calculationId), true);
  check('V5 pipeline reaches API_READY', pc.pipeline.currentState, 'API_READY');
  check('V5 pipeline calculationId locked', pc.pipeline.calculationId, fullInput.calculationId);
  check('V5 pipeline fingerprint locked', pc.pipeline.birthInputFingerprint, pc.birthInputFingerprint);
  check('V5 pipeline transitions legal', pc.pipeline.transitions.every((transition: any) => isLegalBaziPipelineTransition(transition.from, transition.to)), true);
  check('V5 illegal transition blocked', isLegalBaziPipelineTransition('CORE_PROCESSING', 'CUSTOMER_VIEW_READY'), false);
  check('V5 five element ten god map keeps all five nodes', ['木', '火', '土', '金', '水'].every((element) => Array.isArray(pc.fiveElementTenGodMap[element])), true);
  check('V5 traditional core gate passed', pc.traditionalInterpretationGate.coreReady, true);
  check('V5 unverified traditional interpretation withheld', pc.traditionalInterpretationGate.interpretationReady, false);
  check('V5 selected ShenSha source scope verified', pc.traditionalInterpretationGate.shenShaStatus, 'VERIFIED');
  check('V5 Tianyi follows the selected edition', pc.traditionalInterpretationGate.shenShaRules.tianyi.outputStatus, 'READY');
  check('V5 Wenchang follows the selected edition', pc.traditionalInterpretationGate.shenShaRules.wenchang.outputStatus, 'READY');
  check('V5 selected-edition ShenSha output ready', pc.traditionalInterpretationGate.shenShaReady, true);
  const shenShaTrace = pc.fieldTrace.find((trace: any) => trace.field === 'shenSha');
  check('V5 ShenSha exists in API', shenShaTrace.api, 'VALID_VALUE');
  check('V5 API does not certify an unexecuted adapter', shenShaTrace.adapter, 'NOT_EVALUATED');
  check('V5 eligible ShenSha is not proof of successful frontend rendering', shenShaTrace.frontend, 'NOT_EVALUATED');
  check('V5 API does not certify a rendered base field', pc.fieldTrace.find((trace: any) => trace.field === 'taiYuan').frontend, 'NOT_EVALUATED');
}

const partialInput: BaziRuntimeInput = {
  calculationId: 'bazi_contract_partial',
  name: '未知時辰',
  birthDate: '1988-6-15',
  birthTime: '12:00',
  birthTimeKnown: false,
  timeUnknown: true,
  birthHourBranch: 'unknown',
  gender: 'female',
  country: '台灣',
  city: '台北',
};

{
  const result = attachBaziProfessionalCoreV5(analyzeBazi(partialInput), partialInput);
  const pc = result.professionalChart as any;
  check('PARTIAL_BAZI does not expose fake birthTime', result.input.birthTime, '');
  check('PARTIAL_BAZI core mode', pc.chartMode, 'PARTIAL_BAZI');
  check('PARTIAL_BAZI hour precision', pc.timePrecision, 'UNKNOWN_TIME');
  check('PARTIAL_BAZI validation status', pc.pipeline.validationStatus, 'PARTIAL_VALID');
  check('PARTIAL_BAZI taiYuan still exported', hasValue(pc.taiYuan), true);
  check('PARTIAL_BAZI mingGong data condition', pc.fieldTrace.find((trace: any) => trace.field === 'mingGong')?.professionalResult, 'OPTIONAL_NOT_AVAILABLE');
}

// 客人看得到的文字不得出現後端英文列舉（primary／secondary／supporting）：後端送中文標籤，前端只照印。
{
  const result = attachBaziProfessionalCoreV5(analyzeBazi(fullInput), fullInput);
  const priority = (result.aiDeepAnalysis?.elementPriority ?? []) as any[];
  check('elementPriority 有內容', priority.length > 0, true);
  check('elementPriority 每項都有純中文 judgementLabel', priority.every((item) => /^[一-鿿]+$/.test(String(item.judgementLabel))), true);
  check('elementPriority 第一名標籤＝用神', priority[0]?.judgementLabel, '用神');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const table = require('node:fs').readFileSync('components/bazi/customer/ProfessionalBaziTable.tsx', 'utf8');
  check('ProfessionalBaziTable 不得印英文 judgementLevel', /\{[\w.?]*judgementLevel\}/.test(table), false);
}

// 同人同版本才能重用；錯版本不得因四柱值相同而放行。
{
  const birth = { birthDate: '1990-05-20', birthTime: '08:00', birthTimeKnown: true, gender: 'female' as const, timezone: 'Asia/Taipei' };
  const core = createBaziCore(birth);
  const runtime = { birthDate: birth.birthDate, birthTime: birth.birthTime, birthTimeKnown: true, gender: birth.gender, calendarType: 'solar' as const, timezone: birth.timezone };
  const freshAnalysis = analyzeBazi(runtime);
  assertReusableExactBaziCore(birth, core);
  for (const field of ['name', 'version', 'ruleSet', 'yearBoundary', 'monthBoundary', 'lateZiRule', 'timeCorrectionMode'] as const) {
    const old = { ...core, engine: { ...core.engine, [field]: 'STALE_VERSION' } };
    let rejected = false;
    try { assertReusableExactBaziCore(birth, old); } catch { rejected = true; }
    check(`重用拒絕過期 ${field}`, rejected, true);
    for (const [entry, run] of [
      ['analyzeBazi', () => analyzeBazi(runtime, old)],
      ['attachBaziProfessionalCoreV5', () => attachBaziProfessionalCoreV5(freshAnalysis, runtime, old)],
    ] as const) {
      let blocked = false;
      try { run(); } catch { blocked = true; }
      check(`${entry}拒絕過期 ${field}`, blocked, true);
    }
  }
  const fresh = analyzeBazi(runtime).professionalChart;
  const reused = analyzeBazi(runtime, core).professionalChart;
  for (const key of ['pillars', 'strengthAnalysis', 'structurePattern', 'gods'] as const) {
    check(`新算／重用同版本 ${key}`, reused[key], fresh[key]);
  }
}
console.log(`\nBAZI V5 CONTRACT — PASS ${pass} / FAIL ${fail}`);
if (fail > 0) process.exit(1);
console.log('BAZI_V5_CONTRACT_CERTIFIED=true');
