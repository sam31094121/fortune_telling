/**
 * 「紫微八字神煞」（原「易經神煞」，/dual-chart）密碼暫時開關（2026-12-22 業主要求暫時拿掉下面的密碼）。
 *
 * false＝暫時不顯示、也不要求密碼：首頁卡片不顯示密碼提示、按鈕不再寫「輸入密碼」，
 *        /dual-chart 直接顯示出生資料表單，/api/dual-chart 也不再檢查密碼 session。
 * true ＝恢復原本的密碼畫面與 API 守門（密碼邏輯全部保留，沒有刪除）。
 *
 * 只影響 /dual-chart 與 /api/dual-chart；/music 等其他上鎖卡片仍照原本的密碼守門。
 */
export const DUAL_CHART_PASSWORD_REQUIRED = false;
