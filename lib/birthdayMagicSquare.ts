/**
 * 生日數字方陣 V1（數字論好壞卡片內的獨立功能）。
 * 純函式：不用 LLM、不用隨機數、不依賴前端狀態。數字只由出生年月日算出。
 * 方陣總和只是數學規律，不是吉凶分數，也不得加進數字論好壞的任何評分權重。
 *
 * 公式（業主規格，2026-12-12）：
 *   a = 日、b = 月、c = 年份前兩碼 - 1、d = 年份後兩碼
 *   第一列 a,   b,   c,   d
 *   第二列 d+1, c-1, b-3, a+3
 *   第三列 b-2, a+2, d+2, c-2
 *   第四列 c+1, d-1, a+1, b-1
 *   共同總和 a+b+c+d
 * generateBirthdayMagicSquare 依業主提供的核心程式原樣採用，邏輯不改。
 */

export type MagicSquareResult = {
  birthDate: string;
  matrix: number[][];
  magicSum: number;
  rowSums: number[];
  columnSums: number[];
  diagonalSums: number[];
  quadrantSums: number[];
  verified: boolean;
};

export function generateBirthdayMagicSquare(
  birthDate: string
): MagicSquareResult {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);

  if (!match) {
    throw new Error("INVALID_DATE_FORMAT");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(
    Date.UTC(year, month - 1, day)
  );

  if (
    year < 100 ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error("INVALID_BIRTH_DATE");
  }

  const a = day;
  const b = month;
  const c = Math.floor(year / 100) - 1;
  const d = year % 100;

  const matrix = [
    [a, b, c, d],
    [d + 1, c - 1, b - 3, a + 3],
    [b - 2, a + 2, d + 2, c - 2],
    [c + 1, d - 1, a + 1, b - 1]
  ];

  const sum = (values: number[]) =>
    values.reduce((total, n) => total + n, 0);

  const magicSum = a + b + c + d;

  const rowSums = matrix.map(sum);

  const columnSums = [0, 1, 2, 3].map(
    col => sum(matrix.map(row => row[col]))
  );

  const diagonalSums = [
    sum([0, 1, 2, 3].map(i => matrix[i][i])),
    sum([0, 1, 2, 3].map(i => matrix[i][3 - i]))
  ];

  const quadrantSums = [
    sum([matrix[0][0], matrix[0][1],
         matrix[1][0], matrix[1][1]]),
    sum([matrix[0][2], matrix[0][3],
         matrix[1][2], matrix[1][3]]),
    sum([matrix[2][0], matrix[2][1],
         matrix[3][0], matrix[3][1]]),
    sum([matrix[2][2], matrix[2][3],
         matrix[3][2], matrix[3][3]])
  ];

  const verified = [
    ...rowSums,
    ...columnSums,
    ...diagonalSums,
    ...quadrantSums
  ].every(value => value === magicSum);

  return {
    birthDate,
    matrix,
    magicSum,
    rowSums,
    columnSums,
    diagonalSums,
    quadrantSums,
    verified
  };
}

/**
 * 老師意境解析的驗證閘門（業主規格，2026-12-12）。
 * 只有 verified === true 才允許進入老師解讀數字意境。
 * 除了看結果上的 verified 旗標，也從 matrix 重新實算 4 橫列、4 直行、2 對角線、4 個 2×2 區塊，
 * 避免結果被竄改後旗標仍是 true；不改上方核心演算與既有輸出。
 */
export const BIRTHDAY_MAGIC_SQUARE_VERIFICATION_FAILED = 'BIRTHDAY_MAGIC_SQUARE_VERIFICATION_FAILED';

export function recomputeMagicSquareVerified(result: MagicSquareResult): boolean {
  const matrix = result && result.matrix;
  if (!Array.isArray(matrix) || matrix.length !== 4) return false;
  if (!matrix.every(row => Array.isArray(row) && row.length === 4 && row.every(v => typeof v === 'number' && Number.isFinite(v)))) return false;
  if (typeof result.magicSum !== 'number' || !Number.isFinite(result.magicSum)) return false;
  const sum = (values: number[]) => values.reduce((total, n) => total + n, 0);
  const sums = [
    ...matrix.map(sum),
    ...[0, 1, 2, 3].map(col => sum(matrix.map(row => row[col]))),
    sum([0, 1, 2, 3].map(i => matrix[i][i])),
    sum([0, 1, 2, 3].map(i => matrix[i][3 - i])),
    sum([matrix[0][0], matrix[0][1], matrix[1][0], matrix[1][1]]),
    sum([matrix[0][2], matrix[0][3], matrix[1][2], matrix[1][3]]),
    sum([matrix[2][0], matrix[2][1], matrix[3][0], matrix[3][1]]),
    sum([matrix[2][2], matrix[2][3], matrix[3][2], matrix[3][3]]),
  ];
  return sums.every(value => value === result.magicSum);
}

export function assertVerifiedMagicSquare(result: MagicSquareResult): void {
  if (!result || !result.verified) {
    throw new Error("BIRTHDAY_MAGIC_SQUARE_VERIFICATION_FAILED");
  }
  if (!recomputeMagicSquareVerified(result)) {
    throw new Error("BIRTHDAY_MAGIC_SQUARE_VERIFICATION_FAILED");
  }
}

/* ---------- 以下為畫面用的輔助資料（不改上方核心邏輯） ---------- */

/** 本版畫面支援的國曆日期範圍（核心函式本身可算 0100 年以後；畫面只開放這段，超出要明確提示）。 */
export const BIRTHDAY_MAGIC_SQUARE_RANGE = { min: '1900-01-01', max: '2100-12-31' } as const;

export type MagicSquareRangeStatus = 'OK' | 'BEFORE_MIN' | 'AFTER_MAX';

export function checkBirthdayMagicSquareRange(birthDate: string): MagicSquareRangeStatus {
  if (birthDate < BIRTHDAY_MAGIC_SQUARE_RANGE.min) return 'BEFORE_MIN';
  if (birthDate > BIRTHDAY_MAGIC_SQUARE_RANGE.max) return 'AFTER_MAX';
  return 'OK';
}

export type MagicSquareBase = 'a' | 'b' | 'c' | 'd';

/** 每一格由哪個基礎數加減多少而來，與上方公式逐格對應（測試會逐格比對）。 */
export const MAGIC_SQUARE_CELL_FORMULA: ReadonlyArray<ReadonlyArray<{ base: MagicSquareBase; offset: number }>> = [
  [{ base: 'a', offset: 0 }, { base: 'b', offset: 0 }, { base: 'c', offset: 0 }, { base: 'd', offset: 0 }],
  [{ base: 'd', offset: 1 }, { base: 'c', offset: -1 }, { base: 'b', offset: -3 }, { base: 'a', offset: 3 }],
  [{ base: 'b', offset: -2 }, { base: 'a', offset: 2 }, { base: 'd', offset: 2 }, { base: 'c', offset: -2 }],
  [{ base: 'c', offset: 1 }, { base: 'd', offset: -1 }, { base: 'a', offset: 1 }, { base: 'b', offset: -1 }],
];

export type MagicSquareLineKind = 'row' | 'column' | 'diagonal' | 'quadrant';

export type MagicSquareLine = {
  id: string;
  kind: MagicSquareLineKind;
  /** 固定中文標籤（顯示層字典以此為鍵） */
  label: string;
  /** 按鈕上的短標籤（群組標題已寫明橫列／直行／對角線／區塊） */
  shortLabel: string;
  cells: ReadonlyArray<readonly [number, number]>;
};

const ORDINAL = ['一', '二', '三', '四'];

export const MAGIC_SQUARE_LINES: ReadonlyArray<MagicSquareLine> = [
  ...[0, 1, 2, 3].map(r => ({ id: `row-${r + 1}`, kind: 'row' as const, label: `第${ORDINAL[r]}橫列`, shortLabel: `第${ORDINAL[r]}`, cells: [0, 1, 2, 3].map(c => [r, c] as const) })),
  ...[0, 1, 2, 3].map(c => ({ id: `column-${c + 1}`, kind: 'column' as const, label: `第${ORDINAL[c]}直行`, shortLabel: `第${ORDINAL[c]}`, cells: [0, 1, 2, 3].map(r => [r, c] as const) })),
  { id: 'diagonal-main', kind: 'diagonal', label: '主對角線', shortLabel: '主對角線', cells: [0, 1, 2, 3].map(i => [i, i] as const) },
  { id: 'diagonal-anti', kind: 'diagonal', label: '副對角線', shortLabel: '副對角線', cells: [0, 1, 2, 3].map(i => [i, 3 - i] as const) },
  { id: 'quadrant-top-left', kind: 'quadrant', label: '左上區塊', shortLabel: '左上', cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { id: 'quadrant-top-right', kind: 'quadrant', label: '右上區塊', shortLabel: '右上', cells: [[0, 2], [0, 3], [1, 2], [1, 3]] },
  { id: 'quadrant-bottom-left', kind: 'quadrant', label: '左下區塊', shortLabel: '左下', cells: [[2, 0], [2, 1], [3, 0], [3, 1]] },
  { id: 'quadrant-bottom-right', kind: 'quadrant', label: '右下區塊', shortLabel: '右下', cells: [[2, 2], [2, 3], [3, 2], [3, 3]] },
];

/** 取出某條線的實際數字與實際加總（畫面公式一律由這裡算，不寫死）。 */
export function readMagicSquareLine(matrix: number[][], line: MagicSquareLine) {
  const values = line.cells.map(([r, c]) => matrix[r][c]);
  const total = values.reduce((sum, n) => sum + n, 0);
  const offsets = line.cells.map(([r, c]) => MAGIC_SQUARE_CELL_FORMULA[r][c].offset);
  return { values, total, offsets };
}

/** 負數加括號，例如 1 + (-2) + 3 = 2；數字照實，不改正負。 */
export function formatMagicSquareFormula(values: number[], total: number) {
  return `${values.map(n => (n < 0 ? `(${n})` : String(n))).join(' + ')} = ${total}`;
}