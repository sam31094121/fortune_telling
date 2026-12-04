# 神煞易經：功能凍結與最小穩定性修復

盤點日期：2026-10-08，Asia/Taipei。這是可追溯狀態快照，不是永久正確或全站穩定保證。

## 本輪授權與界線

- 業主先要求所有卡片功能固定，隨後明確補充：允许查核并修复不穩定，但不能改功能、算法、欄序、文案、互動、版型或其他卡片。
- 本輪只查神煞易經的資料鏈，修正五種已重現的請求／結果狀態問題；不動四柱、紫微、神煞規則、API 回傳、排版、列印引擎或來源政策。
- 永久維護界線寫入 `AGENTS.md`；需變更功能時由業主指名卡片與範圍解鎖，限定修改驗證後恢復凍結。凍結不阻止客戶正常排盤，不增加登入鎖、不停止服務。
- 已收到本輪修好後發布的指示，但沒有批准略過失敗檢查的明確例外；不將一般發布授權當成全綠或永久解除門檻。

## 版本基準（本輪只讀核對）

| 層次 | 實際證據與狀態 |
|---|---|
| 本輪起始本機 HEAD | `d438fa365f947587cef85bfc1136e7ef0be119a1`；本輪开始时工作树乾淨 |
| 遠端 main | `git ls-remote` 確認 `fabf679dbbe05e4892c04dd72e38518bd89abaab`；最初本機追蹤指標落後，不能依當時 ahead 2 就說遠端差兩筆 |
| 手機九行 CSS | 已包含於外部提交 `da277112f6953cf07e69a8aa516bb15a185a85f6`，是遠端 fabf679 的祖先，並非仍未推送。本輪沒重複改它，也沒有撤回 |
| 遠端部署訊號 | GitHub combined status 對 fabf679 回 Vercel success；[該次部署紀錄](https://vercel.com/sam31094121s-projects/heaven-earth-humanity-pair/BpWHViZSL7zXE3CgK52LwidbZCks)。這不等於本輪改動已發布；本輪未重新確認正式網址對應 SHA |
| 先前正式站畫面證據 | `shensha-card-placement-2026-10-08.md` 記錄 2a3bb59 的正式站平板／手機和 PDF；是先前證據，不冒充本輪新請求修復的部署驗收 |
| 本機未推提交（14:52後盤點快照） | d438fa3、fc2f5ba、04f5c98、c8bea2a，另有 dadf341（新列印與語音 API）及 590e9d4（開始指南）。main 領先當次遠端 fabf679 共6筆，皆非本輪提交；逐筆查核見本文末，不回退、不悄悄連帶推送 |

本輪尚未提交／推送：`DualChart.tsx` 最小狀態修復、兩份新增回歸測試、AGENTS、健康維護文件、既有神煞技能兩份同步文件、本報告。個人技能副本在專案 Git 外，已同步本機，不能宣稱隨 Git 自動發布到其他電腦。

### 同時進行的外部修改

工作期間新增的 `lib/export-stable-shensha-pdf.ts`、`scripts/migrate-shensha-to-stable.ts`、`scripts/backup-shensha-monthly.ts` 後來已由外部提交，另新增初始化工具及 `SHENSHA_PERMANENT_GUIDE.md`。皆不是本輪產物；保留原狀，未執行、未驗收、未加入本輪範圍。提交訊息聲稱永久穩定，不能當成實測證據。當次引用搜尋只在新版本模組、新 PDF 工具、遷移腳本與新測試間看到引用，未見既有 app 接入；這只是當下快照，不保證其他工作之後不再變動。發布 main 會包含外部已提交內容，不能聲稱只推本輪修復。

## 實際資料鏈與保障

1. `DualChart.tsx` 送出共用表單已轉為國曆的資料；`POST /api/dual-chart` 呼叫 `calculateDualChart`，`Cache-Control: no-store`。
2. `lib/dual-chart.ts` 沿用 `runBaziLayer`，該層调用 `lib/bazi/engine.ts:createBaziCore`，並將同一份 core 交給 professional 輸出及紫微四柱核對；不由前端再排四柱。
3. `buildDualChartShenSha` 在 `lib/dual-chart-iching-shensha.ts`，只在後端延伸既有四柱；`lib/dual-chart-iching-shensha-card.ts` 生成 `byPillar`／`card.columns`。舊檔名 `dual-chart-shensha-card.ts` 不存在，已在技能現行接點更正，沒有重建第二個引擎。
4. `PillarGrid` 依 `column.pillar === key` 放入時／日／月／年，不依後端陣列位置；四張原卡的內容及連結保留，頂端柱位標題保留，卡內重复標題不顯示。前端排序不是重新判定神煞。
5. 列印用同份 result 與既有 A4 DOM；八字完整神煞一頁，紫微可另頁，彩色／黑白、全大運不改。禁止將放棄的「移左側、只留六格、移合沖刑害破」當待實作需求。

## 五種重現與修復

測試 `tests/dual-chart-request-lifecycle.test.cjs` 執行實際元件處理函式，控制網路與 React hook 時序；不是假寫成功狀態，也不是完整真機測試。測試工具最初遞迴錯誤已修正，以下是修正測試工具後、修改產品前的真實結果：9 測試中 4 過、5 失敗。

| 缺陷 | 修改前 | 本轮最小修復 |
|---|---|---|
| 改表單／換人 | 已完成的舊結果仍掛在新表單下方，且 PDF 檔名會讀目前表單 | 清除舊結果及舊 PDF 連結，等既有送出重新產生 |
| 返回頁面 pageshow | 只清結果，未取消在途請求，舊請求完成會重新放回 | abort＋失效化 request identity＋清結果 |
| 會話到期 | 同一 recheck 缺口，舊回應可重新顯示 | 同上，不改會話期限或門禁政策 |
| unlocked 失效後再恢復 | 原請求仍可落入 state，解鎖後出現舊盤 | 失效化在途請求、清結果及列印狀態 |
| 不完整的快速重送 | 舊請求取消後，驗證提前返回，busy 留 true | 缺資料返回前解除忙碌狀態 |

修復只在 `app/dual-chart/DualChart.tsx`：新增 17 行、刪除 2 行。原有連續送出、JSON 解析後 request identity 核對、卸載 abort 與失敗錯誤提示均保留。修後 9/9 過；網路故意忽略 abort 時仍不能用舊回應覆蓋新盤。

## 本輪驗證

| 檢查 | 結果與界線 |
|---|---|
| request-lifecycle | 9/9；包含上述五種缺陷與四種既有保護 |
| recalculation-stability | 8 組各重算兩次，含 00:30／23:30；四柱、raw、byPillar、coverage、card 一致，無同柱重複 ID |
| 七組真實 API → 元件 | 全過；另四種未知／缺時辰回 400 且無結果，不以空神煞假成功 |
| column-order | keyed mapping、原內容、無重複及六種負例全過；來源待核仍阻斷來源認證 |
| 八字基本／契約／交叉 | 81／27／104 全過 |
| PDF／手機滑動回歸 | 既有兩份測試通過；未改 CSS、A4 排版與 PDF 引擎 |
| 正式建置 | 先前版本成功、exit 0；加入外部語音路由後本輪重跑失敗、exit 1，詳見本文末。使用 `.next-production` 隔離目錄，不替換本機服務產物；不得引用先前成功當成本次成功 |
| 全專案型別 | 未過：`tests/michelin-stability-comprehensive.test.ts:263-264`，舊語法錯誤未改 |
| 輸出可用性 | 前三項通過；神煞輸出舊 fixture 已由外部補欄位，但仍在第46行失敗（測試只改舊 gate，沒有更新新後端檢視），不可說已修好 |
| 表單 readiness | 既有第34行「也算得出來」文案斷言失敗；涉及共用表單，未擴修或刪測試 |
| 技能文件 | 原 quick_validate.py 因環境沒有 PyYAML 而未能啟動；改以既有 js-yaml 核對相同 frontmatter 限制、TODO、7個相對引用及19個現行程式／測試接點，全過。沒有安裝套件，也不聲稱原 Python 驗證器通過 |

技能維護版／安裝版兩份檔案逐位元 SHA256 相同：`SKILL.md` 為 `29e1ec1c67f2b1388a77e6be8b591ad9e29bcf36458c747ec0d841c9020b9e1f`；`references/project-map.md` 為 `e93af7a5a972df5bbfe349b74239ff30790111dbbacfd25a7137424253329a6a`。此驗證只證文件有效與副本一致，不證產品運算正確或已發布。

實際獨立瀏覽器：以合成 1995-02-23 女午時排盤，時13／日4／月2／年3，共22項；把日改為24，舊結果區立即變0，重新送出後四柱為乙亥／戊寅／丙戌／甲午，時6／日3／月4／年1，共14項，無舊命盤回填。畫面與功能未重設計。

![新輸入的實際四柱與神煞](../../.tmp/shensha-order-qa/stability-shensha-visible.png)

收尾重新用同組合成資料排盤，14項與四柱仍一致；上圖是本次重新保存、神煞四格確實在視窗內的截圖。較早的 `stability-new-result-details.png` 只拍到命盤上半部，不能單憑該圖證明神煞名稱可見。

測試只讀合成資料，沒更改使用者正在填寫的分頁。瀏覽器回頁後結果區為0，表單可用；30分鐘到期及慢網路競態由處理函式回歸覆蓋，未冒充真機慢網路／bfcache 自動化全驗。

本輪沒有重新輸出 PDF 或做實體送印；沿用本日已驗手機320／375／390／430、平板768、局部雙向平移／點卡、高密度22項彩色2页及黑白1页PDF證據，詳見 `shensha-card-placement-2026-10-08.md`。本次未改任何紙張幾何或輸出引擎；引用舊證據不代表它在新修復上重跑過。

## 保留失敗與尚未證實的風險

最近整站健康以 `node scripts/screen-health-monitor.mjs --mobile-first --no-repair` 重跑，原始檔 `reports/screen-health/latest.json` 完成於 2026-10-08T06:45:05.069Z（台北14:45），48/55、7失敗、exit 1。未復原或重啟服務。既有檢查同步更新 `reports/beast-production/release-summary.json`，該檔本次差異僅 `at` 時間戳；兩份產生紀錄皆保留，不手改為通過。

1. BAZI_OUTPUT_CONSISTENCY：舊 fixture 失敗；最新局部重跑改為上述46行失敗，並未變綠。
2. BAZI_SERVICE_AVAILABILITY：八字老師進階、喜用／配對補強、紅鸞未放行。
3. BAZI_SOURCE_REGISTRY_COMPLETE：來源待核與衝突。
4. BAZI_FEATURE_COMPLETE：上述進階功能未全可用。
5. NO_FABRICATED_COUNTERS：既有計數斷言未過，不屬本卡修復。
6. THREE_CORE_TRADITIONAL_DEFECTS：六項傳統缺陷仍列管。
7. DUAL_CHART_SHENSHA_DISPLAY：送達与現有範圍不等於來源認證，59項來源待核維持。

另外只讀發現，**沒有擴修或宣稱解決**：

- API 結果的 `shenShaVisibility.allowed` 是 Set，JSON 序列化為 `{}`；現行嵌入四卡走 `card.columns` 已通過真實 API 驗證，但其他摘要／來源提示支線不能因此被認證完全無缺。已有畫面來源提示与命中表矛盾，保留待處理。
- `app/api/dual-chart/route.ts` 匯入 `validSession`，本輪檢視未見實際呼叫；頁面 `page.tsx` 有驗會話，不代表 API 本身同樣受保護。本輪未做未登入 API 驗證，不改登入／門禁，需另明確確認安全修復範圍。
- 同命盤四柱與神煞判定穩定，不等於整份 JSON 固定：professional 計算／稽核 ID 每次不同，`lib/iching-shensha-asura.ts` 的結語有 Math.random。既有文案機制保持，不為凍結換算法。
- 沒有新增四個 runtime hash、正式規則庫唯讀、雙人簽核或 shadow migration；沒有這些證據就不能宣稱已建置。亦未全查其餘卡片、未驗所有裝置或所有未知異常。

## 不變的程式檔與交付判斷

本轮 `git diff` 未涉及 `lib/bazi/engine.ts`、`lib/dual-chart.ts`、`lib/dual-chart-iching-shensha.ts`、`app/api/dual-chart/route.ts`、`BaziChart.tsx`、CSS及 `export-pdf.ts`。以下是實體檔 SHA256 記錄，不是運算正確性證明：

| 檔案 | SHA256 |
|---|---|
| lib/bazi/engine.ts | C0B7B1E6B765FE4D49CD820B7226D5D64B4F8FAFDA93ABB4E4FF2002348145FF |
| lib/dual-chart.ts | 1823F8C29FB495AEB5DF18947365DBA0024CC4E8932AE637B87A94F30E5704E0 |
| lib/dual-chart-iching-shensha.ts | 24EAD72F3C3706369BBCCFCB304FC629668B190CA6009726DE1C47AE437B5C55 |
| app/dual-chart/BaziChart.tsx | 4149478DB78DC061A8084C8359EF194D619E03065E7DA01D594961B399100D59 |
| app/dual-chart/dual-chart.module.css | 7F7D9D5E4FFE65777A8AA52FF5BAD144A77A21D0F2DCD79A7BF0196813A5691D |
| app/dual-chart/export-pdf.ts | 2CBA31861C816C577E29440542C85EB1949990E5248C60B8C61A67C82D65C208 |

保留現有 main 與全部他人提交，不刪檔、不清快取、不改發布門檻。本輪未提交／推送，正式站沒有本輪請求狀態修復的部署證據。以下已完成同行提交的唯讀驗收，不再以籠統「尚未審查」作為卡點；實際阻礙是新語音接口建置失敗、工具缺陷與既有7项健康失敗。

## 發布同行提交查核（2026-10-08 台北14:45–14:56）

### 實際 Git／部署狀態

`git ls-remote origin refs/heads/main` 再次回 `fabf679dbbe05e4892c04dd72e38518bd89abaab`；GitHub combined status 為 Vercel success。當次本機 HEAD 為 `590e9d47f019b30b0cce0fd84d8074090eea12d0`，以下6筆未推提交都是其後代，普通推送 main 必然連帶包括它們。沒有執行任何推送、遷移、初始化、備份或還原，沒有改歷史、建立分支／worktree。

Vercel 部署管理頁要求登入，本輪未登入管理帳號，因此不能獨立證實正式 alias 對應的 commit SHA；不以 GitHub success 代替該證據。正式網址實際可排盤，見下節。

| 提交 | 檔案／行為 | 是否影響現行运行及本輪判斷 |
|---|---|---|
| d438fa3 | 輸出測試 fixture 增加2行 specialStars | 不改產品；測試第46行仍失敗，不代表完整修好 |
| fc2f5ba | JSON 名稱／排序資料、stable-version 模組、Jest 測試 | 未接現有運算；只是中繼資料與排序，不是完整規則引擎；型別測試與資料對照發現缺陷 |
| 04f5c98 | export-stable-shensha-pdf、migrate、backup、init | 現行網站未引用這些工具；package、建置、部署未掛啟用命令。腳本有入口副作用，未執行；不代表自動備份／遷移已生效 |
| c8bea2a | SHENSHA_PERMANENT_GUIDE.md | 文件，不是實作證據；永久保證／全部就緒不能採信 |
| dadf341 | shensha-printable-audio、app/api/audio/guide/[cardId]/route.ts | 新 HTML 輸出工具未接原卡／A4；但 app API 會被 Next 自動註冊，不需其他 import，屬新增對外接口；它使本次建置失敗 |
| 590e9d4 | START_HERE.md | 文件中的固定示例不是後端排盤；使用公曆數字當四柱並手寫命中，不能當神煞驗收資料；未執行示例或遷移指令 |

來源聊天的人類訊息可核實「現有功能凍結」「修好後發布」「沿用既有技能」；本輪查閱未找到對新增語音接口、另一套列印模板、遷移／備份啟用或跳過7項門檻的明確人類批准。提交作者／提交說明／其他代理的成功宣稱不是批准證據。

### 可重現的同行缺陷（只讀、純函式，未動客戶資料）

- TypeScript AST 讀現行 `DUAL_SHENSHA_RULES`：65項。新 JSON：66項，多 `taisui`，沒有少 ID，但排序不同、16處名稱不同。其中包含 `ride` 日德→日貴、`rigui` 日貴→日祿、`guoyin` 國印→過隱、`shieDabai` 十惡大敗→生旺納音。此 JSON 不能稱為原運算的原封不動凍結。現行網站未接它，沒有因此改掉當前結果。
- 只在記憶體載入兩份純函式模組：`isVersionValid('toString')` 返回 true；未知 rule ID 的排序驗證返回 valid；物件和 rules 都沒有 Object.freeze。這些不能當永久不可變技術保障。
- 同一命盘的 bazi 物件只改鍵順序，checksum 不同；`validatePublishedCard` 只比外部傳入的 checksum，改卡片內容仍傳原儲存 hash 會返回 valid。獨立 `verifyCardIntegrity` 有重算，但不是前者自動執行的保證。
- 新「PDF」模組實際回 JSON／頁腳字串，不生成 PDF。新列印模組回 HTML 字串和 URL，不生成 PDF檔或音訊；QR URL 仍是 `https://your-domain.com`，模板對傳入字串未做 HTML 跳脫。
- 語音 GET 缺 mp3 時回 `audioStatus: pending` 的 JSON，不是可聽的3分鐘音訊。POST 只 console.log 即回 success，未做持久儲存；未向此 POST 發測試。
- 遷移腳本針對本機 `data/user-cards` 重寫 JSON；不是正式資料庫遷移。備份腳本只查版本／hash欄位存在，未调用已匯入的完整性驗證，還包含清除12個月外目錄的遞迴刪除；本輪完全未執行。初始化只寫紀錄／印指令，未建立排程。文件不能證明定時備份、恢复或永久服務已完成。

### 本輪新測試結果

- `npm run build`：编譯完成6.4秒後，型別阶段 **exit 1**。`.next-production/types/app/api/audio/guide/[cardId]/route.ts:49`：新增 GET 第二參數 `params` 不是所需 Promise。源檔 GET／POST 都採同樣簽名。這是真正發布阻斷，不是單純 warning。
- 對新增模組、3工具及測試執行 `tsc --noEmit`：缺少 `qrcode`，migration 159–168／211 的 Promise 型別用法錯誤，缺 `@jest/globals`。未安裝依賴、未執行有副作用腳本。改好首個路由錯誤也不表示其他錯誤全消失。
- 既有神煞穩定性再跑：9/9 請求測試、8組真後端重算、按鍵對柱及6種負例、PDF回歸、手機觸控CSS回歸均過。它們沒有替新語音／新模板／新版本工具驗收。
- `git diff --check` 過，只有 Windows 行尾警告。健康7項未過維持本報告上方的明確原因，不刪除／弱化。

### 正式網站實際再驗

先前驗收 tab 發生瀏覽器控制逾時，依說明在同一瀏覽器另開獨立頁，不重啟網站、不動使用者表單。以既有密碼正常解鎖正式 `/dual-chart`，輸入合成 1995-02-24 女、午時；四格實際名稱可見：

| 時 | 日 | 月 | 年 |
|---|---|---|---|
| 龍德、六厄、將星、元辰、羊刃、空亡 | 月德、寡宿、病符 | 學堂、紅艷、孤辰、亡神 | 天乙貴人 |

共14項，与本機同測例一致。375×812 手機模式，頁面內容寬360；主表閱讀區寬302、內容680，局部 scrollLeft 可到377.43。主表與神煞連結 computed touch-action 均為 manipulation，手機橫滑修補已在正式頁面生效；本輪以定位觸發局部平移、不是實體手指拖曳測試。視窗已重設回預設。

![正式站四柱神煞可見（合成測例）](../../.tmp/shensha-order-qa/release-production-four-pillars-2026-10-08.png)

手機截圖：`.tmp/shensha-order-qa/release-production-mobile-2026-10-08.png`。這證明當前正式顯示，不證本輪尚未推送的請求修復已上線；來源提示仍有前述已知矛盾，沒有宣稱整站完成。

### 最小交付與下一個決策

本輪產品最小集仍只有 DualChart.tsx 狀態修復；附2份測試、AGENTS／健康維護／既有技能紀錄與本報告。健康重跑的2份產物另列，無神獸內容改動。首頁計數文件保存於專案外，不入本次神煞 commit，首頁程式、統計與資料庫未動。

現有阻礙已具體確定，不能再問籠統「要不要幫其他提交驗收」。安全選擇是先保留全部本機成果、暫不發布；若要修同行提交，需限定為其建置相容性修正，且不啟用新功能、不改神煞規則、不執行遷移。即使建置修好，既有7項健康失敗仍須處理或由業主另作明確、具體的發布例外，不能自行跳過。若要將新增功能移出 main 發布，亦需精確授權，不能擅自刪檔或改寫其他人的提交。


## 2026-11-26 血刃未提供披露與八字來源審查

- 本輪只改本卡後端 unavailableRules／card.unavailableNotice、共用四柱表 caption、既有欄序 fixture；不啟用血刃、不替換月空、不改任何四柱或神煞公式。來源研究記於八字/來源登記.json researchNotes.bloodbladeMoonVoidReview，未改來源核定狀態。
- 修前欄序測試因 fixture 缺 core.pillars.hour 中止；補齊真實欄位契約後，原欄序與缺項/重複/錯柱/折疊反例均通過。新增未提供非 NOT_MATCHED、無血刃命中、共用表只披露一次及紫微縮略表不變斷言。
- 通過：欄序、9項請求生命週期、來源閘門、輸出可用性、來源登記（11已核/8待核/0故障）、PDF出口守門、7組本機API到元件與4種缺時辰、tsc、git diff --check。另固定五鼠遁表24個時辰交界正反例通過；不是以同函式重算作獨立期望。立春精確秒、各時區/歷史夏令時間未全面獨立驗證，本站限台灣標準時間。
- 全站 health:check 本次68/68、warning0、flaky1；先前67/68屬舊紀錄，本輪未動太極，不歸因本輪。健康通過不代表所有來源已核。
- 隔離Edge合成表單：320/390手機模擬與列印預覽說明各一次；實際下載PDF為1頁A4，已轉圖目視，非真機/實體列印。PDF下載完成後瀏覽器關閉出現TargetClosedError，工具流程非全綠。既有底部來源文字在PDF靠近頁腳，移除新增caption的同頁幾何對照不變；不擴改版型。
- 外部產物：C:/Users/DRAGON/.codex/visualizations/2026/11/24/01a20b9e-8090-7a71-84de-4f8a3969aabf/bloodblade-disclosure-{320,390,print}.png、bloodblade-disclosure.pdf、bloodblade-pdf-page1.png。
- 本輪未發布；其他工程師並行修改與既有未推提交不混入本輪。


## 2026-11-26 特星顯示誠信審查（發布前）

65項判定與coverage各一筆；6項VERIFIED、59項PENDING_POOL參考取法。指定對照案例17筆命中（16規則）：4筆指定版本已核、13筆參考。血刃獨立BLOCKED_SOURCE，不混入命中／NOT_MATCHED。未見神煞判定使用random/hash/LLM或硬編照片生辰命中；此結論限該判定鏈，不替其他話術或文獻全面背書。

| ruleId | 名稱 | 來源狀態 | 採用條件 |
|---|---|---|---|
|tiandehe|天德合|PENDING_POOL|月支取天德之合，四柱天干地支皆查。|
|tiande|天德|PENDING_POOL|月支取天德，四柱天干地支皆查。|
|yuede|月德|PENDING_POOL|月支三合取月德，四柱天干皆查。|
|longde|龍德|PENDING_POOL|年支順數七位（歲神龍德），查月日時。|
|tiangou|天狗|PENDING_POOL|年支順數十位（歲神天狗），查月日時。|
|jinkui|金匱|PENDING_POOL|年支三合取中神（金匱），查月日時。|
|wugui|五鬼|PENDING_POOL|年支順數四位，查月日時。|
|zaisha|災煞|PENDING_POOL|年支三合取災煞（將星之沖），查月日時。|
|liue|六厄|PENDING_POOL|年支三合取六厄，查月日時。|
|muyu|沐浴|PENDING_POOL|日干十二運落在沐浴之柱，四柱皆查。|
|yuepo|月破|PENDING_POOL|與月支相沖者，查年日時。|
|ripo|日破|PENDING_POOL|與日支相沖者，查年月時。|
|jiangxing|將星|PENDING_POOL|日支三合取將星，四柱皆查（含日柱）。|
|yima|驛馬|VERIFIED|原頁兼載日主及年主法，兩種錨點分別查其他柱並記錄依據。|
|gejiao|隔角|PENDING_POOL|日支順數兩位，查年月時。|
|yuanchen|元辰|VERIFIED|出生年支起算；陽男或陰女取年支順移7位，陰男或陽女順移5位；只查時柱地支。|
|yangren|羊刃|VERIFIED|日干取羊刃表：甲卯、乙辰、丙戊午、丁己未、庚酉、辛戌、壬子、癸丑；查年、月、時，不查日柱自身。|
|taohua|桃花|PENDING_POOL|日支三合取咸池，查年月時；不加納音條件。|
|waiTaohua|外桃花|PENDING_POOL|桃花落在時柱，另稱外桃花（牆外桃花）。|
|tianyi|天乙|VERIFIED|日干查四柱支，依本書古歌固定表，不分晝夜。|
|wenchang|文昌|VERIFIED|日干查四柱支：甲巳乙午、丙戊申、丁己酉、庚亥辛子、壬寅癸卯。|
|huagai|華蓋|VERIFIED|日支取三合墓位，查年、月、時；不查日柱自身。|
|kuigang|魁罡|PENDING_POOL|日柱為庚辰、庚戌、壬辰、戊戌者；只看日柱（另有流派加壬戌，本派不採）。|
|kongwang|空亡|PENDING_POOL|依日柱所在旬取旬空兩支，查年月時。|
|jinyu|金輿|PENDING_POOL|日干取金輿（甲辰乙巳丙戊未丁己申庚戌辛亥壬丑癸寅），四柱皆查。|
|xuetang|學堂|PENDING_POOL|日干長生位為學堂，四柱皆查（另有以年納音長生取者，本派不採）。|
|hongyan|紅艷|PENDING_POOL|日干取紅艷（甲乙午、丙寅、丁未、戊己辰、庚戌、辛酉、壬子、癸申），四柱皆查。|
|lushen|祿神|PENDING_POOL|日干祿位（甲寅乙卯丙戊巳丁己午庚申辛酉壬亥癸子），四柱皆查。|
|tianyiDoctor|天醫|PENDING_POOL|月支前一位為天醫，查年日時。|
|jiesha|劫煞|PENDING_POOL|年支三合取劫煞（申子辰巳、寅午戌亥、巳酉丑寅、亥卯未申），查月日時。|
|guchen|孤辰|PENDING_POOL|年支所屬方局取孤辰（亥子丑寅、寅卯辰巳、巳午未申、申酉戌亥），查月日時；不分男女。|
|guasu|寡宿|PENDING_POOL|年支所屬方局取寡宿（亥子丑戌、寅卯辰丑、巳午未辰、申酉戌未），查月日時；不分男女。|
|guoyin|國印|PENDING_POOL|日干取國印（甲戌乙亥丙戊丑丁己寅庚辰辛巳壬未癸申），四柱皆查。|
|tianchu|天廚|PENDING_POOL|日干取天廚（甲丙巳乙丁午戊申己酉庚亥辛子壬寅癸卯），四柱皆查。|
|tianshe|天赦|PENDING_POOL|春戊寅、夏甲午、秋戊申、冬甲子日；季節依月支。只看日柱。|
|sanqi|三奇|PENDING_POOL|天上甲戊庚、地下乙丙丁、人中壬癸辛，於年月日或月日時三柱天干依序相連。|
|wangshen|亡神|PENDING_POOL|年支三合取亡神（申子辰亥、寅午戌巳、巳酉丑申、亥卯未寅），查月日時。|
|yinyangChacuo|陰陽差錯|PENDING_POOL|日柱為丙子、丁丑、戊寅、辛卯、壬辰、癸巳、丙午、丁未、戊申、辛酉、壬戌、癸亥者。只看日柱。|
|guluan|孤鸞|PENDING_POOL|日柱為乙巳、丁巳、辛亥、戊申、甲寅、壬子、丙午、戊午者。只看日柱；不分男女。|
|shieDabai|十惡大敗|PENDING_POOL|日柱為甲辰、乙巳、丙申、丁亥、戊戌、己丑、庚辰、辛巳、壬申、癸亥者。只看日柱。|
|liuxia|流霞|PENDING_POOL|日干取流霞（甲酉乙戌丙未丁申戊巳己午庚辰辛卯壬亥癸寅），四柱皆查。|
|sifei|四廢|PENDING_POOL|春庚申辛酉、夏壬子癸亥、秋甲寅乙卯、冬丙午丁巳日；季節依月支。只看日柱。|
|yuedehe|月德合|PENDING_POOL|月支三合取月德，再取其天干之合（寅午戌辛、申子辰丁、亥卯未己、巳酉丑乙），四柱天干皆查。|
|feiren|飛刃|PENDING_POOL|日干羊刃之沖位為飛刃，查年月時。|
|jinshen|金神|PENDING_POOL|日柱或時柱為乙丑、己巳、癸酉者。|
|bazhuan|八專|PENDING_POOL|日柱為甲寅、乙卯、丁未、戊戌、己未、庚申、辛酉、癸丑者。只看日柱。|
|jiuchou|九醜|PENDING_POOL|日柱為戊子、戊午、壬子、壬午、乙卯、乙酉、己卯、己酉、辛卯、辛酉者。只看日柱。|
|liuxiu|六秀|PENDING_POOL|日柱為丙午、丁未、戊子、戊午、己丑、己未者。只看日柱。|
|sangmen|喪門|PENDING_POOL|年支順數兩位（歲神喪門），查月日時；讀法採本派提醒與轉化。|
|baihu|白虎|PENDING_POOL|年支順數八位（歲神白虎），查月日時；讀法採本派提醒與轉化。|
|bingfu|病符|PENDING_POOL|年支順數十一位（歲神病符），查月日時；不作健康或醫療斷語。|
|pima|披麻|PENDING_POOL|年支順數九位（披麻），查月日時；讀法採本派提醒與轉化。|
|suipo|歲破|PENDING_POOL|與年支相沖者，查月日時。|
|yuekong|月空|PENDING_POOL|月支三合取月空（寅午戌壬、申子辰丙、亥卯未庚、巳酉丑甲），四柱天干皆查。|
|jielu|截路空亡|PENDING_POOL|日干取截路空亡（甲己申酉、乙庚午未、丙辛辰巳、丁壬寅卯、戊癸子丑），只查時柱。|
|tianzhuan|天轉|PENDING_POOL|春乙卯、夏丙午、秋辛酉、冬壬子日；季節依月支。只看日柱。|
|dizhuan|地轉|PENDING_POOL|春辛卯、夏戊午、秋癸酉、冬丙子日；季節依月支。只看日柱。|
|shiling|十靈|PENDING_POOL|日柱為甲辰、乙亥、丙辰、丁酉、戊午、庚戌、庚寅、辛亥、壬寅、癸未者。只看日柱。|
|ride|日德|PENDING_POOL|日柱為甲寅、丙辰、戊辰、庚辰、壬戌者。只看日柱。|
|rigui|日貴|PENDING_POOL|日柱為丁酉、丁亥、癸巳、癸卯者。只看日柱。|
|panan|攀鞍|PENDING_POOL|日支三合取攀鞍（申子辰丑、寅午戌未、巳酉丑戌、亥卯未辰），查年月時。|
|anlu|暗祿|PENDING_POOL|日干祿位之六合為暗祿（甲亥乙戌丙戊申丁己未庚巳辛辰壬寅癸丑），四柱皆查。|
|jinshenDay|進神|PENDING_POOL|日柱為甲子、甲午、己卯、己酉者。只看日柱（另有兼看時柱者，本派不採）。|
|tuishen|退神|PENDING_POOL|日柱為丁丑、丁未、壬辰、壬戌者。只看日柱（另有兼看時柱者，本派不採）；讀法採本派提醒與轉化。|
|gonglu|拱祿|PENDING_POOL|日時同干夾拱祿位：癸亥日癸丑時、癸丑日癸亥時拱子，丁巳日丁未時、己未日己巳時拱午，戊辰日戊午時拱巳；日柱與時柱同標（另有加「四柱不見所拱之祿」條件者，本派不採）。|

新增發布阻點：tests/dual-chart-iching-shensha-extension.test.ts:552 預期地澤臨，實際天火同人；以git show HEAD的兩個神煞後端檔在記憶體載入重跑，完全同樣失敗。未修改易經公式或測試期望；不提交推送。

本次另以指定案例實際本機API回應渲染PillarGrid，17筆名稱、柱位key、reference/source標記逐筆一致，血刃未提供說明保留。發布前E2E：真Edge點擊38檢查通過；asura-live 4支中1通過3失敗（禁詞、nature-api、nature-page頁面等待逾時），不屬本輪授權修復範圍，不歸因血刃修改。首次build與E2E並行遇.next-e2e型別產物缺失，另重驗編譯；不繞過門檻、不提交推送。
編譯重驗 npm run build 最終 exit 0（有既有警告）；先前 .next-e2e 產物缺失未再出現。神煞擴充回歸及 asura-live 失敗仍阻擋發布。
# 2026-12-03 血刃完整送達續查

## 本次限定發布例外（2026-12-03 業主明確批准）

業主在已知神獸敗北判定及補珠56／49格兩項既有失敗、並被問是否擴修後，明確回答「不用，現在直接上線，我們現在是在針對八字特星神煞這個問題。」本次僅允許八字特星神煞版本帶這兩項既有失敗發布；不修改永久AGENTS、不停用或改綠測試、不改神獸功能，其他新故障仍須處理。福德／伏吟維持參考與未完整獨立核定狀態，不把工程測試當學理核定。

即時Git核對：另一工程師已把上述12檔提交為34ec92e（1111111），含本輪技能／來源／三個後端檔／三支測試／驗收紀錄及兩健康產物；神獸release-summary僅健康掃描時間戳更新，無遊戲功能修改。核對時該提交領先origin/main一筆。此次只補本節記錄，不改或重寫他人提交。`npm run build`通過（保留既有神獸JSON具名匯入警告）；`npm run test:pre-push-e2e`通過：38項真Edge點擊及asura-live四支全部通過，沒有跳過失敗斷言。依此次兩項神獸限定例外準備推送；部署及正式資料驗證以實際後續結果為準。

## 16:55 續查結果：本命整組授權後（優先於下方早先阻點）

- 業主新增福德／伏吟本命範圍後，欄序測試改為兩案逐柱完整ruleId集合斷言，再保留18／20總數斷言。1965原14＋福德日＋伏吟時＋血刃年／時＝18；1987原19＋血刃日＝20。未削弱漏項、重複、錯柱、缺資料及來源標記負測。
- 福德／伏吟並未得到完整獨立來源核定：來源登記`AUDIT-NATAL-FUDE-FUYIN-20261203`及八字.json的natalReferenceAudit已記錄實際方法、適用缺口與可讀來源。吳鈞洋第180問支持干支皆同版本，不能背書現有僅支同；1965乙巳／丁巳在兩版本結論不同。進源書店目錄定位福德詞條323頁，但未取得正文；歲神順九位不能自動證明查本命三柱。保持原有PENDING，不換公式、不編教師解讀。這兩項仍是已有平台參考，不宣稱整套古法已核。
- 新增血刃第二法仍採Starcrawler官方完整表，問真表獨立保留；每套取主／目標／命中柱位可追溯。同柱只一筆、多柱完整保留，老師無條目不編造。
- `node tests/dual-chart-shensha-column-order.test.cjs`通過，含96查表／柱位組合；`npm run test:annual-shensha-paper`通過，含96多柱組合、24年／日查表及未知資料／重合來源測例；既有其他紙本測試不是學理認證。`npx tsc --noEmit`通過。
- 重送／舊回應生命週期9/9及8組實際後端重算通過。這些不是實體手機測試。
- 本機隔離Edge桌面1280及手機模擬390：1987女08:00日／時血刃，1965男10:00年／時血刃；API→card→DOM→列印逐筆一致。精確時間由隔離測試請求注入，未操作使用者右側或宣稱表單新增精確時間。未知時間API拒排。1987 PDF實際一頁A4，已渲染檢視無特星區裁切；真機與實體印表機未測。
- 專案外產物目錄：`C:/Users/DRAGON/.codex/visualizations/2026/11/24/01a20b9e-8090-7a71-84de-4f8a3969aabf/`；圖片`bloodblade-multi-1965-mobile-390.png`、`bloodblade-multi-local-mobile-390.png`，PDF及渲染`bloodblade-multi-local-mobile.pdf`、`bloodblade-multi-local-mobile-print-page1.png`。
- 本次全健康08:50:36Z–08:52:31Z為65/68、0警告、0不穩定。新增神煞API失敗為測試仍用舊血刃固定清單；已以獨立巳→巳、寅→申及子→午推導更新`tests/iching-shensha-live-api.test.mjs`，單獨重跑7案＋4未知輸入全通。沒有手改全健康報告成66/68。
- 其餘兩項發布阻擋仍存在且本輪未改：`BEAST_ORB_AUTHORITY`敵方反擊後team.every(hp===0)失敗／無終局回應，`BEAST_ORB_REPLAY`補珠320/390/820/1440尺寸49≠56（tests/beast-match3-refill.e2e.mjs:434）。與修改前同類失敗；未更改遊戲或刪除斷言。紫微真Chrome表單、神獸布局穩定及掉珠檢查本次通過；沒有因規則失敗重啟服務。
- 發布：因上述真實門檻失敗，未提交／推送本輪；不是仍卡18≠16，也不是將來源待核假標VERIFIED以發布。最新正式站之前確認41fcd19，不含本輪第二血刃法，未稱已更新。

## 最新：第二套完整現代參考已本機接入（取代下方「尚無第二法」現況）

### 固定筆數阻點精確拆解

已依法維護欄序測試的血刃預期：1965原14＋新年柱xueren＋新時柱xueren＝16；1987原19＋新日柱xueren＝20。新增柱位逐筆斷言版本，並要求同柱只能一筆。重新執行仍失敗18≠16，剩下兩筆不是血刃：day/fude（年支巳順數九位至寅，依紙本）、hour/fuyin（時巳與年巳相同，依紙本），來源是他人提交7c40b692eec218056a3708c5e4f8f2c104ae98fe。本輪沒有把這兩筆吸收成血刃或直接把總數改18；未刪原嚴格斷言。此為現存發布阻點，不能再稱僅血刃新增導致舊總數過期。

- 新取得Starcrawler供應者官方教材 https://suimei.starcrawler.net/word/ketsujin.php ，「血刃となる条件」完整列年支或日支各十二條，明載查各柱地支。採現代參考，不挪用下方尚未釐清的古籍候選。
- 八字.json新增bloodbladeYearDayReference唯一表；來源登記對應S-STARCRAWLER-XUEREN-PUBLIC。後端bloodbladeMethods分別保留問真月支、Starcrawler年支、日支的版本／來源／目標／命中及未知柱位。同柱名稱只出一次，rule保留全部成立來源；不增加年度血刃或老師斷語。
- 1965-07-23男10:00：原法未查酉無；新年支法巳查巳命中年、時，新日支寅查申無。1987-08-12女08:00：原法時柱，新日支巳查巳日柱。1991-02-15男08:00兩法皆未命中。這是新規則輸出變更，不說成舊版漏算。
- 型別檢查、年度測試（含96組多柱、24組新法取主表、核心不符、未知時柱、雙法重疊去重保留來源）、八字89項、三核心111項、輸出可用性回歸均通過。本機隔離Edge API→畫面→列印逐柱一致，產物專案外bloodblade-multi-local-desktop-390.png及bloodblade-multi-local-desktop.pdf；不是正式新版本，也沒覆蓋右側資料。
- 欄序既有固定計數仍失敗：原基準16對14；新增授權血刃兩柱後18對14。未直接改成18消除他人福德伏吟既有基準差異。未跑全站宣稱全綠，未提交推送。老師三層條目仍缺，沒有自行生成。

## 同日追加多取法授權後的第二法核查

業主已允許血刃多版本獨立判定及同柱保留全部來源；目前尚未新增第二法，並非因舊單一版本限制而拒絕。具體欠項如下：

- 《五行精紀》卷24海虞瞿氏藏本錄文：https://www.shidianguji.com/zh/book/NGJ892411999013122114408/chapter/1lmyjahe7uzw3 ，血刃段在「刃頭鬼」後、「羊刃相蝕」前。除祿前一辰外，例子另有丙午、丙戌、時帶己及「下作」條件；不能刪後半句，只用祿位順移當另一完整法。缺的是此例各干支的取主／落柱與「下作／不作」校勘後的成立、排除邏輯，不是十二支位移程式。前文羊刃段不能代替血刃專條。
- 《三命通會》卷3浮沉煞（血刃同）：https://zh.wikisource.org/zh-hant/三命通會_(四庫全書本)/卷03 。起戌逆數本生年可得落支，但後段要求從年宮數到宮位，區分財帛、田宅等；現有四柱神煞契約不是該十二宮契約。欠宮位起算及四柱落柱的明確橋接，不得只擷取第一步後把同支四柱一律判血刃，更不能借紫微十二宮填入。
- 以上兩法均未加入正式命中聯集；沒有把現代網頁摘錄或照片當成完整原典公式。可執行下一步是由上述版本的校注者／熟悉該祿命法的內容權責者提供血刃整條的取主、成立／排除及獨立算例；取得後才能寫第二個可驗證判定。既有問真法仍正常運算、逐柱全顯示。

- 本輪只新增 `tests/annual-shensha-paper.test.ts` 的血刃96組獨立查表測例（12月×年日時三柱8種命中組合，月柱依實際月支）；逐一比對coverage、byPillar、card.columns與同柱不重複。合成柱位不冒充真實出生盤，清除原樣例預算命中後才測延伸查表。全部通過，沒有改公式。
- `npm run test:annual-shensha-paper` 通過；同檔其他既有紙本測試通過不代表其來源已核定。`node --test tests/dual-chart-request-lifecycle.test.cjs` 9/9通過，涵蓋換人、改表單、晚回應及失敗隔離。
- 正式站獨立Edge瀏覽器桌面1280及手機模擬390驗證：1987-08-12女08:00血刃只在時柱；1965-07-23男10:00未命中；未知時間API拒排。1987案API byPillar與畫面、列印DOM逐柱完全一致；已生成實際PDF，未驗實體印表機。腳本以路由注入精確測試時間，並非使用者右側表單精確時間操作；未覆蓋右側既有1965巳時結果。
- 產物在專案外既有visualizations目錄：bloodblade-production-mobile-390.png、bloodblade-production-desktop.pdf；實看手機圖時柱有「血刃＊」，並保留現代參考標記。
- 老師接點：`lib/dual-chart.ts`的interpretationCard刻意排除xueren，原specialStars命中保留。`lib/iching-shensha-teacher-readings.ts`無xueren條目，阿修羅「血刃之鋒」屬羊刃，不能挪用。問真原頁 https://www.iwzbz.com/artical/h5book/v5/3_1_0_25.html 僅簡短健康／事故提醒與查表，未提供本專案本意／意境／行動三層老師內容；本輪未創作或啟用客戶斷語。要完成此部分需要內容權責者提供血刃專用三層文字及適用界線，不需要再修改查表提高命中。
- 發布門檻仍失敗：`node tests/dual-chart-shensha-column-order.test.cjs:68`期望1965案14筆，現為16筆（他人新增福德、伏吟）；本輪不修改這兩項來源或放寬斷言。未重新聲稱全站健康通過，不提交本輪測試／紀錄。

## 正式部署驗證與完整現有清單（2026-12-03）

f9e1e9b已推送，Vercel成功：https://vercel.com/sam31094121s-projects/heaven-earth-humanity-pair/C3SQShVrY54kdnnEkaSYb6KcQF72 。正式站兩案後端精確時間、390手機模擬／1965桌面1280、逐柱DOM及列印資料一致，1987實際PDF一頁A4；未知時間拒排。不冒稱實體手機或使用者右側已重填。正式站已取得新血刃來源與命中，不僅push成功。

追加授權紀錄：業主明確允許本命特星神煞補齊有完整來源的其他取法，無須逐項再問一般施工授權；血刃各法獨立運算後同柱去重並保留全部來源，多柱全顯示。不是無公式即啟用、不是宣稱已收全世界神煞、不是借陽刃話術。此次不再追加未驗規則，不延後已完成兩法上線。

下表為現行68個規則識別，不是68項全部古籍核定。6項VERIFIED、62項PENDING_POOL/reference；已啟用只表示條件完整時會算。公式／取主／落柱欄照正式後端指定方法列出；未有獨立來源者明示，不把名稱清單充作新增公式。別名僅列實際顯示名稱差異，其他未建立完整別名庫。未知時辰欄是1987合成資料去時柱並清除預算命中後的回傳狀態，只作狀態稽核，不能推論所有缺資料情境。福德／伏吟精確來源缺口見八字.json#natalReferenceAudit。

|ID／名稱（顯示別名）|來源狀態／啟用|指定版本與來源|公式、取主與落柱|本例未知時辰狀態|
|---|---|---|---|---|
|tiandehe／天德合|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|月支取天德之合，四柱天干地支皆查。|MATCHED|
|tiande／天德|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|月支取天德，四柱天干地支皆查。|MATCHED|
|yuede／月德|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|月支三合取月德，四柱天干皆查。|NOT_MATCHED|
|longde／龍德|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支順數七位（歲神龍德），查月日時。|NOT_MATCHED|
|tiangou／天狗|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支順數十位（歲神天狗），查月日時。|NOT_MATCHED|
|jinkui／金匱|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支三合取中神（金匱），查月日時。|NOT_MATCHED|
|wugui／五鬼|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支順數四位，查月日時。|NOT_MATCHED|
|zaisha／災煞|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支三合取災煞（將星之沖），查月日時。|NOT_MATCHED|
|liue／六厄|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支三合取六厄，查月日時。|NOT_MATCHED|
|muyu／沐浴|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日干十二運落在沐浴之柱，四柱皆查。|NOT_MATCHED|
|yuepo／月破|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|與月支相沖者，查年日時。|NOT_MATCHED|
|ripo／日破|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|與日支相沖者，查年月時。|NOT_MATCHED|
|jiangxing／將星|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日支三合取將星，四柱皆查（含日柱）。|NOT_MATCHED|
|yima／驛馬|VERIFIED／READY|MINGLI_TANYUAN_SHENSHA_V5；https://commons.wikimedia.org/wiki/File:NLC416-07jh011647-5318_命理探源.pdf?page=96#file|原頁兼載日主及年主法，兩種錨點分別查其他柱並記錄依據。|NOT_MATCHED|
|gejiao／隔角|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日支順數兩位，查年月時。|NOT_MATCHED|
|yuanchen／元辰|VERIFIED／READY|TAIJIN_V6_YUANCHEN_YEAR_HOUR_V1；https://commons.wikimedia.org/wiki/File:ZJLib-62836c27d8147868cc532705-4_太黅六卷_第4冊.pdf|出生年支起算；陽男或陰女取年支順移7位，陰男或陽女順移5位；只查時柱地支。|BLOCKED_DATA|
|yangren／羊刃|VERIFIED／READY|MINGLI_TANYUAN_YANGREN_V1；https://commons.wikimedia.org/wiki/File:NLC416-07jh011647-5318_命理探源.pdf?page=103#file|日干取羊刃表：甲卯、乙辰、丙戊午、丁己未、庚酉、辛戌、壬子、癸丑；查年、月、時，不查日柱自身。|NOT_MATCHED|
|taohua／桃花|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日支三合取咸池，查年月時；不加納音條件。|NOT_MATCHED|
|waiTaohua／外桃花|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|桃花落在時柱，另稱外桃花（牆外桃花）。|BLOCKED_DATA|
|tianyi／天乙／天乙貴人|VERIFIED／READY|MINGLI_TANYUAN_SHENSHA_V5；https://commons.wikimedia.org/wiki/File:NLC416-07jh011647-5318_命理探源.pdf?page=93#file|日干查四柱支，依本書古歌固定表，不分晝夜。|NOT_MATCHED|
|wenchang／文昌／文昌貴人|VERIFIED／READY|MINGLI_TANYUAN_SHENSHA_V5；https://commons.wikimedia.org/wiki/File:NLC416-07jh011647-5318_命理探源.pdf?page=94#file|日干查四柱支：甲巳乙午、丙戊申、丁己酉、庚亥辛子、壬寅癸卯。|NOT_MATCHED|
|huagai／華蓋|VERIFIED／READY|MINGLI_TANYUAN_SHENSHA_V5；https://commons.wikimedia.org/wiki/File:NLC416-07jh011647-5318_命理探源.pdf?page=95#file|日支取三合墓位，查年、月、時；不查日柱自身。|NOT_MATCHED|
|kuigang／魁罡|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日柱為庚辰、庚戌、壬辰、戊戌者；只看日柱（另有流派加壬戌，本派不採）。|NOT_MATCHED|
|kongwang／空亡|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|依日柱所在旬取旬空兩支，查年月時。|NOT_MATCHED|
|jinyu／金輿|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日干取金輿（甲辰乙巳丙戊未丁己申庚戌辛亥壬丑癸寅），四柱皆查。|NOT_MATCHED|
|xuetang／學堂|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日干長生位為學堂，四柱皆查（另有以年納音長生取者，本派不採）。|MATCHED|
|hongyan／紅艷|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日干取紅艷（甲乙午、丙寅、丁未、戊己辰、庚戌、辛酉、壬子、癸申），四柱皆查。|MATCHED|
|lushen／祿神|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日干祿位（甲寅乙卯丙戊巳丁己午庚申辛酉壬亥癸子），四柱皆查。|NOT_MATCHED|
|tianyiDoctor／天醫|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|月支前一位為天醫，查年日時。|NOT_MATCHED|
|jiesha／劫煞|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支三合取劫煞（申子辰巳、寅午戌亥、巳酉丑寅、亥卯未申），查月日時。|MATCHED|
|guchen／孤辰|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支所屬方局取孤辰（亥子丑寅、寅卯辰巳、巳午未申、申酉戌亥），查月日時；不分男女。|MATCHED|
|guasu／寡宿|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支所屬方局取寡宿（亥子丑戌、寅卯辰丑、巳午未辰、申酉戌未），查月日時；不分男女。|NOT_MATCHED|
|guoyin／國印|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日干取國印（甲戌乙亥丙戊丑丁己寅庚辰辛巳壬未癸申），四柱皆查。|MATCHED|
|tianchu／天廚|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日干取天廚（甲丙巳乙丁午戊申己酉庚亥辛子壬寅癸卯），四柱皆查。|MATCHED|
|tianshe／天赦|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|春戊寅、夏甲午、秋戊申、冬甲子日；季節依月支。只看日柱。|NOT_MATCHED|
|sanqi／三奇|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|天上甲戊庚、地下乙丙丁、人中壬癸辛，於年月日或月日時三柱天干依序相連。|NOT_MATCHED|
|wangshen／亡神|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支、日支三合取亡神（申子辰亥、寅午戌巳、巳酉丑申、亥卯未寅）；年支起查月日時，日支起查年月時。|MATCHED|
|yinyangChacuo／陰陽差錯|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日柱為丙子、丁丑、戊寅、辛卯、壬辰、癸巳、丙午、丁未、戊申、辛酉、壬戌、癸亥者。只看日柱。|MATCHED|
|guluan／孤鸞|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日柱為乙巳、丁巳、辛亥、戊申、甲寅、壬子、丙午、戊午者。只看日柱；不分男女。|NOT_MATCHED|
|shieDabai／十惡大敗|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日柱為甲辰、乙巳、丙申、丁亥、戊戌、己丑、庚辰、辛巳、壬申、癸亥者。只看日柱。|NOT_MATCHED|
|liuxia／流霞|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日干取流霞（甲酉乙戌丙未丁申戊巳己午庚辰辛卯壬亥癸寅），四柱皆查。|NOT_MATCHED|
|sifei／四廢|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|春庚申辛酉、夏壬子癸亥、秋甲寅乙卯、冬丙午丁巳日；季節依月支。只看日柱。|NOT_MATCHED|
|yuedehe／月德合|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|月支三合取月德，再取其天干之合（寅午戌辛、申子辰丁、亥卯未己、巳酉丑乙），四柱天干皆查。|MATCHED|
|feiren／飛刃|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日干羊刃之沖位為飛刃，查年月時。|NOT_MATCHED|
|jinshen／金神|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日柱或時柱為乙丑、己巳、癸酉者。|NOT_MATCHED|
|bazhuan／八專|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日柱為甲寅、乙卯、丁未、戊戌、己未、庚申、辛酉、癸丑者。只看日柱。|NOT_MATCHED|
|jiuchou／九醜|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日柱為戊子、戊午、壬子、壬午、乙卯、乙酉、己卯、己酉、辛卯、辛酉者。只看日柱。|NOT_MATCHED|
|liuxiu／六秀|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日柱為丙午、丁未、戊子、戊午、己丑、己未者。只看日柱。|NOT_MATCHED|
|sangmen／喪門|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支順數兩位（歲神喪門），查月日時；讀法採本派提醒與轉化。|MATCHED|
|baihu／白虎|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支順數八位（歲神白虎），查月日時；讀法採本派提醒與轉化。|NOT_MATCHED|
|bingfu／病符|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支順數十一位（歲神病符），查月日時；不作健康或醫療斷語。|NOT_MATCHED|
|pima／披麻|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支順數九位（披麻），查月日時；讀法採本派提醒與轉化。|NOT_MATCHED|
|suipo／歲破|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|與年支相沖者，查月日時。|NOT_MATCHED|
|yuekong／月空|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|月支三合取月空（寅午戌壬、申子辰丙、亥卯未庚、巳酉丑甲），四柱天干皆查。|NOT_MATCHED|
|jielu／截路空亡|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日干取截路空亡（甲己申酉、乙庚午未、丙辛辰巳、丁壬寅卯、戊癸子丑），只查時柱。|BLOCKED_DATA|
|tianzhuan／天轉|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|春乙卯、夏丙午、秋辛酉、冬壬子日；季節依月支。只看日柱。|NOT_MATCHED|
|dizhuan／地轉|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|春辛卯、夏戊午、秋癸酉、冬丙子日；季節依月支。只看日柱。|NOT_MATCHED|
|shiling／十靈|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日柱為甲辰、乙亥、丙辰、丁酉、戊午、庚戌、庚寅、辛亥、壬寅、癸未者。只看日柱。|NOT_MATCHED|
|ride／日德|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日柱為甲寅、丙辰、戊辰、庚辰、壬戌者。只看日柱。|NOT_MATCHED|
|rigui／日貴|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日柱為丁酉、丁亥、癸巳、癸卯者。只看日柱。|MATCHED|
|panan／攀鞍|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日支三合取攀鞍（申子辰丑、寅午戌未、巳酉丑戌、亥卯未辰），查年月時。|NOT_MATCHED|
|anlu／暗祿|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日干祿位之六合為暗祿（甲亥乙戌丙戊申丁己未庚巳辛辰壬寅癸丑），四柱皆查。|NOT_MATCHED|
|jinshenDay／進神|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日柱為甲子、甲午、己卯、己酉者。只看日柱（另有兼看時柱者，本派不採）。|NOT_MATCHED|
|tuishen／退神|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日柱為丁丑、丁未、壬辰、壬戌者。只看日柱（另有兼看時柱者，本派不採）；讀法採本派提醒與轉化。|NOT_MATCHED|
|gonglu／拱祿|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|日時同干夾拱祿位：癸亥日癸丑時、癸丑日癸亥時拱子，丁巳日丁未時、己未日己巳時拱午，戊辰日戊午時拱巳；日柱與時柱同標（另有加「四柱不見所拱之祿」條件者，本派不採）。|BLOCKED_DATA|
|xueren／血刃|PENDING_POOL／READY|XUEREN_MULTI_REFERENCE_20261203_V2；https://www.iwzbz.com/artical/h5book/v5/3_1_0_25.html|問真月支與Starcrawler年／日支各自查四柱；完整分法證據見bloodbladeMethods。|MATCHED|
|fude／福德|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|年支順數九位（歲神福德），查月日時；依 1965 男紙本（年支巳→日支寅），單一樣本；與披麻同位；只查表、不另寫解讀。|NOT_MATCHED|
|fuyin／伏吟|PENDING_POOL／READY|REFERENCE_CHART_1974_V1；太極紫微易經派取法|後面柱的地支與前面柱相同，標在後面那一柱（年→月→日→時）；依 1965 男紙本（時支巳同年支巳），單一樣本；只查表、不另寫解讀。|NOT_MATCHED|

## 2026-12-03 福德伏吟來源與血刃老師內容補核（未完成，不發布）

本輪只修改既有八字.json、來源登記.json的稽核段，以及本紀錄/health-check-standing；無程式、命盤公式、畫面或列印改動。正式版仍a06ee17。

- 新取得林國雄《八字精解》1996年11月第1版公開OCR（來源登記有連結），印176–177頁可定位甲午大運與甲午日柱；不是目前本命同支、只標後柱的依據。未核原頁影像，不提升狀態。
- 福德已補劉賁書目ISBN9789868887022及2023-10-20版本；書店公開目錄可定位323頁，未公開條目正文。缺出生年支取主、本命三柱適用與年柱排除條件。需要該頁合法可讀正文或原軟體完整規格，不能由兩個紙本推導。
- 血刃兩個原計算來源均有短提醒，原文、語言、位置與適用界線已入AUDIT-XUEREN-TEACHER-20261203；沒有本意/意境/落地三欄，現有老師庫沒有xueren，赤血刃印只有別名，血刃之鋒是羊刃。未生成或挪用內容，未改interpretationCard排除。
- 可執行後續：具名老師提供血刃三欄定稿及適用條件，或另明定只顯原文一層的產品契約；目前不能宣稱三層老師解讀已完成。
- 驗證：2份JSON解析；排除本輪稽核欄後與HEAD深比完全一致（含全部公式表/來源狀態/客戶文案）；git diff --check通過；node tests/dual-chart-shensha-column-order.test.cjs通過，包括96組血刃表/柱位、實際正反例、未知時間、screen/print參考標記與禁止捏造解讀。未另跑真機/瀏覽器/全站健康，無前端改動不重複既有驗證。
- 未提交推送：本輪實作內容尚未完整；上輪兩項神獸失敗單次例外未沿用，亦不宣稱本輪健康全部通過。

## 2026-12-03 八字紫微正式版本鎖定
業主明確鎖定24fa738正式整合版，決策入口AGENTS.md，詳細唯一範圍在易經/三核心融會貫通.md的同日版本鎖定節。只改這兩份規範與本紀錄；血刃兩法、來源待核、紫微年界、中氣命宮、既有運算/API/畫面/列印不變。git diff比較上述runtime/相依與八字紫微規則JSON對正式基準完全無差異；欄序回歸及96血刃測例通過；diff --check通過。未重新執行全站健康；此前神獸敗北/補珠失敗的單次發布例外不延用，故本輪未提交推送、不宣稱全站通過。無新增程式或專案檔案，正式仍24fa738。


## 2026-12-04 本命補充取法／1972個案三方核對（未發布）

- main/remote HEAD 3f00419；Vercel production dpl_EmtmDvsXXuJyvU8QTDo59Z9radpt Ready。本輪未commit/push。
- 同案1972-06-24女17:30，紙本18:00同酉時：正式API與本機四柱均壬子/丙午/丙戌/丁酉。正式18筆命中全部保留，本機24筆；新增年福星/囚獄、月囚獄、日華蓋/福星、時太極。逐柱無同ID重複。
- 第一分歧：原華蓋日支法查年月時，不查日柱；補充官方月午查各柱戌，因此日柱新增。福星原未收錄，補充日丙查子戌，年日均中。墓庫原未收錄，未取得支持此案丙戌的完整取法，未硬填。主格局仍劫財（午藏丁己、時丁透），補充陽刃僅丙日午月條件，不覆蓋主格或推算成敗。
- 現代官方來源完整表已接福星/太極/天官/節度/囚獄及華蓋補充；來源PENDING_POOL。古籍卷三目錄盤點寫來源登記boundedChapterInventory，未完成全卷原頁與子條目接入，不稱全收錄。
- PASS: annual-shensha-paper 1056+2016補充表組合、血刃96、年度144位置及現有案例；65原阿修羅規則6154檢查；欄序22/25筆嚴格預期；真API7案及4缺資料測例。
- 真UI隔離測試1972案：390x844、768x1024、1024x768、1440x1000逐柱API/DOM一致；A4 PDF一頁與命中一致。非實機；內建右側瀏覽器不可連線，未改用戶表單。產物在專案外visualizations/2026/11/24/01a20b9e-8090-7a71-84de-4f8a3969aabf/supplementary-1972-*。
- 全健康原次65/68、0警告1不穩定；神煞舊fixture漏新增福星已依法補獨立預期並單項重跑PASS，沒有把全健康報告改綠。餘神獸敗北、49/56補珠失敗未動。
- 最新npm run build：編譯成功，型別階段卡既有tmp/yijing-rewire-backup-20261204/lib/beast-game/iching-skill-archive.ts:9找不到./fusion；沒有刪除他人備份或略過檢查。發布阻擋。
- 既有他人神獸測試、健康產物、backup-old-shensha-table、tests/browser-runtime.cjs保留。本輪僅本命補充、來源、顯示及必要隔離/回歸，未改四柱、旺衰、主格、年度算法。


### 2026-12-04 本輪發布前收尾
- 有界古籍盤點完成：三命通會卷三23節及總論子條逐項映射，原掃描局部核對。新增天屠（印44/PDF186）日支查時支144組及未知時辰PASS；共74項，非全卷全部算法完成。
- 最新全健康66/68、0警告0不穩定；僅神獸敗北與補珠49/56失敗。業主知悉兩項後明確說「神獸沒關係…現在針對八字命盤」，本輪單次接受兩失敗，不改永久門檻、不修神獸。
- 建置失敗根因為未追蹤且被.gitignore排除的tmp/yijing-rewire-backup-20261204（建立12:00:31、修改12:19:47）；tsconfig **/*.ts仍納入。乾淨Git checkout不含此備份。未刪改備份及共用配置；專案外以tracked檔案及本輪變更產生無.git正式快照、其他髒檔回HEAD，npm run build PASS。非分支/工作樹，不改主工作區。
- 本輪新增客戶來源章節已撤回；舊來源小卡與既有標記保留。新增命中只顯名稱、補充判格簡標；完整source/version/推導及參考狀態仍在後端和技能。
- 1972案手機390、平板768/1024、桌面1440、A4一頁與API一致；18舊命中保留，24本機命中。墓庫未足仍不硬填；陽刃只月令條件、不替主劫財格。


### 2026-12-04 第二批本命原頁補充（c38abe9之後，未發布）
- 只新增陰陽煞日柱丙子/戊午（第75項）與八專時柱八組補法；三命通會卷三印46–47/PDF188–189已視讀對錄文。男女前後文連讀，不截半段造性別排除；只客觀匹配，不採婚姻/健康/事件斷語。狀態PENDING_POOL保留。
- 八字.json固定取法→dual-chart-iching-shensha唯一後端→原柱位畫面/列印；同ID同柱合併保留版本。原八專日法、74名稱、1972案24命中保留。新時柱八專不冒用日柱老師話術；新陰陽煞不混陰陽差錯。年度/四柱/格局/旺衰/紫微不改。
- PASS: 新120組60干支×男女正反/舊結果聯集/未知時辰；既有補充表3216、血刃96、年度144及全神煞表測試；基本89、契約56、三核心111；老師6154（65舊條目不新增斷語）；換人8例、請求生命週期9例；欄序與7真API/4缺時辰。
- 真瀏覽器隔離測試1990-01-11女酉時17:30（日丙子→陰陽煞）及1990-01-01女戌時19:30（時戊戌→八專）；390x844、768x1024、1024x768、1440x1000 API=畫面=列印；1972女酉時同樣四尺寸24筆不變。A4一頁；非實機/實體印表機。外部產物pillar-supplement-1990-*與pillar-supplement-bazhuan-*，未動使用者表單。
- tracked檔案專案外普通快照npm run build PASS（非worktree）；既有ignored tmp備份仍保留，不改tsconfig。公式表75項與後端一致。技能安裝副本同步雜湊一致。
- 本次health:check 65/68、0warning/0flaky。BAZI_SHENSHA_LIVE_FLOW失敗為舊測例少列戊戌時八專，按獨立八組表修預期後7案+4缺時辰全部PASS；沒有手改健康JSON或冒稱全綠。
- 仍有BEAST_ORB_AUTHORITY（反擊未全滅、缺正式敗北）與BEAST_ORB_REPLAY（320/390等待掉珠逾時，820/1440為49≠56）失敗，與上輪同類，未動神獸。上輪例外不延用；本輪不提交/推送，正式仍c38abe9。
- 全卷/全流派未宣稱完成：墓庫等仍缺完整可採取主/落柱，不憑照片推表。其他工程師髒檔及backup-old-shensha-table/tests/browser-runtime.cjs保留。

### 2026-12-04 墓庫單項完成本機驗證（未發布）
- 最新授權只墓庫；陰陽煞與時柱八專未發布變更保留，不納入墓庫單項快照。正式基準仍 c38abe9。
- 子平真詮國圖識別 NLC416-11jh010455-35296 印13–14/PDF22–23原頁已視讀：採明文甲未、丙戌、壬辰日主墓庫通根三組，日干查四柱支。乙戌、丁丑不作此論；不外推其餘干，不冒稱原書另立星曜或已涵蓋所有墓庫派法。來源保持PENDING_POOL，無新增老師斷語。
- 技能 supplementaryNatalReferences20261204.muku 與來源 mukuExplicitReference20261204 對應 ZIPING_NLC_P13_14_EXPLICIT_ROOT_PAIRS_V1。後端獨立匹配、逐柱送達，原十二運墓、旺衰、格局與其他命中不改；範圍外干NOT_APPLICABLE，未知時辰不填。
- 墓庫480組十干×十二支×四柱正反例、多柱與缺時辰通過。1972-06-24女酉時17:30原24筆全保留，新增日柱墓庫成25筆。既有全表、老師6154、欄序、7真API及4缺時辰回歸通過。
- 專案外普通快照 c38abe9+墓庫單項75名稱（未帶陰陽煞/時柱八專）npm run build及回歸通過；非worktree。工作區合併待提交版本76名稱。既有ignored備份型別錯誤未刪改，不改共用tsconfig。
- 單項快照真瀏覽器390×844、768×1024、1024×768、1440×1000逐柱API/DOM一致；A4 PDF一頁內容一致。模擬視窗非實機/實體印表機；未操作使用者右側表單。外部證據muku-only-1972-audit.json、muku-only-1972-print.png及PDF，預覽服務localhost:8890。
- 最新health:check 2026-12-04T06:38:10Z結束66/68、0warning、0flaky；神煞真API/UI通過。僅BEAST_ORB_AUTHORITY與BEAST_ORB_REPLAY失敗，未修改神獸；沒有本輪例外，故未提交推送。前次例外不延用。
- Git main與origin/main同步但有未提交本輪及他人變更；未新增專案檔、未刪其他工程師檔。墓庫與早先補充共享檔，已用外部單項快照證明可分離，尚未stage或提交。

最新業主追加：墓庫、陰陽煞、八專時柱三項一起發布，不再要求拆分；其他工程師變更仍排除。此指令未明確豁免本輪兩項神獸失敗，66/68發布門檻仍未通過。
