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
