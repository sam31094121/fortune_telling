/**
 * TwentyFiveGridStatistics：全部由 matrix／elements 重算，可追溯到格位（第 1–25 號，由左上往右數）。
 * 重要：數字出現次數 ≠ 五行強弱。本統計不把頻率換算成任何五行力量。
 */
import { ELEMENTS, GRID_LINES, pad2, type Element, type TwentyFiveGridResult } from './engine';

export const FREQUENCY_NOT_STRENGTH = '數字出現次數只是計數，不代表五行強弱。';
export type Relation = '相生' | '被生' | '相剋' | '被剋' | '同行';
export interface GridCell { index: number; row: number; col: number; value: number; display: string; element: Element; sourceIndex: number }

/** a 對 b 的關係（木生火、火生土、土生金、金生水、水生木；木剋土、土剋水、水剋火、火剋金、金剋木） */
export function relationOf(a: Element, b: Element): Relation {
  const i = ELEMENTS.indexOf(a), j = ELEMENTS.indexOf(b);
  const d = (j - i + 5) % 5;
  return d === 0 ? '同行' : d === 1 ? '相生' : d === 4 ? '被生' : d === 2 ? '相剋' : '被剋';
}

export function computeTwentyFiveGridStatistics(result: TwentyFiveGridResult) {
  const { matrix, elements } = result;
  const cells: GridCell[] = [];
  matrix.forEach((row, r) => row.forEach((value, c) => cells.push({ index: r * 5 + c + 1, row: r + 1, col: c + 1, value, display: pad2(value), element: elements[r][c], sourceIndex: (c + 2 * r) % 5 })));
  const freq = new Map<number, GridCell[]>();
  cells.forEach((cell) => freq.set(cell.value, [...(freq.get(cell.value) ?? []), cell]));
  const frequency = [...freq.entries()].map(([value, at]) => ({ value, display: pad2(value), count: at.length, positions: at.map((x) => x.index) })).sort((x, y) => y.count - x.count || x.value - y.value);
  const repeats = frequency.filter((f) => f.count > 1);
  const lines = GRID_LINES.map((line) => {
    const values = line.cells.map(([r, c]) => matrix[r][c]);
    return { id: line.id, label: line.label, kind: line.kind, values, combo: values.map(pad2).join('-'), elements: line.cells.map(([r, c]) => elements[r][c]), positions: line.cells.map(([r, c]) => r * 5 + c + 1), total: values.reduce((s, v) => s + v, 0) };
  });
  const center = cells[12];
  const elementDistribution = ELEMENTS.map((element) => {
    const at = cells.filter((x) => x.element === element);
    return { element, count: at.length, positions: at.map((x) => x.index), values: at.map((x) => x.value) };
  });
  const dirs = [
    { id: 'horizontal', label: '橫向相鄰（左→右）', dr: 0, dc: 1 },
    { id: 'vertical', label: '直向相鄰（上→下）', dr: 1, dc: 0 },
    { id: 'diagonalDown', label: '斜向相鄰（左上→右下）', dr: 1, dc: 1 },
    { id: 'antiDiagonalDown', label: '斜向相鄰（右上→左下）', dr: 1, dc: -1 },
  ];
  const relations = dirs.map((dir) => {
    const counts: Record<Relation, number> = { 相生: 0, 被生: 0, 相剋: 0, 被剋: 0, 同行: 0 };
    const pairs: { from: number; to: number; relation: Relation }[] = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const r2 = r + dir.dr, c2 = c + dir.dc;
      if (r2 > 4 || c2 < 0 || c2 > 4) continue;
      const relation = relationOf(elements[r][c], elements[r2][c2]);
      counts[relation] += 1; pairs.push({ from: r * 5 + c + 1, to: r2 * 5 + c2 + 1, relation });
    }
    return { id: dir.id, label: dir.label, counts, pairs };
  });
  return { raw: cells.map((x) => x.value), cells, frequency, repeats, lines, center, elementDistribution, relations, note: FREQUENCY_NOT_STRENGTH };
}
export type TwentyFiveGridStatistics = ReturnType<typeof computeTwentyFiveGridStatistics>;
