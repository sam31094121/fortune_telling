'use client';

/**
 * 五格一組的線：選一類（橫／直／↘／↙）再選第幾條，宮格上就亮出那一組五格，下方用算式列寫出五個數字與五行。
 * 20 條線的數字、五行全部來自 lib/twenty-five-grid/full-lines.ts（讀引擎輸出現算現驗）；本元件不算任何東西，也沒有動畫。
 */
import { ELEMENT_TONES } from '@/lib/twenty-five-grid/palette';
import { FULL_LINE_KINDS, type FullLine } from '@/lib/twenty-five-grid/full-lines';
import { COMPASS, lineDirectionName, lineDirectionShort } from './directions';
import s from './grid25.module.css';

const CHIP: Record<string, string[]> = { row: ['一', '二', '三', '四', '五'], column: ['一', '二', '三', '四', '五'], down: ['主', '折一', '折二', '折三', '折四'], up: ['副', '折一', '折二', '折三', '折四'] };

export default function LinePatternBar({ lines, selected, onSelect, commonSum, allComplete }: { lines: FullLine[]; selected: FullLine; onSelect: (id: string) => void; commonSum: number; allComplete: boolean }) {
  const inKind = lines.filter((l) => l.kind === selected.kind);
  const dirName = lineDirectionName(selected);
  return (
    <div className={s.fl} data-testid="grid25-fl">
      <div className={s.flKinds} role="group" aria-label="五格一組的線：選方向">
        {FULL_LINE_KINDS.map((k) => (
          <button type="button" key={k.kind} aria-pressed={selected.kind === k.kind} aria-label={k.title} data-testid={'grid25-fl-kind-' + k.kind}
            onClick={() => { const to = lines.find((l) => l.kind === k.kind && l.slot === selected.slot); if (to) onSelect(to.id); }}>{k.short}</button>
        ))}
      </div>
      <div className={s.flChips} role="group" aria-label="第幾條">
        {inKind.map((l) => (
          <button type="button" key={l.id} aria-pressed={selected.id === l.id} aria-label={l.label} data-testid={'grid25-fl-' + l.id} onClick={() => onSelect(l.id)}>{CHIP[l.kind][l.slot]}<small aria-hidden="true">{lineDirectionShort(l)}</small></button>
        ))}
      </div>
      <div className={s.compass} role="group" aria-label="方位：宮格上方為北、下方為南、左為西、右為東" data-testid="grid25-compass">
        {COMPASS.map((c) => {
          const target = lines.find((l) => l.id === c.id);
          if (!target) return null;
          return (
            <button type="button" key={c.key} className={s['compass_' + c.key]} aria-pressed={selected.id === c.id} aria-label={lineDirectionName(target) ?? c.text} data-testid={'grid25-compass-' + c.key} onClick={() => onSelect(c.id)}>{c.text}</button>
          );
        })}
        <span className={s.compassMid} aria-hidden="true">{selected.kind === 'row' || selected.kind === 'column' ? '＋' : selected.kind === 'down' ? '↘' : '↙'}</span>
      </div>
      {dirName && <p className={s.flDir} key={'d-' + selected.id} data-testid="grid25-fl-dir">{dirName}</p>}
      <ol key={selected.id} className={s.flFormula} data-testid="grid25-fl-formula" aria-label={selected.label}>
        {selected.cells.map(([r, c], i) => {
          const t = ELEMENT_TONES[selected.elements[i]];
          return (
            <li key={r + '-' + c} className={s.flCell} style={{ ['--el-deep' as string]: t.deep, ['--el' as string]: t.base, ['--el-lift' as string]: t.lift, color: t.text }}>
              <b>{selected.displays[i]}</b><span>{selected.elements[i]}</span>
            </li>
          );
        })}
        <li className={s.flSum} data-testid="grid25-fl-total">＝{selected.total}</li>
      </ol>
      <p className={s.flCap} data-testid="grid25-fl-cap"><span>{selected.label}</span><em data-ok={selected.complete && selected.total === commonSum ? '1' : '0'}>{selected.complete ? '五行齊全 ✓' : '五行不全'}{allComplete ? '' : '（有線未齊）'}</em></p>
    </div>
  );
}
