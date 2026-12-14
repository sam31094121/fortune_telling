/**
 * 二十五宮格「全線」唯讀層：把 5×5 宮格裡所有「五格一組」的線列出來，數字與五行全部取自 TwentyFiveGridEngine 的輸出（matrix、elements），不新增公式、不改引擎。
 * 共 20 條：5 條橫線、5 條直線、5 條「左上→右下」斜線（含主對角線，其餘 4 條穿過邊緣折回）、5 條「右上→左下」斜線（含副對角線，其餘 4 條折回）。
 * 每條線是否「五行齊全、數字同一組」不是假設，而是逐條用引擎輸出現場驗：complete／sameNumbers／step 都是算出來的；不成立就如實標出，不硬湊。
 * 只有既有驗證閘門（assertVerifiedTwentyFiveGrid）通過時才輸出；否則回傳 null。
 */
import { ELEMENTS, assertVerifiedTwentyFiveGrid, pad2, type Element, type TwentyFiveGridResult } from './engine';

export type FullLineKind = 'row' | 'column' | 'down' | 'up';
export interface FullLine {
  id: string;
  kind: FullLineKind;
  /** 該類別內第幾條（0–4）；斜線的 0 是主／副對角線，1–4 是折回的線 */
  slot: number;
  label: string;
  /** 是否穿過邊緣折回（只有斜線有） */
  wrapped: boolean;
  cells: ReadonlyArray<readonly [number, number]>;
  numbers: number[];
  displays: string[];
  elements: Element[];
  total: number;
  /** 五個五行各出現一次 */
  complete: boolean;
  /** 五個數字與第一排五個數字是同一組（多重集合相同） */
  sameNumbers: boolean;
  /** 沿線方向，木火土金水次序上每格前進幾步（固定才給值，否則 null） */
  step: number | null;
}

export const FULL_LINE_KINDS: ReadonlyArray<{ kind: FullLineKind; short: string; title: string }> = [
  { kind: 'row', short: '橫', title: '橫線' },
  { kind: 'column', short: '直', title: '直線' },
  { kind: 'down', short: '↘', title: '左上→右下' },
  { kind: 'up', short: '↙', title: '右上→左下' },
];

const ORD = ['一', '二', '三', '四', '五'];
const IDX = [0, 1, 2, 3, 4];

export function fullLineSpec(kind: FullLineKind, slot: number): { id: string; label: string; wrapped: boolean; cells: Array<readonly [number, number]> } {
  if (kind === 'row') return { id: 'row-' + (slot + 1), label: '第' + ORD[slot] + '橫線', wrapped: false, cells: IDX.map((c) => [slot, c] as const) };
  if (kind === 'column') return { id: 'column-' + (slot + 1), label: '第' + ORD[slot] + '直線', wrapped: false, cells: IDX.map((r) => [r, slot] as const) };
  if (kind === 'down') return { id: slot === 0 ? 'diagonal-main' : 'wrap-down-' + slot, label: slot === 0 ? '主對角線（左上→右下）' : '左上→右下 折線' + ORD[slot - 1], wrapped: slot !== 0, cells: IDX.map((i) => [i, (i + slot) % 5] as const) };
  return { id: slot === 0 ? 'diagonal-anti' : 'wrap-up-' + slot, label: slot === 0 ? '副對角線（右上→左下）' : '右上→左下 折線' + ORD[slot - 1], wrapped: slot !== 0, cells: IDX.map((i) => [i, (((4 - i - slot) % 5) + 5) % 5] as const) };
}

export function buildFullLines(result: TwentyFiveGridResult): FullLine[] | null {
  try { assertVerifiedTwentyFiveGrid(result); } catch { return null; }
  const m = result.matrix; const e = result.elements;
  if (!Array.isArray(m) || m.length !== 5 || !Array.isArray(e) || e.length !== 5) return null;
  const sortedRow = result.firstRow.slice().sort((a, b) => a - b).join(',');
  const out: FullLine[] = [];
  for (const { kind } of FULL_LINE_KINDS) {
    for (const slot of IDX) {
      const spec = fullLineSpec(kind, slot);
      const numbers = spec.cells.map(([r, c]) => m[r][c]);
      const elements = spec.cells.map(([r, c]) => e[r][c]);
      const idx = elements.map((x) => ELEMENTS.indexOf(x));
      const steps = idx.slice(1).map((v, i) => (((v - idx[i]) % 5) + 5) % 5);
      const complete = new Set(elements).size === 5;
      out.push({
        id: spec.id, kind, slot, label: spec.label, wrapped: spec.wrapped, cells: spec.cells,
        numbers, displays: numbers.map(pad2), elements, total: numbers.reduce((s, v) => s + v, 0),
        complete, sameNumbers: numbers.slice().sort((a, b) => a - b).join(',') === sortedRow,
        step: steps.every((s) => s === steps[0]) ? steps[0] : null,
      });
    }
  }
  return out;
}

export interface FullLineSummary { count: number; allComplete: boolean; allSameNumbers: boolean; allSameTotal: boolean; stepByKind: Record<FullLineKind, number | null>; failing: string[] }
export function summarizeFullLines(lines: FullLine[], commonSum: number): FullLineSummary {
  const stepByKind = {} as Record<FullLineKind, number | null>;
  for (const { kind } of FULL_LINE_KINDS) {
    const steps = new Set(lines.filter((l) => l.kind === kind).map((l) => l.step));
    stepByKind[kind] = steps.size === 1 ? ([...steps][0] ?? null) : null;
  }
  return {
    count: lines.length,
    allComplete: lines.every((l) => l.complete),
    allSameNumbers: lines.every((l) => l.sameNumbers),
    allSameTotal: lines.every((l) => l.total === commonSum),
    stepByKind,
    failing: lines.filter((l) => !l.complete || !l.sameNumbers || l.step === null || l.total !== commonSum).map((l) => l.id),
  };
}
