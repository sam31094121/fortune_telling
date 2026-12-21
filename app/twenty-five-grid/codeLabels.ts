/**
 * 八字延伸區的工程代碼 → 客戶看得懂的白話（純展示用對照表）。
 * 只翻譯畫面上的字，不改任何計算，也不改 lib 的輸出；原代碼一律保留在 title 屬性，驗收時滑過或長按就看得到。
 * 找不到對照的代碼一律顯示「其他狀態」，不猜意思。
 * 2026-12-17 建立（使用者親口要求：八字延伸區工程代碼改白話）。
 */
export const UNKNOWN_CODE_LABEL = '其他狀態';

export const BAZI_CODE_LABELS: Readonly<Record<string, string>> = {
  // 欄位標籤
  'core.daYun': '大運',
  flowYears: '流年',
  // 計算狀態
  NOT_CALCULATED: '這一項尚未計算',
  NOT_CALCULATED_FOR_HOUR_ITEMS: '和時柱有關的項目尚未計算',
  CALCULATED: '已算出',
  CALCULATION_ERROR: '計算沒有完成',
  INSUFFICIENT_DATA: '資料不足，暫不判斷',
  NOT_APPLICABLE: '不適用',
  PENDING_JUDGMENT: '待判斷',
  EXCLUDED_BY_EXPLICIT_CLAUSE: '依明文條件排除',
  // 判斷結果
  MATCHED: '符合條件',
  NOT_MATCHED: '未符合條件',
  NO_MATCH: '未符合條件',
  MISSING_DATA: '缺少資料',
  RULE_GAP: '規則尚未涵蓋',
  RULE_COVERAGE_INCOMPLETE: '規則尚未完整涵蓋',
  EVALUATION_FAILED: '判斷沒有完成',
  ERROR: '計算出錯',
  // 來源與成格
  PENDING_POOL: '待核',
  BLOCKED_SOURCE: '來源不足，暫不採用',
  UNRESOLVED: '尚未判定',
  CLASSIFIED_PENDING_FORMATION: '已分類，成格待判',
  BLOCKED_CORE: '核心資料未通過，暫停',
};

/** 把代碼轉成白話；找不到就回「其他狀態」，known=false。 */
export function baziCodeLabel(code: string | null | undefined): { text: string; code: string; known: boolean } {
  const c = String(code ?? '');
  const hit = Object.prototype.hasOwnProperty.call(BAZI_CODE_LABELS, c) ? BAZI_CODE_LABELS[c] : undefined;
  return hit ? { text: hit, code: c, known: true } : { text: UNKNOWN_CODE_LABEL, code: c, known: false };
}

/** 八字神煞證據裡的柱位英文代碼 → 白話。只改畫面字，不改後端 evidence。 */
export const PILLAR_CODE_LABELS: Readonly<Record<string, string>> = {
  YEAR: '年柱',
  MONTH: '月柱',
  DAY: '日柱',
  HOUR: '時柱',
};

export function plainPillarText(text: string | null | undefined): string {
  return String(text ?? '').replace(/\b(YEAR|MONTH|DAY|HOUR)\b/g, (code) => PILLAR_CODE_LABELS[code] ?? code);
}

/** 計算異常原因：查無對照時給自然白話，不把原始程式碼字樣露給客人。 */
export const UNKNOWN_REASON_LABEL = '驗證未通過，請重新輸入或稍後再試。';

const GRID_REASON_LABELS: Readonly<Record<string, string>> = {
  MATRIX_SHAPE_NOT_5X5: '宮格不是五乘五',
  DATE_FORMAT_INVALID: '日期格式不正確',
  DATE_NOT_REAL: '日期不存在',
  FIFTH_CELL_OVER_99: '第五格超過九十九',
  ROW1_NOT_REBUILT_FROM_DATE: '第一排無法由出生日期重建',
  COMMON_SUM_DIFFERS_FROM_ROW1: '共同總和與第一排加總不一致',
  LINE_COUNT_NOT_12: '線數不是十二條',
  ELEMENT_SHAPE_NOT_5X5: '五行宮位不是五乘五',
  ELEMENT_TABLE_MISMATCH: '五行宮位與固定表不一致',
  VERSION_NOT_V1: '公式版本不是第一版',
  FLAG_NOT_VERIFIED: '驗證尚未通過',
  UNKNOWN_ERROR: '計算沒有完成',
};

const ORD = ['一', '二', '三', '四', '五'] as const;

function linePlainName(id: string): string | null {
  const row = /^row-([1-5])$/.exec(id);
  if (row) return '第' + ORD[Number(row[1]) - 1] + '橫線';
  const col = /^column-([1-5])$/.exec(id);
  if (col) return '第' + ORD[Number(col[1]) - 1] + '直線';
  if (id === 'diagonal-main') return '主對角線';
  if (id === 'diagonal-anti') return '副對角線';
  return null;
}

export function gridReasonLabel(reason: string | null | undefined): { text: string; code: string; known: boolean } {
  const code = String(reason ?? '');
  const exact = Object.prototype.hasOwnProperty.call(GRID_REASON_LABELS, code) ? GRID_REASON_LABELS[code] : undefined;
  if (exact) return { text: exact, code, known: true };

  const cell = /^CELL_OUT_OF_RANGE:r([1-5])c([1-5])$/.exec(code);
  if (cell) return { text: '第' + ORD[Number(cell[1]) - 1] + '排第' + ORD[Number(cell[2]) - 1] + '格的數字超出範圍', code, known: true };

  const rot = /^ROTATION_MISMATCH:row-([2-5])$/.exec(code);
  if (rot) return { text: '第' + ORD[Number(rot[1]) - 1] + '排循環移位不符', code, known: true };

  const lineSum = /^LINE_SUM_MISMATCH:(.+)$/.exec(code);
  if (lineSum) {
    const name = linePlainName(lineSum[1]);
    if (name) return { text: name + '加總不符', code, known: true };
  }

  const five = /^ELEMENT_LINE_NOT_ALL_FIVE:(.+)$/.exec(code);
  if (five) {
    const name = linePlainName(five[1]);
    if (name) return { text: name + '未含齊五行', code, known: true };
  }

  if (code && !/[A-Za-z_]{3,}/.test(code)) return { text: code, code, known: true };
  return { text: UNKNOWN_REASON_LABEL, code, known: false };
}

export function plainGridReasons(reasons: readonly string[] | null | undefined): string {
  const list = Array.isArray(reasons) ? reasons : [];
  if (!list.length) return UNKNOWN_REASON_LABEL;
  const texts: string[] = [];
  for (const reason of list) {
    const text = gridReasonLabel(reason).text;
    if (!texts.includes(text)) texts.push(text);
  }
  return texts.join('、');
}
