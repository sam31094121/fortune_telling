# 玄墨星光（首頁「數字好壞速測」卡與 /numerology）

範圍：只限首頁「數字好壞速測」卡（app/page.tsx 內該卡專屬 class）與 /numerology 外框、生日數字方陣頁。
不碰其他首頁卡、代筮卡、計算核心與測試。

## 文案原則（使用者追加）
- 新文案只用友善的短引導：一句話講清楚客戶要做什麼、會看到什麼。
- 不寫大段說明，也不堆禁止事項或免責聲明。
- 輸入生日處只用一句溫暖提示；結果頁用極短步驟「看數字 → 看顏色 → 看解讀」，每步最多一行。
- 計算結果與解讀內容不改；save key、變數名不動。
- 有對應翻譯 key 時，五語（zh-TW、zh-CN、en-US、ja-JP、ko-KR）一起補；zh-CN 走既有 OpenCC 轉換。

## 視覺規則
- 墨黑底（#0b0e1a → #101426 → #171b30）、香檳金階（#ece3cc → #e6dcc3 → #d9c9a0 → #c9a45c → #8f7340），任一通道不到 254。
- 全部以 CSS／SVG 程式繪製；GenerateImage 的概念圖只供審核，不放進 public 或任何元件。
- 太極光粒環慢轉（150 秒一圈）；prefers-reduced-motion 時全部靜態。
- 樣式集中在 components/numerology/xuanmo.module.css，小零件在 XuanmoParts.tsx。

## 太極過渡佔位（TaijiVeil）
- 只用在 /numerology 外框（進入頁面）與生日數字方陣頁切換；CSS／SVG 繪製，不用圖片、WebGL，不改路由。
- 250 ms 內已首繪就不顯示；顯示後至少 400 ms；只用 opacity 淡出約 350 ms；8 秒保底淡出；prefers-reduced-motion 時太極不轉。
- 限制：路由尚未載入、外框還沒 hydrate 時，這個元件無法出現。
