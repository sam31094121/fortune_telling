'use client';

/**
 * 生命三密碼顯示區（二十五宮格下方）：上方是主焦點「投胎出生密碼」五格，下方左右並排「影響生命密碼」與「終身幸運密碼」，算式收在最下方的收合列。
 * 先過技能貫通層（resolveSkillScene 的 life-codes 場景）：閘門沒過＝BLOCKED＝整區不出現；色塊與算式列仍直接讀 buildLifeCodes 的結構化輸出。
 * 只讀引擎輸出，不新增公式。靜態呈現（無動畫、無光暈）。
 * 每個密碼底下有一顆「在宮格亮出」按鈕（2026-12-17 新增）：亮格效果做在宮格與刻度尺上，本區塊仍然靜態。
 * 每個密碼附一句白話導讀，只說明這個數字是什麼（出生五格／五格總和／第五格），不加任何額外意義。
 */
import { ELEMENT_TONES } from '@/lib/twenty-five-grid/palette';
import type { LifeEvidence } from '@/lib/twenty-five-grid/life-evidence';
import { buildLifeCodes, type GuideKind } from '@/lib/twenty-five-grid/life-codes';
import { resolveSkillScene } from '@/lib/skill-hub';
import type { TwentyFiveGridResult } from '@/lib/twenty-five-grid/engine';
import { CODE_FOCUS_ACTION, type CodeFocus } from './visual';
import s from './grid25.module.css';
import AskTeacher from './AskTeacher';

export default function LifeCodesSection({ result, evidence, onStart, topic, focus = null, onFocus }: {
  topic: string | null;
  result: TwentyFiveGridResult;
  evidence: LifeEvidence;
  onStart: (kind: GuideKind, button: HTMLButtonElement, guided?: boolean) => void;
  focus?: CodeFocus | null;
  onFocus?: (k: CodeFocus) => void;
}) {
  let codes = null;
  let hubLabel = '';
  try {
    const hub = resolveSkillScene(result, 'life-codes');
    if (hub.status !== 'OK') return null;
    hubLabel = hub.statusLabel;
    codes = buildLifeCodes(result);
  } catch { codes = null; }
  if (!codes) return null;
  const lucky = ELEMENT_TONES[codes.luckyCode.element];
  const link = (k: CodeFocus) => onFocus ? (
    <button type="button" className={s.codeLink} aria-pressed={focus === k} data-testid={'grid25-code-link-' + k} onClick={() => onFocus(k)}>{focus === k ? '收起亮格' : CODE_FOCUS_ACTION[k]}</button>
  ) : null;
  return (
    <section className={s.card + ' ' + s.codes} data-testid="grid25-codes">
      <h2 className={s.h2}>【生命三密碼】</h2>
      <button type="button" className={s.walk} onClick={e => onStart('birth', e.currentTarget, true)}>帶我看懂　›</button>
      <div className={s.codeLayer + ' ' + s.codeBirth} data-testid="grid25-code-birth">
        <h3 className={s.codeName}>投胎出生密碼</h3>
        <button type="button" className={s.codePlay} aria-label="演示投胎出生密碼" onClick={e => onStart('birth', e.currentTarget)}>▶</button>
        <p className={s.codeGuide} data-testid="grid25-code-guide-birth">這是你入世時帶著的底子：生日拆出的四段數字，再加上第五格。</p>
        <ol className={s.codeCells}>
          {codes.birthCode.map((c) => {
            const t = ELEMENT_TONES[c.element];
            return (
              <li key={c.element} className={s.codeCell} style={{ ['--el-deep' as string]: t.deep, ['--el' as string]: t.base, ['--el-lift' as string]: t.lift, color: t.text }}>
                <b>{c.display}</b><span>{c.element}</span>
              </li>
            );
          })}
        </ol>
        {link('birth')}
      </div>
      <div className={s.codeDuo}>
        <div className={s.codeLayer + ' ' + s.codeLife} data-testid="grid25-code-life">
          <h3 className={s.codeName}>影響生命密碼</h3>
        <button type="button" className={s.codePlay} aria-label="演示影響生命密碼" onClick={e => onStart('life', e.currentTarget)}>▶</button>
          <p className={s.codeGuide} data-testid="grid25-code-guide-life">五格加總的結果，像串起整張宮格的一條主線。</p>
          <b className={s.codeBig} data-testid="grid25-code-life-value">{codes.lifeCode.numberLabel}</b>
          {evidence?.consultation && <AskTeacher data={evidence.consultation} topic={topic} />}
          {link('life')}
        </div>
        <div className={s.codeLayer + ' ' + s.codeLucky} data-testid="grid25-code-lucky" style={{ ['--el-deep' as string]: lucky.deep, ['--el' as string]: lucky.base, ['--el-lift' as string]: lucky.lift, color: lucky.text }}>
          <h3 className={s.codeName}>終身幸運密碼</h3>
        <button type="button" className={s.codePlay} aria-label="演示終身幸運密碼" onClick={e => onStart('lucky', e.currentTarget)}>▶</button>
          <p className={s.codeGuide} data-testid="grid25-code-guide-lucky">生日數字加總後的第五格，是你一路帶著的那一格。</p>
          <b className={s.codeBig} data-testid="grid25-code-lucky-value">{codes.luckyCode.display}</b>
          <span className={s.codeEl}>{codes.luckyCode.element}</span>
          {link('lucky')}
        </div>
      </div>
      <details className={s.codeCalcBox}>
        <summary>算式</summary>
        <p className={s.codeCalc}>{codes.basis.birth}</p>
        <p className={s.codeCalc} data-testid="grid25-code-calc-parts">{codes.calc.parts}</p>
        <p className={s.codeCalc} data-testid="grid25-code-calc-digits">{codes.calc.digits}</p>
        <p className={s.codeCalc}>{codes.basis.life}</p>
        <p className={s.codeCalc} data-testid="grid25-code-calc-total">{codes.calc.total}</p>
        <p className={s.codeCalc}>{codes.basis.lucky}</p>
        <p className={s.codeStatus} data-testid="grid25-code-status">{hubLabel}</p>
      </details>
      {evidence && <details className={s.codeCalcBox}>
        <summary>阿修羅命魂解說與依據</summary>
        <p>{evidence.label}</p><p>{evidence.source}</p>
        {evidence.arithmetic.map(line => <p key={line.mode}><b>{line.mode}</b>　{line.text}</p>)}
        {evidence.chart ? <>
          <p>{evidence.chart.birth}</p><p>{evidence.chart.ziwei}</p>
          <p>{evidence.chart.life}</p><p>{evidence.chart.pattern}</p><p>{evidence.chart.strength}</p>
          <p>{evidence.chart.water}</p><p>{evidence.chart.voiceSource}</p>
          {evidence.chart.lines.map(line => <p key={line.mode}><b>{line.mode}</b>　{line.text}</p>)}
          <p>{evidence.chart.detail}</p>
        </> : <p>{evidence.status}</p>}
        <p>數字與命盤的個人判讀 · {evidence.pending} · 漢・董仲舒《春秋繁露》卷十三〈五行相生第五十九〉（景印文淵閣四庫全書本，維基文庫可查）</p>
      </details>}
    </section>
  );
}
