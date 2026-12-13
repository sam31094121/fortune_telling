/**
 * 二十五宮格獨立驗算器（TWENTY_FIVE_GRID_VERIFIER_V1）
 * 與運算引擎分開實作：本檔不 import 引擎的任何函式，日期解析、位數相加、循環、12 線、五行表都用自己的程式重算。
 * 輸入：出生日期（YYYY-MM-DD）＋ 原始 5×5 矩陣＋ 五行矩陣。任何一項不符就回傳失敗原因，呼叫端不得輸出正式結果。
 */
export const TWENTY_FIVE_GRID_VERIFIER_VERSION = 'TWENTY_FIVE_GRID_VERIFIER_V1';

/** 固定五行宮位表（業主規格封存，不可改） */
const FIXED_ELEMENT_TABLE: ReadonlyArray<ReadonlyArray<string>> = [
  ['木', '火', '土', '金', '水'],
  ['土', '金', '水', '木', '火'],
  ['水', '木', '火', '土', '金'],
  ['火', '土', '金', '水', '木'],
  ['金', '水', '木', '火', '土'],
];

export interface VerifierInput { birthDate: string; matrix: number[][]; elements: string[][]; commonSum?: number }
export interface VerifierOutput { ok: boolean; reasons: string[]; verifier: typeof TWENTY_FIVE_GRID_VERIFIER_VERSION }

function lineCoords(): { id: string; cells: [number, number][] }[] {
  const out: { id: string; cells: [number, number][] }[] = [];
  for (let i = 0; i < 5; i++) out.push({ id: 'row-' + (i + 1), cells: [0, 1, 2, 3, 4].map((c) => [i, c] as [number, number]) });
  for (let i = 0; i < 5; i++) out.push({ id: 'column-' + (i + 1), cells: [0, 1, 2, 3, 4].map((r) => [r, i] as [number, number]) });
  out.push({ id: 'diagonal-main', cells: [0, 1, 2, 3, 4].map((i) => [i, i] as [number, number]) });
  out.push({ id: 'diagonal-anti', cells: [0, 1, 2, 3, 4].map((i) => [i, 4 - i] as [number, number]) });
  return out;
}

function isLeap(y: number) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }

export function verifyTwentyFiveGrid(input: VerifierInput): VerifierOutput {
  const reasons: string[] = [];
  const done = (): VerifierOutput => ({ ok: reasons.length === 0, reasons, verifier: TWENTY_FIVE_GRID_VERIFIER_VERSION });
  const matrix = input && input.matrix;
  const shapeOk = Array.isArray(matrix) && matrix.length === 5 && matrix.every((row) => Array.isArray(row) && row.length === 5);
  if (!shapeOk) { reasons.push('MATRIX_SHAPE_NOT_5X5'); return done(); }
  // 每格 00–99 整數
  matrix.forEach((row, r) => row.forEach((v, c) => { if (!(typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 99)) reasons.push('CELL_OUT_OF_RANGE:r' + (r + 1) + 'c' + (c + 1)); }));
  // 由日期獨立重建第一排（只做一次位數相加）
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(input.birthDate));
  let expectedRow: number[] | null = null;
  if (!m) reasons.push('DATE_FORMAT_INVALID');
  else {
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    const dim = [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
    if (y < 1000 || mo < 1 || mo > 12 || d < 1 || d > dim) reasons.push('DATE_NOT_REAL');
    else {
      const a = Number(m[1].slice(0, 2)), b = Number(m[1].slice(2, 4));
      const total = a + b + mo + d;
      let e = 0; String(total).split('').forEach((ch) => { e += Number(ch); });
      if (e > 99) reasons.push('FIFTH_CELL_OVER_99');
      expectedRow = [a, b, mo, d, e];
    }
  }
  if (expectedRow && matrix[0].some((v, i) => v !== expectedRow![i])) reasons.push('ROW1_NOT_REBUILT_FROM_DATE');
  // 每往下一排＝前一排向左循環 2 格
  for (let r = 1; r < 5; r++) {
    const prev = matrix[r - 1];
    const want = [0, 1, 2, 3, 4].map((i) => prev[(i + 2) % 5]);
    if (matrix[r].some((v, i) => v !== want[i])) reasons.push('ROTATION_MISMATCH:row-' + (r + 1));
  }
  // 12 線都要等於第一排總和
  const row1Sum = matrix[0].reduce((s, v) => s + v, 0);
  if (typeof input.commonSum === 'number' && input.commonSum !== row1Sum) reasons.push('COMMON_SUM_DIFFERS_FROM_ROW1');
  const lines = lineCoords();
  if (lines.length !== 12) reasons.push('LINE_COUNT_NOT_12');
  lines.forEach((ln) => { const t = ln.cells.reduce((s, [r, c]) => s + matrix[r][c], 0); if (t !== row1Sum) reasons.push('LINE_SUM_MISMATCH:' + ln.id); });
  // 五行宮位必須等於固定表，且 12 線各含五行一次
  const el = input.elements;
  const elShape = Array.isArray(el) && el.length === 5 && el.every((row) => Array.isArray(row) && row.length === 5);
  if (!elShape) reasons.push('ELEMENT_SHAPE_NOT_5X5');
  else {
    if (!FIXED_ELEMENT_TABLE.every((row, r) => row.every((x, c) => el[r][c] === x))) reasons.push('ELEMENT_TABLE_MISMATCH');
    lines.forEach((ln) => { if (new Set(ln.cells.map(([r, c]) => el[r][c])).size !== 5) reasons.push('ELEMENT_LINE_NOT_ALL_FIVE:' + ln.id); });
  }
  return done();
}
