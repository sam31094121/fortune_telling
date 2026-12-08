# 易經八卦經注解說本機驗收

## 已接入範圍

三錢六次 → 既有本卦／動爻／變卦 → 已選定《易學啟蒙》取辭 → 《周易正義》固定錄文經注 → API → 原卡片結果區。

以原文注疏提供解說，不新增白話話術或事件結論，不使用舊評分／吉凶等級，不向LLM請求內容。問事文字只原樣呈現，不能更改所取經注。

新增主要檔案：
- `scripts/iching-classical-corpus.cjs`：從技能檔保存庫直接分段、核對指紋，保留來源範圍。
- `lib/iching-classical-selection.ts`：0–6動爻取辭位置及主次。
- `lib/iching-classical-reading.ts`：原文查詢、版本與來源證據。
- `lib/iching-daishi.ts`、`components/iching/DaishiCard.tsx`：API共用運算及結果顯示接線。
- 技能檔、生成器和生成資料同步；其他卡片不改。

## 實際通過

- 64個固定版本來源頁全部可讀；450段逐段與來源正文完全相符。見`classical-fixed-source-verification.json`。
- 4096種卦變皆可取辭，450段皆可達，無空白或舊摘要補位。
- 乾、坤、夬與既濟原典算例；0–6動爻API與3項無效輸入。見`classical-api-verification.json`。
- 技能檔與生成檔同步、既有三錢回歸。
- 實際瀏覽器六次點選／確認 → 夬之姤 → 夬上六主要、初九並讀及固定來源；改問題清除舊結果、禁止未確認送出，再確認後重算一致。
- 本機右側獨立頁（tab14）與`classical-reading-local-review.jpg`留供審查；未更改其他使用者頁的輸入。無音效操作。

## 驗證修復及限制

首次新增讀取測試把來源字「於」誤寫為「于」，已按保存的固定版本改正測試，不修改原文或公式。

全庫型別檢查曾被已移除`iching-time`路由的ignored建置型別擋住。已用Next typegen重生`.next-e2e`與`.next-production`路由型別，並移除唯一路徑已確認且無原始路由的`.next-production/types/app/api/iching-time/route.ts`孤立產物；不改tsconfig或產品登入規則。修復後全庫型別檢查通過。

`git diff --check`指出古籍保存錄文本來帶有行尾空白；為保留已核對全文指紋，沒有擅自清洗古籍文字。這不是公式或來源核對通過的替代。

影印本已保存，部分規則及算例已目視核對；450段與固定網頁錄文的核對，不等於全書影印字形校勘。UI/API均保留此界線，不標VERIFIED，不宣稱完整個人事件預測。

本輪未提交、未推送、未部署；工作區包含本輪與此前未提交的易經改動，另有他人的八字健康報告，不能為清空git而移除。整站發布門檻尚未全部重跑，不把本卡驗收當全站通過。
