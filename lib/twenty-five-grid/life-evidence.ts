import { buildAsuraContext } from './asura-context';
import type { BaziExtensionView } from './bazi-extension';
import type { BaziExtensionReadiness, CanonicalProfileLike } from './bazi-extension-ready';
import { APPROVAL_PENDING_LABEL } from './config';
import type { TwentyFiveGridResult } from './engine';
import { buildLifeCodes } from './life-codes';
import { TWENTY_FIVE_GRID_VERIFIER_VERSION } from './verifier';
import fifthSkill from '../../docs/技能戰鬥檔案/鬼魅阿修羅/二十五宮格第五格.json';

type ReadyInput = Extract<BaziExtensionReadiness, { ok: true }>['input'];
type Profile = CanonicalProfileLike & { subjectType?: string };
type Extension = BaziExtensionView | { state: 'error'; reason: string };

// The input object is unique to a calculation. A matching date alone cannot bind a late response.
export function buildLifeEvidence(result: TwentyFiveGridResult, profile: Profile | null,
  readiness: BaziExtensionReadiness, response: { input: ReadyInput; value: Extension } | null) {
  const codes = buildLifeCodes(result);
  if (!codes) return null;
  const pending = '規則待核可（' + APPROVAL_PENDING_LABEL + '）';
  const source = 'TwentyFiveGridSkill.md §二、十六、十八、十九 · ' + result.version;
  // Existing platform arithmetic only (待核准清單 §C). No chart meaning is assigned to the numbers.
  const row = buildAsuraContext(result, { kind: 'line', id: 'row-1' });
  // buildLifeCodes has independently verified the date, matrix and fixed elements.
  // Also bind the display fields to that exact matrix before selecting an approved entry.
  const { fifth, verification } = result;
  const bound = verification?.ok === true && verification.verifier === TWENTY_FIVE_GRID_VERIFIER_VERSION
    && verification.reasons?.length === 0 && result.firstRow.every((n, i) => n === result.matrix[0][i])
    && result.matrix[0][4] === fifth && codes.luckyCode.element === '水';
  const eligible = bound && Number.isInteger(fifth) && fifth >= 1 && fifth <= 10;
  const matches = eligible ? fifthSkill.entries.filter(entry => entry.code === codes.luckyCode.display) : [];
  const fifthGuide = matches.length === 1 ? {
    ...matches[0], label: fifthSkill.label, provenance: fifthSkill.provenance,
    source: fifthSkill.source, url: fifthSkill.url,
    reference: '鬼魅阿修羅／二十五宮格第五格.json · ' + fifthSkill.version + ' · ' + matches[0].code,
  } : null;
  const copy = fifthSkill.consultation;
  const special = fifthGuide?.code === copy.special.code;
  const template = special ? copy.special.question : fifthGuide ? copy.question : copy.general;
  const base = bound ? {
    heading: copy.heading, sum: codes.lifeCode.display, numberLabel: codes.lifeCode.numberLabel, code: codes.luckyCode.display,
    topics: copy.topics, genericChoices: copy.genericChoices,
    steps: special ? { prompt: copy.special.prompt, choices: copy.special.choices, hint: copy.special.hint } : null,
    title: fifthGuide?.title, guide: special ? copy.special.guide : fifthGuide?.text,
    question: template.replace('{sum}', codes.lifeCode.display).replace('{code}', codes.luckyCode.display),
    contactUrl: copy.contactUrl,
  } : null;
  const consultation = base && {
    ...base,
    sheets: [null, ...base.topics].map(topic => {
      const sheet = (choice: number | null) => {
        const message = consultationMessages(base, topic, choice);
        const neutral = base.title ? '' : copy.neutralIntro.replace('{sum}', base.sum).replace('{code}', base.code);
        return { ...message, teacher: neutral + message.teacher };
      };
      return { topic, direct: sheet(null), choices: (base.steps?.choices ?? base.genericChoices).map((_, i) => sheet(i)) };
    }),
  };
  const grid = { codes, pending, source, label: row.label, arithmetic: row.lines, fifthGuide, consultation };
  const empty = (status: string) => ({ ...grid, status, chart: null });
  if ('missing' in readiness) return empty('八字、紫微暫時無法取得。需要' + readiness.missing.join('、') + '。');
  if (profile?.subjectType !== 'SELF' || readiness.input.birthDate !== result.birthDate)
    return empty('非同一份本機出生資料，未帶入八字與紫微。');
  if (profile.timePrecision !== 'EXACT') return empty('缺少確切出生時間，八字與紫微暫時無法取得。');
  if (!response) return empty('八字與紫微核對中…');
  const b = response.value;
  if (response.input !== readiness.input || b.state !== 'ready' || !b.pillarCheck.passed || !b.lifeEvidence)
    return empty('八字與紫微未完成核對，暫時無法取得。');
  const e = b.lifeEvidence;
  const pattern = b.pattern;
  const voice = buildAsuraContext(result, { kind: 'bazi', facts: b.facts });
  const lines = voice.lines.filter(l => l.mode === '看' || l.mode === '聽');
  const strength = e.strength ?? '暫時無法取得（' + e.classicsStatus + '）';
  const gods = e.gods ? '喜神 ' + e.gods.joy + '、用神 ' + e.gods.useful : '喜用暫時無法取得（' + e.godsStatus + '）';
  return { ...grid, status: null, chart: {
    birth: '日主 ' + b.dayMaster.stem + b.dayMaster.element + ' · ' + b.pillars.map(p => p.label + ' ' + p.ganZhi).join('、'),
    ziwei: '紫微命宮在' + e.ming + ' · ' + (e.stars.length ? '主星 ' + e.stars.join('、') : '本宮無主星'),
    life: '當前大運 ' + (b.facts.currentDaYun ?? '暫時無法取得') + ' · 同黨占比 ' + (e.partyShare * 100).toFixed(1) + '%',
    pattern: pattern.label + ' · ' + pattern.displayText + '（' + pattern.status + '／' + pattern.sourceStatus + '）',
    strength: '旺衰定論 ' + strength,
    water: '八字四柱字面計數 · 水 ' + e.water + ' 字。' + gods,
    lines, voiceSource: '八字.json L169–177 · ' + b.engineVersion,
    detail: [pattern.reasonCode, pattern.formationStatus, '喜用 ' + e.godsStatus, '紫微斗數.json L138–139 · ' + e.version].join(' · '),
  } };
}
export type LifeEvidence = ReturnType<typeof buildLifeEvidence>;

type Consultation = { title?: string; sum: string; code: string; question: string; steps: { choices: { label: string; request: string }[] } | null; genericChoices: { label: string; request: string }[] };

/** Fixed conversation templates. Topic and help selection are local to this viewing. */
export function consultationMessages(data: Consultation, topic: string | null, choice: number | null) {
  const copy = fifthSkill.consultation;
  const prefix = topic && copy.topics.includes(topic) && topic !== '還沒想好'
    ? copy.topicPrefix.replace('{topic}', topic) : '';
  const selected = choice === null ? null : (data.steps?.choices ?? data.genericChoices)[choice];
  const intro = data.title ? copy.teacherIntro.replace('{sum}', data.sum).replace('{code}', data.code) : '';
  const teacher = !selected && !prefix ? data.question
    : intro + prefix + (selected ? copy.teacherRequest.replace('{help}', selected.label) : copy.general);
  return { teacher, person: selected ? prefix + selected.request : null };
}
