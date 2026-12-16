'use client';

/**
 * 共同總和刻度尺：在大數字底下畫一條 24～174 的尺，標出這個人的位置。
 * 純展示：位置只是 (總和 − 24) ÷ (174 − 24) 的比例換算，總和本身直接讀引擎算好的 result.commonSum，不重算。
 * 靜態繪製（無動畫、無閃爍、無外光暈），全部用程式畫，不用圖檔。
 */
import { GRID25_SUM_MAX, GRID25_SUM_MIN, GRID25_SUM_TICKS, sumScalePercent } from './visual';
import s from './grid25.module.css';

export default function SumScale({ value, lit }: { value: number; lit?: boolean }) {
  const pct = sumScalePercent(value);
  return (
    <div className={s.scale + (lit ? ' ' + s.scaleLit : '')} data-testid="grid25-scale" data-lit={lit ? '1' : '0'}>
      <div className={s.scaleTrack} role="img" aria-label={'共同總和 ' + value + '，落在 ' + GRID25_SUM_MIN + '～' + GRID25_SUM_MAX + ' 的刻度上'}>
        <span className={s.scaleFill} style={{ width: pct + '%' }} aria-hidden="true" />
        {GRID25_SUM_TICKS.map((t) => <span key={t} className={s.scaleTick} style={{ left: sumScalePercent(t) + '%' }} aria-hidden="true" />)}
        <span className={s.scalePin} style={{ left: pct + '%' }} data-testid="grid25-scale-pin" aria-hidden="true"><b>{value}</b></span>
      </div>
      <ol className={s.scaleLabels} aria-hidden="true">
        {GRID25_SUM_TICKS.map((t, i) => <li key={t} className={i === 0 ? s.scaleFirst : i === GRID25_SUM_TICKS.length - 1 ? s.scaleLast : ''} style={{ left: sumScalePercent(t) + '%' }}>{t}</li>)}
      </ol>
      <p className={s.scaleNote}>1900–2027 年所有生日都落在 {GRID25_SUM_MIN}～{GRID25_SUM_MAX} 之間</p>
    </div>
  );
}
