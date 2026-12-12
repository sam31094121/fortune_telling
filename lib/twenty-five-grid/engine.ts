/**
 * 天地人二十五宮格 TwentyFiveGridEngine（純數學，前後端共用，離線可算）
 * 規則（業主規格 2026-12-12，版本 TWENTY_FIVE_GRID_V1）：
 * - 輸入西元國曆 YYYY-MM-DD（也接受 YYYY/MM/DD）。年份必須 4 位數（1000–9999），日期必須真實存在。
 * - 拆成 a＝年前兩位、b＝年後兩位、c＝月、d＝日；第五格 e＝(a+b+c+d) 的各位數字相加（只加一次，例：127→1+2+7＝10）。
 * - 邊界規則：若 e 大於 99 則再做位數相加直到 ≤99（a+b+c+d 最大 99+99+12+31＝241，實際不會發生，只作防護）。
 * - 第一排＝[a,b,c,d,e]；每往下一排，前一排向左循環移動兩格。matrix[r][col]＝第一排[(col+2r) mod 5]。
 * - 共同總和＝a+b+c+d+e。五橫、五直、兩條主對角線各含第一排五數各一次，所以 12 線等和。
 * - 顯示一律補成兩位數（6→06）；運算用整數。
 * - verified 只由實際加總決定；assertVerifiedTwentyFiveGrid 會從 matrix 重新實算（防竄改）。
 * - 五行只是宮位屬性（同一循環排列），不改任何數字。
 */
export const TWENTY_FIVE_GRID_VERSION = 'TWENTY_FIVE_GRID_V1';
export const TWENTY_FIVE_GRID_VERIFICATION_FAILED = 'TWENTY_FIVE_GRID_VERIFICATION_FAILED';
export const TWENTY_FIVE_GRID_RANGE = { min: '1900-01-01', max: '2099-12-31' } as const;

export const ELEMENTS = ['木', '火', '土', '金', '水'] as const;
export type Element = (typeof ELEMENTS)[number];
/** 固定配色（不用純白；最暗不低於 #0b0e1a） */
export const ELEMENT_COLORS: Record<Element, { fill: string; text: string; name: string }> = {
  木: { fill: '#2f8f5b', text: '#e3f7ea', name: '綠色' },
  火: { fill: '#c0392b', text: '#fde2dc', name: '紅色' },
  土: { fill: '#b8862b', text: '#fbeccb', name: '土黃色' },
  金: { fill: '#8e97a6', text: '#f1f3f6', name: '銀灰色' },
  水: { fill: '#2b6cb0', text: '#dbeafe', name: '藍色' },
};

export type GridLineKind = 'row' | 'column' | 'diagonal';
export interface GridLine { id: string; kind: GridLineKind; label: string; cells: ReadonlyArray<readonly [number, number]> }
const ORD = ['一', '二', '三', '四', '五'];
const IDX = [0, 1, 2, 3, 4];
export const GRID_LINES: ReadonlyArray<GridLine> = [
  ...IDX.map((r) => ({ id: 'row-' + (r + 1), kind: 'row' as const, label: '第' + ORD[r] + '橫線', cells: IDX.map((c) => [r, c] as const) })),
  ...IDX.map((c) => ({ id: 'column-' + (c + 1), kind: 'column' as const, label: '第' + ORD[c] + '直線', cells: IDX.map((r) => [r, c] as const) })),
  { id: 'diagonal-main', kind: 'diagonal', label: '主對角線（左上→右下）', cells: IDX.map((i) => [i, i] as const) },
  { id: 'diagonal-anti', kind: 'diagonal', label: '副對角線（右上→左下）', cells: IDX.map((i) => [i, 4 - i] as const) },
];

export interface TwentyFiveGridResult {
  version: typeof TWENTY_FIVE_GRID_VERSION;
  birthDate: string;
  parts: { a: number; b: number; c: number; d: number };
  partsSum: number;
  fifth: number;
  firstRow: number[];
  matrix: number[][];
  elements: Element[][];
  commonSum: number;
  lineSums: { id: string; label: string; kind: GridLineKind; values: number[]; total: number }[];
  verified: boolean;
}

export const pad2 = (n: number) => String(n).padStart(2, '0');
export const digitSum = (n: number) => String(Math.abs(Math.trunc(n))).split('').reduce((s, ch) => s + Number(ch), 0);

export function parseGridBirthDate(input: string): { year: number; month: number; day: number; iso: string } {
  const m = /^\s*(\d{4})[-/](\d{1,2})[-/](\d{1,2})\s*$/.exec(String(input ?? ''));
  if (!m) throw new Error('TWENTY_FIVE_GRID_INVALID_DATE');
  const year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
  if (year < 1000 || month < 1 || month > 12 || day < 1) throw new Error('TWENTY_FIVE_GRID_INVALID_DATE');
  const dim = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > dim) throw new Error('TWENTY_FIVE_GRID_INVALID_DATE');
  return { year, month, day, iso: m[1] + '-' + pad2(month) + '-' + pad2(day) };
}

export function rotateLeft<T>(row: readonly T[], k: number): T[] {
  const n = row.length; return row.map((_, i) => row[(i + k) % n]);
}

function buildCycle<T>(first: readonly T[]): T[][] {
  const rows: T[][] = [first.slice()];
  for (let r = 1; r < 5; r++) rows.push(rotateLeft(rows[r - 1], 2));
  return rows;
}

function sumLines(matrix: number[][]) {
  return GRID_LINES.map((line) => {
    const values = line.cells.map(([r, c]) => matrix[r][c]);
    return { id: line.id, label: line.label, kind: line.kind, values, total: values.reduce((s, v) => s + v, 0) };
  });
}

export function generateTwentyFiveGrid(birthDate: string): TwentyFiveGridResult {
  const { year, month, day, iso } = parseGridBirthDate(birthDate);
  const a = Math.floor(year / 100), b = year % 100, c = month, d = day;
  const partsSum = a + b + c + d;
  let fifth = digitSum(partsSum);
  while (fifth > 99) fifth = digitSum(fifth);
  const firstRow = [a, b, c, d, fifth];
  const matrix = buildCycle(firstRow);
  const elements = buildCycle<Element>([...ELEMENTS]);
  const commonSum = firstRow.reduce((s, v) => s + v, 0);
  const lineSums = sumLines(matrix);
  const result: TwentyFiveGridResult = { version: TWENTY_FIVE_GRID_VERSION, birthDate: iso, parts: { a, b, c, d }, partsSum, fifth, firstRow, matrix, elements, commonSum, lineSums, verified: false };
  result.verified = recomputeTwentyFiveGridVerified(result);
  return result;
}

/** 從 matrix 重新實算 12 條線、檢查每格 00–99 整數與五行拉丁方陣；不信任既有旗標。 */
export function recomputeTwentyFiveGridVerified(result: TwentyFiveGridResult): boolean {
  const matrix = result && result.matrix;
  if (!Array.isArray(matrix) || matrix.length !== 5) return false;
  if (!matrix.every((row) => Array.isArray(row) && row.length === 5 && row.every((v) => Number.isInteger(v) && v >= 0 && v <= 99))) return false;
  if (!Number.isInteger(result.commonSum)) return false;
  if (!sumLines(matrix).every((l) => l.total === result.commonSum)) return false;
  const el = result.elements;
  if (!Array.isArray(el) || el.length !== 5) return false;
  return GRID_LINES.every((line) => new Set(line.cells.map(([r, c]) => el[r] && el[r][c])).size === 5 && line.cells.every(([r, c]) => (ELEMENTS as readonly string[]).includes(el[r][c])));
}

export function assertVerifiedTwentyFiveGrid(result: TwentyFiveGridResult): void {
  if (!result || result.verified !== true) throw new Error(TWENTY_FIVE_GRID_VERIFICATION_FAILED);
  if (!recomputeTwentyFiveGridVerified(result)) throw new Error(TWENTY_FIVE_GRID_VERIFICATION_FAILED);
}
