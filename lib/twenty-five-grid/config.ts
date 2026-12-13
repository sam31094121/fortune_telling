/**
 * 二十五宮格命理判讀總開關（預設關閉）。
 * 4 條命理對應規則與 2 個來源都「待威諺核准」（清單：docs/技能戰鬥檔案/二十五宮格/待核准清單.md）。
 * 未核准前一律維持 false；開啟前必須先有核准紀錄與對應規則檔，不得由程式或 AI 自行開啟、不得先寫解讀文字。
 */
export const TWENTY_FIVE_GRID_INTERPRETATION_ENABLED = false as boolean;
export const APPROVAL_PENDING_LABEL = '待威諺核准';
