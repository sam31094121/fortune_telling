/**
 * 天地人二十五宮格 TwentyFiveGridEngine V1（純數學，前後端共用，離線可算）— 公式封存版
 * 規則（業主規格 二十五宮格核心技能檔案 V1.0，版本 TWENTY_FIVE_GRID_V1，不得靜默更改）：
 * - 輸入西元國曆 YYYY-MM-DD（也接受 YYYY/MM/DD、月日不補零、前後空白）。年份必須 4 位數（1000–9999），日期必須真實存在（含閏年）。
 * - 拆成 a＝年前兩位、b＝年後兩位、c＝月、d＝日；第五格 e＝(a+b+c+d) 各位數字「只相加一次」，不反覆縮減（例：104→1+0+4＝05）。
 * - 邊界規則：e 大於 99 視為錯誤並拋出（a+b+c+d 最大 99+99+12+31＝241，一次位數相加最大 19，實際不會發生，只作防護）。
 * - 第一排＝[a,b,c,d,e]；每往下一排，前一排向左循環移動兩格。共同總和＝a+b+c+d+e。
 * - 顯示一律補成兩位數（6→06）；運算用整數。
 * - 結果由獨立驗算器（verifier.ts，不共用本檔函式）重算；失敗就不輸出正式結果。
 * - 五行宮位只是屬性（固定表），不改任何數字。
 */
import { verifyTwentyFiveGrid, TWENTY_FIVE_GRID_VERIFIER_VERSION } from './verifier';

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

export interface GridVerification { ok: boolean; reasons: string[]; verifier: string }
/** 每筆正式結果都帶：公式版本、正規化輸入日期、矩陣、驗證狀態（含原因） */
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
  verification: GridVerification;
  verified: boolean;
}

export class TwentyFiveGridVerificationError extends Error {
  readonly reasons: string[];
  constructor(reasons: string[]) { super(TWENTY_FIVE_GRID_VERIFICATION_FAILED); this.name = 'TwentyFiveGridVerificationError'; this.reasons = reasons; }
}

export const pad2 = (n: number) => String(n).padStart(2, '0');
/** 各位數字相加一次（不反覆縮減） */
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

/** 交給獨立驗算器重算；本檔不自己判斷對錯。 */
export function verifyGridResult(result: TwentyFiveGridResult): GridVerification {
  const v = verifyTwentyFiveGrid({ birthDate: result && result.birthDate, matrix: result && result.matrix, elements: result && result.elements, commonSum: result && result.commonSum });
  const reasons = v.reasons.slice();
  if (!result || result.version !== TWENTY_FIVE_GRID_VERSION) reasons.push('VERSION_NOT_V1');
  return { ok: reasons.length === 0, reasons, verifier: v.verifier || TWENTY_FIVE_GRID_VERIFIER_VERSION };
}

/** 產生正式結果；驗證失敗不輸出結果，直接拋出（帶原因）。 */
export function generateTwentyFiveGrid(birthDate: string): TwentyFiveGridResult {
  const { year, month, day, iso } = parseGridBirthDate(birthDate);
  const a = Math.floor(year / 100), b = year % 100, c = month, d = day;
  const partsSum = a + b + c + d;
  const fifth = digitSum(partsSum);
  if (fifth > 99) throw new TwentyFiveGridVerificationError(['FIFTH_CELL_OVER_99']);
  const firstRow = [a, b, c, d, fifth];
  const matrix = buildCycle(firstRow);
  const elements = buildCycle<Element>([...ELEMENTS]);
  const commonSum = firstRow.reduce((s, v) => s + v, 0);
  const result: TwentyFiveGridResult = { version: TWENTY_FIVE_GRID_VERSION, birthDate: iso, parts: { a, b, c, d }, partsSum, fifth, firstRow, matrix, elements, commonSum, lineSums: sumLines(matrix), verification: { ok: false, reasons: [], verifier: TWENTY_FIVE_GRID_VERIFIER_VERSION }, verified: false };
  result.verification = verifyGridResult(result);
  result.verified = result.verification.ok;
  if (!result.verified) throw new TwentyFiveGridVerificationError(result.verification.reasons);
  return result;
}

/** 從 matrix 重新驗算（走獨立驗算器）；不信任既有旗標。 */
export function recomputeTwentyFiveGridVerified(result: TwentyFiveGridResult): boolean {
  return verifyGridResult(result).ok;
}

/** 老師與阿修羅共用的驗證閘門：旗標必須為 true，且獨立驗算器重算通過。 */
export function assertVerifiedTwentyFiveGrid(result: TwentyFiveGridResult): void {
  if (!result || result.verified !== true) throw new TwentyFiveGridVerificationError(['FLAG_NOT_VERIFIED']);
  const v = verifyGridResult(result);
  if (!v.ok) throw new TwentyFiveGridVerificationError(v.reasons);
}
