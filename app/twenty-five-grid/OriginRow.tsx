'use client';

/** 第一排五格的來由標籤列（貼在宮格第一排正上方，欄寬與宮格五欄對齊）。純文字標示，不算任何東西。 */
import { FIRST_ROW_ORIGINS } from './visual';
import s from './grid25.module.css';

export default function OriginRow({ lit }: { lit?: boolean }) {
  return (
    <ol className={s.originRow + (lit ? ' ' + s.originLit : '')} aria-label="第一排五格的來由" data-testid="grid25-origins">
      {FIRST_ROW_ORIGINS.map((t, i) => <li key={t} data-testid={'grid25-origin-' + (i + 1)}>{t}</li>)}
    </ol>
  );
}
