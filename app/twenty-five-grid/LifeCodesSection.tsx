'use client';

/**
 * 生命三密碼顯示區（二十五宮格下方）：三層——投胎密碼（五格）→ 終身生命密碼 → 終身幸運密碼，下方附算式。
 * 只讀引擎輸出，不新增公式；驗證閘門未通過就整區不出現。靜態呈現（無動畫、無光暈）。
 */
import { ELEMENT_TONES } from '@/lib/twenty-five-grid/palette';
import { buildLifeCodes } from '@/lib/twenty-five-grid/life-codes';
import type { TwentyFiveGridResult } from '@/lib/twenty-five-grid/engine';
import s from './grid25.module.css';

export default function LifeCodesSection({ result }: { result: TwentyFiveGridResult }) {
  let codes = null;
  try { codes = buildLifeCodes(result); } catch { codes = null; }
  if (!codes) return null;
  const lucky = ELEMENT_TONES[codes.luckyCode.element];
  return (
    <section className={s.card + ' ' + s.codes} data-testid="grid25-codes">
      <h2 className={s.h2}>【生命三密碼】</h2>
      <div className={s.codeLayer} data-testid="grid25-code-birth">
        <h3 className={s.codeName}>投胎出生密碼</h3>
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
        <p className={s.codeCalc} data-testid="grid25-code-calc-parts">{codes.calc.parts}</p>
        <p className={s.codeCalc} data-testid="grid25-code-calc-digits">{codes.calc.digits}</p>
      </div>
      <div className={s.codeLayer + ' ' + s.codeLife} data-testid="grid25-code-life">
        <h3 className={s.codeName}>影響生命密碼</h3>
        <b className={s.codeBig} data-testid="grid25-code-life-value">{codes.lifeCode.display}</b>
        <p className={s.codeCalc} data-testid="grid25-code-calc-total">{codes.calc.total}</p>
      </div>
      <div className={s.codeLayer + ' ' + s.codeLucky} data-testid="grid25-code-lucky" style={{ ['--el-deep' as string]: lucky.deep, ['--el' as string]: lucky.base, ['--el-lift' as string]: lucky.lift, color: lucky.text }}>
        <h3 className={s.codeName}>終身幸運密碼</h3>
        <b className={s.codeBig} data-testid="grid25-code-lucky-value">{codes.luckyCode.display}</b>
        <span className={s.codeEl}>{codes.luckyCode.element}</span>
      </div>
    </section>
  );
}
