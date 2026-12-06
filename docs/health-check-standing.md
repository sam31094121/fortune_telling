# 健康檢查・常駐素材（手機優先）

更新日期：2026-09-15

## 2026-10-08 神煞易經穩定性與功能凍結（本卡現行維護入口）

- 全卡片功能凍結及不改功能的修錯界線以 `AGENTS.md` 為準；不增設執行鎖、不停服務、不保證永久零故障。維護現行神煞卡前先讀 `docs/技能戰鬥檔案/八字/shensha-rule-integrity/references/project-map.md`，它是本卡接點、欄序與固定驗收案例的唯一維護入口；下方日期化位置與數量描述保留作歷史，不得拿來復原舊布局。
- 本卡變更後必測請求生命週期、同输入重算、按柱位送達與反例、七組真實 API、八字基本／契約／交叉與輸出可用性。UI／列印變更另驗原九行手機滑動修復、四種手機寬度、點卡、彩色黑白 PDF，以及 13 項單柱／22 項整盤的高密度一頁 A4。命令、範圍與未測項詳見上述 project-map；不複製另一套引擎或測試判定。
- 本輪前後差異及證據：`reports/dual-chart/card-function-freeze-2026-10-08.md`。既有健康報告 48/55、7 項失敗保留，來源待核不能冒充驗證；局部修復、建置成功和授權發布都不能改寫永久門檻。

## 2026-10-04 阿修羅顯示查核（非取法認證）

- `node tests/ghost-asura-layout.test.cjs` 核對17項命例的後端ID→轉譯→元件：年3／月4／日4／時6，另測多柱、空柱、漏顯及收合。通過只證資料傳遞。
- `node tests/ghost-asura-home-entry.test.cjs`、`node tests/ghost-asura-customer-copy.test.cjs`、`node tests/ghost-asura-page-flow.test.cjs` 分別核對入口、顯示轉譯、輸入與結果同步。
- 本次17項有3項來源登記 VERIFIED、14項參考取法 PENDING_POOL。畫面「待校核0」及顯示守門 PASSED 不等於原典全數核定。
- 實景、範圍、整站型別／建置失敗及未測項見 `reports/ghost-asura-layout-2026-10-04.md`。不得宣稱全套正統準確，本輪依使用者要求不提交。

## 定位
健康檢查是站內**隨時可用**的常駐能力，與功能檔、技能檔、戰鬥素材同級，不是只有例行排程才跑。

## 觸發詞
- 開啟
- 健康檢查
- 任何太極／命理任務開始時

## 必做（手機優先）
1. 開 Grok **右側螢幕**（1:1 看板），不要用客戶電腦另開瀏覽器當證據
2. 真實連線檢查（本機 `http://localhost:8888/` 與線上分開標示，禁止混版）
3. 畫面上顯示流程箭頭
4. 截圖回報；禁止只回文字
5. 神獸卡任務另加米其林三軸（品質／穩定／服務）誠實評分

## 手機優先鐵律
客戶幾乎全來自手機：驗收寬度以 **≤430px** 為準。老師解盤、鬼魅、調試、戰鬥 HUD 皆以單欄、大觸控、不橫向溢出為合格。

## 老師／調試健康點
| 項目 | 路徑／端點 | 合格標準 |
| --- | --- | --- |
| 八字易經老師 | `/api/bazi/google-reading` | `ok:true`；AI 額度不足時 `source:local-fallback` 仍可讀 |
| 八字鬼魅老師 | `/api/bazi/horror-reading` | 同上 |
| 紫微調試 | `/api/ziwei-debug?debugZiwei=1&…` | `ZIWEI_CHART_CERTIFIED=true` |
| 八字調試 | `/api/bazi-debug?debugBazi=1&…` | `BAZI_CHART_CERTIFIED` 通過 |
| AI 額度探測 | `npm run`／`node tests/ai-teacher-availability.mjs` | 僅狀態探測；失敗不應讓客戶看到英文 429 |

## 特星神煞健康检查与审查（常驻）

每次修改特星神煞或四柱输出后，最终健康检查必须同时核对：

1. 来源登记 gate 与指定版本、页码、取主、查柱范围一致。
2. 八字基本测试、八字与紫微交叉测试通过，确认没有重排四柱。
3. 每项新规则具备独立 HIT、MISS、缺资料与错柱案例；测试总数及结果写入验收报告。
4. 后端 API 的 `byPillar`、`coverage` 与前端时／日／月／年四栏一致。
5. `BLOCKED_SOURCE`、`BLOCKED_VARIANT`、`BLOCKED_CORE`、资料不足与真正未命中必须分开，不得互相冒充。
6. 实际客户流程从填写资料到结果显示可用；手机宽度 ≤430px 不溢出，PDF／列印在整卡完成后验收。
7. 通过记录写入 `reports/dual-chart/shensha-source-ui-2026-09-26.md`；失败必须保留并阻止提交推送。
8. `DUAL_CHART_SHENSHA_DISPLAY` 是阻断式检查：必须使用真实后端命盘与规则闸门完成运算，经 API 回传 `byPillar`／`coverage`，前端只负责显示；本站既定规则集只要仍有 `BLOCKED_SOURCE`、`BLOCKED_VARIANT`、`BLOCKED_CORE`、`BLOCKED_DATA`，或后端命中没有完整显示到对应柱位，就连后端健康状态也不得通过，不能以警告放行。照片或其他体系中未纳入本站规则集的名称只作参考，不列入运行时 coverage，也不为了凑数另造算法。

9. 既定支援範圍須有獨立固定清單；即使後端與前端一起漏掉同一項，健康檢查也必須失敗，不能藉縮小 coverage 通過。缺少算法不等於未命中；「既有結果完整送達」與「全部需求實作完成」分別回報，前者不能替後者背書。

10. 2026-09-27 使用者再次明確範圍：照片只作參考，本次僅將現有八字系統的神煞結果延伸至這張卡，不增補照片項目、不變更四柱／其他卡片／既有取法。當前獨立基準為八項；不可把此範圍驗收宣稱成所有傳統神煞皆已實作。逐柱檢查須從 `specialStars.raw` 對上同源 core／professionalChart，再對 `byPillar`、coverage 命中柱位及前端可見名稱做精確核對；只有字串包含不算通過，漏項、額外項、重複、錯柱、資料副本不一致及截斷欄位都必須失敗。

## 技能
見 Grok Bot 技能「右側螢幕連結健康檢查」。

### 新版阿修羅依賴分離檢查（2026-10-04）

- `npm run check:ghost-asura` 為新版阿修羅專項：涵蓋頁面、首頁入口、共用 API／session、全域 layout 的實際傳遞型別依賴，以及接線、稳定性、文案、呈現與請求生命週期。不是整站建置或發布許可。
- `test:ghost-asura-boundary` 檢查神獸功能模組不進阿修羅資料链；共用語言層僅容許兩份純字串字典，禁止夾帶邏輯。共用四柱比較工具只有一份，三合一舊匯出保留，不複製算法。
- 改共用核對接線時，同步跑八字、交叉核對、三合一、輸出可用性及真實 API；各自列通過／失敗，不因阿修羅單項通過而遮蓋整站失敗。
- 本輪專項與基礎／交叉／整合檢查通過，但全站 build 仍停在神獸首頁字典，舊鬼魅顯示斷言仍失敗；未改發布閘、未推送。範圍、實際畫面及下一步選項見 `reports/ghost-asura-isolation-2026-10-04.md`。

### 2026-10-04 神煞顯示健康補充（取代舊數量快照）

- 當前正式檔名為 `scripts/dual-chart-iching-shensha-display-check.cjs`、`tests/iching-shensha-live-api.test.mjs`、`tests/dual-chart-iching-shensha-output.test.cjs`；DOM契約仍為 `data-shensha-*`，不可把檔名更名推論成DOM屬性也更名。
- 既有後端目前65個規則，6項來源 `VERIFIED`、59項 `PENDING_POOL` 依參考取法運算；前述八／九項與11項缺項為歷史快照，不能作為目前完成數量。規則數增加不等於來源全部通過。
- 顯示健康分開回報 `deliveryOk`（結果完整送達）、`requestedScopeComplete`（現有規則有實作並完成判定）、`sourceVerified`（來源核定），不得用前兩者替第三者背書；總體未通過不應阻止使用者查看帶有既有來源標記的本機結果。
- 檢查須攔截整列被 `display:none`／`visibility:hidden`／`opacity:0` 隱藏的回歸；只有HTML含名字不算可見。仍須實際瀏覽器填表到顯示、不同輸入結果變化、未知時辰不假算，以及手機四寬可見性。
- 2026-10-04本輪：局部顯示與API實測通過；59項來源待核、其他模組型別及老師頁籤舊測例未過，因此未提交推送。完整證據及未測項見既有神煞驗收報告最新節，不沿用過去的全通過結論。

### 特星神煞客戶結果卡（2026-09-27）

後續更新：使用者再授權補充缺項，並要求優先提供獨立可調整卡片。隔角已採《神峰通考》1929本新增，既有公式不變；傳遞基準由八項擴至九項。新增需求仍有11項未完成，`check:dual-chart-shensha-display` 分別回報 `deliveryOk` 與 `requestedScopeComplete`，後者為false時整卡健康不得通過。使用者可以先在本機查看已算結果，不以整批缺項阻止卡片顯示；不完整狀態仍禁止自動發布。

獨立卡已移出橫向紙本容器、放在八字報表下方，年／月／日／時全展開。以下較早「隔角未實作」及手機位置問題以最新報告為準，不能當成永久現況。

- 只填一份共用出生資料、送出一次，即須自動顯示四柱結果；不可要求額外展開、再次填寫或另按神煞計算。
- 螢幕卡依年／月／日／時逐柱與後端精確一致，不折疊、不在卡下重複列判定名單；後端固定 coverage、來源與命中狀態健康檢查仍保留。原紙本表格維持時／日／月／年。
- 傳遞通過不能代表客戶指出的缺項已完成：外桃花、天德合、隔角尚未實作，桃花與照片結果另有取法差異；這些未釐清前，不得將本卡宣稱完整通過或自動發布。
- 缺資料／受限不能顯示成無命中；不得為去重移除不同柱各自真實命中的同名神煞。
- 原表格與新增卡的SSR驗證通過，只算傳遞通過；仍須獨立合成資料實測填表到結果、320／375／390／430px可見性，以及列印預覽返回。實際PDF與實體列印未測則明列未測，不藉HTTP或單元測試通過背書。


## 2026-11-24 神煞易經逐流年顯示

- 最新業主澄清：每年只要一個年度神煞，已否決本輪多項特星清單；以下工程通過紀錄不代表需求通過。等待照片核對，停止實作與發布，詳見驗收報告首段更正。
- 照片已核對欄位（僅作版面參考）；多項流年清單與其專用後端／測試／排版已撤回，原兩年分析保留。單值年度取法尚無確認的既有契約，先不實作。下列逐年測試紀錄為撤回前歷史狀態。

- 依本輪授權只移除五行圓圖，比例／摘要保留；15 年各顯示後端既有取法的該年神煞。流年不新增五行標籤、不新增本命神煞區塊；螢幕與列印一致。
- 固定回歸：`tests/dual-chart-recalculation-stability.test.cjs` 的逐年綁定與原兩年分析一致、`tests/dual-chart-single-print.e2e.cjs` 的 6 種尺寸與彩色／黑白單張實際下載。
- 健康 68/68 通過，但完整 dual-chart 與 extension 測試在修改前後均失敗；未提交推送。命令、限制、合成畫面與 PDF 證據見 `reports/dual-chart/annual-shensha-display-2026-11-24.md`。不把模擬尺寸視為真機或紙張列印驗收。

## 2026-10-16 神煞易經單張列印

- 八字／紫微每次單選一張A4，保留彩色／黑白及五行圓環／圖例；操作提示不得印入。
- 回歸：`node tests/dual-chart-pdf-export.test.cjs`、`node tests/dual-chart-ring.test.cjs`、`node tests/dual-chart-touch-scroll.test.cjs`，實際瀏覽器與下載PDF用 `tests/dual-chart-single-print.e2e.cjs`（授權本機登入，注意限流）。
- 六項摘要依本輪明確授權接既有本站取法，核心未就緒不造值；來源狀態不變。換人、重算及國農曆等值以 `tests/dual-chart-element-switch.e2e.cjs` 驗證。
- 本輪證據、最終21份合成PDF、六項來源追溯、長姓名案例、既有型別失敗與早期登入429詳見 `reports/dual-chart/single-chart-print-2026-10-16.md`。不把單張列印通過視為全卡片來源或功能全通過；原有健康失敗保留。

## Michelin polish 2026-09-15
- BaziTeacherModes mobile: touch targets min-h 52px, full-width fallback notices (13px + aria-live), treasure scale 1.35 on phone, overflow-x-hidden.
- Teacher APIs still local-fallback when Gemini Spend capped; UI must show notice (not blank).
- Scores after polish (local): 品質 8.5 / 穩定 8.5 / 服務 8. Ceiling for Service needs Spend raise for cloud oral.
- Verified 2026-09-15 14:07 UTC+8.


## Health check optimize 2026-09-15 (motto wood card)
- Routes 200: / /bazi /insight /match /beast-game /nameology
- Teachers: google/horror local-fallback OK
- Motto card: sun 順天而行感恩的心 + curse 逆天而行＝米田共 (SharedElementSealPaper) + wood-4d frame + bg fallback #5c3218
- Michelin (local): 品質9 / 穩定8.5 / 服務8.5
- Board: http://127.0.0.1:8767/board.html (agent right screen)

## 2026-09-15 戰場體驗五項（慵懶連擊／斷層）
1. 卡預覽空白：preview min-height + front 失敗回退 thumbnail（BeastLegacyGame CardFaceImg）。
2. 連續引導：prepareStep 預設 mode（簡單／中等／困難）；選卡短狀態；免費模式拿掉押注牆。
3. 載入逾時：讀卡失敗可「重新載入」。
4. 揭牌預設自動連揭（可切手動）。
5. 換卡可發現性：sideSwap 金標＋底欄既有換卡。
本機 BattlePace 慵懶連擊（chooseAI）一併保留。


### 血刃未提供披露（2026-11-26）
修改本卡後跑 node tests/dual-chart-shensha-column-order.test.cjs：保留欄序與負例，核對 unavailableRules 是 BLOCKED_SOURCE、無血刃命中、不得作 NOT_MATCHED、共用螢幕/列印表只披露一次且紫微縮略表不變。實測與限制見 reports/dual-chart/card-function-freeze-2026-10-08.md 同日節。

### 2026-11-30 血刃指定現代參考本機驗收

沿用 tests/dual-chart-shensha-column-order.test.cjs（96組十二月逐柱、正反／未知時辰／參考標記／無新增解讀，含原送達負測）與 tests/dual-chart-iching-shensha-extension.test.ts（其他項目完整話術不放寬，xueren明確無核定條目）。詳 reports/dual-chart/paper-compare-1987-08-12-female.md。來源PENDING_POOL不升VERIFIED；真實API、390px模擬及1頁A4已驗，真機未驗。業主對月空血刃並列仍有異議，禁止提交發布；健康通過也不解除此限制。

## 2026-11-30 特星狀態與年度視窗
保留欄序96血刃與錯柱/重複負測；新增兩案正式卡狀態不被舊core誤報未提供、真實blocked仍披露。annual-shensha-paper保留原2026–2040黃金值並驗十五格前後7年與虛歲，bazi-single-path核對中心年。十二運柱位展示階段按key核對。全健康68/68、0警告、0flaky；工程通過不認證待核來源。證據見既有paper-compare報告。

## 2026-12-03 特星必要時辰狀態
修改神煞後須跑 npx tsx tests/dual-chart-iching-shensha-extension.test.ts：截路空亡、拱祿缺時柱必須BLOCKED_DATA，不能報未命中；保留全部既有命中/解讀斷言。npm run test:annual-shensha-paper 另覆蓋144個年度位置及男女V6契約，工程完整性不冒充原典核定。詳既有paper-compare報告。

## 2026-12-03 福德伏吟／血刃老師來源補核
僅既有JSON稽核段歸檔，不改計算與老師輸出。2 JSON解析、非稽核欄與HEAD深比、欄序96血刃及錯柱/重複/未知/無編造解讀回歸通過。完整來源和三層老師內容仍未取得，不稱全完成。詳card-function-freeze-2026-10-08末節；本輪未重跑全站健康，前輪神獸單次發布例外不延用。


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

### 2026-12-04 本批發布單次例外與並行提交核對
- 業主明確批准墓庫、陰陽煞、八專時柱補充一起發布，知悉BEAST_ORB_AUTHORITY與BEAST_ORB_REPLAY兩項失敗仍要求只更新八字；本次例外不改永久門檻，不修改神獸或偽造健康結果。其餘八字/API/顯示/列印檢查保持。
- 執行發布核對時發現另一操作已於14:41:48建立e2ac582（訊息111111）並推送，含本輪變更及既有神獸測試、backup-old-shensha-table等；本代理沒有建立或覆寫該提交。核查時遠端已同步，待Vercel部署核對，不能把推送視作上線。

## 2026-12-04 e014b05後隔角補充法
- 本輪範圍：三命通會卷三學堂詞館、正印再次核上下文，以及Starcrawler官方特殊星目錄中取主完整表。詞館/納音正印仍缺本輪可確定完整柱位與得用對應，不由名字硬加。官方暗祿與亡神已同表/雙取主，不重複新增。
- 實際接入隔角年支查日支完整表：子丑亥→卯、寅卯辰→午、巳午未→酉、申酉戌→子。來源https://suimei.starcrawler.net/word/kakkaku.php「隔角となる条件」；現代官方參考PENDING_POOL，非古籍核定。
- 八字.json supplementaryNatalReferences20261204.gejiao 為唯一補充表，來源登記gejiaoYearDayReference20261204；既有日支順兩位查年月時不變，補法只日柱。不同方法命中取聯集、同柱同名不重複，保留source/version。
- 不採來源的人格/親緣/事件斷語；補法專屬命中不套舊日支法老師內容。未知時辰不阻擋已知年日的判定，也不造時柱；不供年度合成柱。前端只顯示名稱，不新增來源卡或文字。
- 144年日組合正反例、原法聯集/不改輸入/未知時辰通過；1990-01-08女17:30己巳年癸酉日補日柱隔角。76名稱不增加，屬既有項目的補充取法，非聲稱所有派系完整。

- 本輪最終驗證：144組隔角補法/舊法聯集/未知時辰、既有神煞全表及老師6154通過。真瀏覽器390x844、768x1024、1024x768、1440x1000與列印API逐柱一致；非實機，沿用既有橫向捲動表格，不改布局。專案外產物gejiao-supplement-1990-*。
- 乾淨tracked發布快照npm run build通過；主工作區build仍被ignored tmp/yijing-rewire-backup-20261204/lib/beast-game/iching-skill-archive.ts:9缺./fusion阻擋，未刪改備份。
- health:check 2026-12-04T06:54:18Z為64/68，0warning/0flaky。八字/三核心/API/實際顯示通過；失敗BEAST_ORB_AUTHORITY（反擊未全滅/缺敗北）、BEAST_ORB_REPLAY（49≠56）、BEAST_ORB_LAYOUT_STABILITY（580漂移23、650漂移13.84375）、STAR_BEAST_SELF_ENTRY_API（20秒逾時）。後兩項本輪觀察到失敗，不無證歸因神煞修改；神獸未修改。上輪單次例外未延用，未提交推送，正式仍e014b05。

### 2026-12-04 隔角發布阻點針對性重查
- 未修改產品或測試斷言，未重跑全健康。原64/68報告保留。
- star-beast-entry.api.test.cjs同一完整測試本機8888重試一次、正式e014b05一次均PASS；原失敗在GET /api/beast-game逾時，並非神煞命中斷言。
- 原失敗兩個layout條件580、650+1500ms延遲圖片：相同測試/Edge/120格與1px斷言，本機與正式各一次全PASS，board drift=0、scrollbar drift=0。
- 相關神獸路由、遊戲核心、Match3Board及這兩測試相對e014b05無程式差異；隔角只雙命盤本命後端，未接入遊戲判定。未能重現新故障；符合負載/時序敏感現象，並未證明唯一根因，不能宣稱永不發生。正式與本機分別production/dev，非完全相同伺服器環境。
- 仍未解的既有阻點是BEAST_ORB_AUTHORITY、BEAST_ORB_REPLAY；本輪沒有修改或重試此兩項。若業主採單次例外，需限定本輪隔角發布接受該兩項，另知悉原全健康新增兩項曾失敗但針對重查通過；不得把64/68改寫68/68。
- 外部證據gejiao-entry-local-retry.log、gejiao-entry-production-baseline.log、layout-local-580/650.log、layout-production-580/650.log及各layout產物。尚未提交推送。

### 2026-12-04 隔角本輪單次發布例外
業主知悉神獸敗北與補珠49/56兩項既有失敗，及新增入口/版面失敗的前後重試證據後，明確要求只發布八字更新、立即提交推送。本次僅隔角補充法接受上述兩項既有失敗；原64/68保留，不改神獸或永久門檻。入口API與580/650延遲圖片在本機與正式基準均重查通過。其餘八字測試與乾淨發布快照建置通過，按限定範圍更新。


### 2026-12-04 桃花年支補充回歸

保留原日支法，年支法以 Starcrawler 官方咸池全表獨立運算並按柱位合併；來源維持參考。1972-06-24女17:30原25筆保留，時柱新增桃花為26筆，不新增外桃花或老師話術。576組條件、annual-shensha-paper、神煞擴充全表及live API七案與缺時辰測試通過；390/768/1024/1440模擬視窗與列印資料一致，非實機。乾淨追蹤檔快照production build通過。

本輪health:check原結果65/68：舊API預期未列年支補充命中，已按獨立巳年查午條件修正補充清單並重跑通過（保留原日支清單斷言）；另神獸終局與補珠兩項仍失敗，未修改、不宣稱全健康通過。本輪未取得該兩項新例外，禁止由本代理略過推送。隔角全表測試亦修復舊日柱排除預期，按既有年支查日支表獨立聯集，完整斷言保留。

並行操作者已提交推送c08bbaa（桃花七檔），本代理未執行該提交；當前正式部署狀態需另核。證據位於專案外既有產物區taohua-year-1972-audit.json與gejiao-release-regression.json。

### 2026-12-04 特星技能單一入口整理
只修改既有SKILL.md與references/project-map.md的現況路由、實際版本指標、逐柱聯集去重及下游契約；已同步個人安裝副本並逐位元核對一致。未修改公式、API、UI、列印或來源核定狀態，未新增專案檔。保留此前兩份嚴格回歸修正；本次重跑annual-shensha-paper全部通過，含桃花576、隔角144、墓庫480及多柱/未知/換人隔離。正式c08bbaa實際API/畫面/列印與換人切回已通過，原25筆完整保留為26，證據taohua-production-1972-audit.json。既有全站兩神獸失敗仍保留，不無條件重跑無變更項目，未提交推送，未將歷史單次例外延用。

### 2026-12-04 新任務：補充判格固定欄位（與特星整理分開）
原因是後端NOT_MATCHED已有，但前端空值filter刪整欄。本次保留原text/status及主格局，只新增後端displayText取八字技能displayStatus，摘要末尾固定呈現補充判格。命中顯原標題，未符合顯「未符合已收錄補充條件」，核心未通過顯「資料核對未通過」；未知時間仍遵循原API補時辰阻擋，未擅自產盤。現有補充判格僅已採陽刃月令條件，不宣稱全部格局齊全。未新增公式。
annual-shensha-paper重跑通過（含命中及1974/1987未符合狀態）；本機真瀏覽器1972→1990-01-09→1972，後端displayText與畫面及列印一致、命中資料26/17/26不變，390/768/1024/1440模擬視窗。專案外supplementary-pattern-consistent-audit.json及PDF。此為新任務本機成果，尚未正式部署，不與前輪已通過特星發布混同；使用者正續述需求，不擴增其他判格。

補充判格收尾：乾淨追蹤檔外部快照production build通過（supplementary-pattern-build.log）；七個真API命例及四種未知/缺時辰拒絕假盤重跑通過。再次實測正例→反例→正例畫面/列印displayText一致，摘要390及桌面截圖已視讀，無遮字。未新增判格規則，未減原命中。發布仍受兩項未獲本輪例外的神獸終局/補珠檢查阻擋，未提交推送；正式c08bbaa尚無此次固定欄位。

即時狀態更正：收尾發現並行操作者於15:28提交推送6dfa5f2，包含上述11檔；不是本代理執行提交，亦不代表全健康通過。部署當時BUILDING，待正式驗證。

正式驗收完成：6dfa5f26c6029cf73b2d141137fe491dcbb9803b Production READY。正式域名獨立瀏覽器1972正例→1990-01-09反例→1972切回，補充判格顯示後端displayText、原主格保留，畫面與列印一致。390/768/1024/1440模擬尺寸通過，特星26/17/26不變。證據supplementary-pattern-production-audit.json及PDF/摘要截圖。未操作用戶既有頁面，兩神獸失敗仍如實保留，本代理未執行該並行提交或推送。

### 2026-12-04 八字盤純視覺整理（與第二判格研究分開）
業主指定修圖技能及整張八字盤視覺；僅dual-chart.module.css新增screen且page:not(printPreview)與baziReport限定規則，摘要標籤/數值分層、表格邊線/留白及干支去光暈；未改資料、四柱、神煞、紫微或列印樣式。原圖→最小CSS→同尺寸前後證據bazi-style-before/after-summary-{390,768,1024,1440}.png。純CSS無新圖片素材，圖片像素門檻不適用，截圖僅視覺證據。
前後audit JSON深比完全一致，正例/反例/換人切回、API/DOM/列印逐柱一致，列印PNG逐位元相同，保留既有手機橫向捲動，非實機或實體印表機測試。首次本機session請求失敗，單獨檢查200後重測全過，未將首次記為通過；原因未確定。建置使用既有外部追蹤檔快照，不刪改他人ignored備份。全站兩神獸失敗未修改，未取得本輪例外，不提交推送。第二套完整判格來源研究未啟用，不隨視覺宣稱完成。


### 2026-12-04 補充分類會支與外格排除（未完整成格）
本輪維持子平真詮同體系，新增三條兼用透干條件，與已接四條會支條件各留sourceLocation；補論雜格干頭官煞／財透兩位排除，未排除仍待判。逐章與外格衝突邊界在來源登記secondPatternSourceReview20261204.activeLimitedClassification.clauseBoundaries及externalPatternBoundaries。不將方局齊全、無排除或單透等同全局成格。
annual-shensha-paper通過（七條正反、缺支缺透與排除、缺資料，原有神煞保留）；traditional-gate編譯與守門通過；此前contract56/56、三核心111/111。全健康本次另執行，結果以最新產物為準，未授權神獸例外。
並行提交28b4965包含先前暫停美化，本代理未提交或回滾；已核Production READY。正式與本機獨立瀏覽器390/768/1024/1440模擬、1972→1990→1972回切26/17/26、API與逐柱DOM/列印一致；外部產物supplementary-classification-production-audit.json及PDF。本機並行新增第二個dd導致第一次嚴格locator失敗，已分別核對分類displayText及detailText後通過，非刪斷言。沒有重現空名稱括號；不能由用戶HTML片段斷言已修錯。新三兼用與外格排除尚未發布；其他工程師BaziElementReading/detailText與新測試保留不混認自己工作。

本輪health:check最終64/68，0 warnings/0 flaky：BEAST_ORB_AUTHORITY反擊未全滅且無權威敗北、BEAST_ORB_REPLAY 49!=56與回合等待、BEAST_ORB_DROP_RENDER_STABILITY未見掉珠stage、STAR_BEAST_SELF_ENTRY_API逾時。後兩項此次未有版本前後歸因證據，不宣稱已證與本輪無關。八字本輪相關檢查通過不代替全站門檻；本代理未提交推送剩餘改動。並行新增annual-pattern與detailText檔保留，不納為本輪成果。

### 2026-12-04 補充判格限定發布範圍收束
正式28b4965 READY：有限月令分類＋丁亥、癸寅、丙寅、丙申四條會支條件，成格仍待判。待提交八字.json第2行新增辛寅甲丙財官兼用、戊申庚壬食神生財、癸未乙己食神制殺三條；同節externalGate只排除干頭官煞、財透兩位，不判外格成立。來源登記第2行加入逐章／裁量／原文與徐注衝突邊界。lib/dual-chart.ts本輪diff僅calculateTenGod import、evaluateSupplementaryExternalGate及結果externalGate；tests/annual-shensha-paper.test.ts新增對應正反/缺資料。docs/health-check-standing.md為實測紀錄。以上五檔為本輪擬提交範圍，無需改客戶畫面。
單項重查test:star-beast-entry-api PASS；test:beast-drop-render-stability PASS replay-only cases:4，未改程式或斷言。這證明原兩次失敗本次未重現，不代表已完成版本基準歸因，也不覆寫全健康64/68。已知終局及49/56失敗仍無本輪例外，未推送。
當前main另有並行b59533b與af0cb9b兩未推祖先，包含annual-pattern、detailText、BaziChart、兩新測試及pre-push增測。本輪dirty hunk可辨識，但直接push會一併送兩祖先，不能聲稱隔離發布。保留並行工作、不reset、不改神獸；須由協調者確認整串發布範圍及本輪已知失敗例外後才能發布。全書仍非完整自動成格，外格原文／評注分歧及有力根深等不以工程閾值補造。
即時更正：收束時並行新增f2a36c7，main現ahead3；其把補充判格改成單一名稱並去括號，與本輪已接受多候選/成格待判契約交疊。此前UI與回歸證據不涵蓋此最新改動，不能沿用通過結論。未覆蓋或回滾；發布需先協調單一/多候選及待判狀態契約，三筆祖先不可盲推。
再核實f2a36c7實碼：提交訊息稱單一名稱，但shortName仍names.map(...).join(、)，並未實際刪多候選；真正交疊為前端改用shortName而不顯成格待判定。上行單一/多候選衝突須以此實碼更正，不能憑提交標題推定丟結果。

### 2026-12-04 補充判格即時整合收尾
正式54b7a5d Production READY，9013a2c已由並行提交收錄七條會支/兼用及兩外格排除，非仍待發公式。本輪只修BaziElementReading由shortName改回後端displayText，使UNRESOLVED不被客戶名稱掩蓋；短名契約保留不改流年。補supplementary-pattern-detail四例驗證完整名稱、多分類、不空括號、成格待判；原測試仍保留。初次直接tsc發現新測試tuple spread錯誤，已改明確索引並重驗，未改期望。
本機真瀏覽器390/768/1024/1440模擬與列印、1972→1990→1972回切26/17/26，後端displayText與DOM一致；未改使用者頁面。annual-shensha-paper通過，含1965不同分類及原命中保留/未知時辰。
即時test:beast-orb-authority再次失敗：counter.team.every hp===0不成立、無authoritative player defeat，最後match3-result等待20秒逾時；保留原失敗，不擴修神獸、不套單次例外。未執行本輪提交推送。reports/bazi-health/latest.json為先存他人產物不納入本輪。全書裁量限制與來源狀態保持不升格。

### 2026-12-06 流年格局十五格移除（限定顯示）
只刪BaziChart.tsx原464行共用tr，三組5年各少一列，沒有空列；後端annualPattern及全部公式不變。主格局、補充判格、本命特星、流年年份年齡干支十神及年度神煞保留。獨立瀏覽器320/375/390/430/768/1024/1440模擬、1972女17:30→1990女17:30→1972，三表各3列各5格，所有data-annual-pattern及流年格局列為0；逐年其他值比API一致，原神煞26/17/26及上方補充結果保留，列印同核且視讀無空列。外部證據annual-pattern-row-removed-audit.json、-print.png及PDF；非使用者現有表單。
本輪test:bazi89/89、contract56/56、traditional-gate通過、diff-check通過。全專案tsc失敗：既有annual-shensha-paper.test.ts第33行literal型別、第51/76/94行union未收窄、第113行UNKNOWN未收窄，及ignored tmp/yijing-rewire-backup-20261204缺模組等；這些檔未改，未為本輪刪列放寬或修改。Vercel部署API本次403 Not authorized，不能沿用舊READY當新發布證據。
當前main與origin/main分岔：本地ec9c3ba一筆流年後端補充、遠端5筆神獸視覺更新。未reset、未force push、未盲合併發布；本輪程式只有1行刪除。既有health-standing未提交前段及bazi-health產物保留不混入本輪。健康本次執行中，最終結果待補。

本次最終health:check於2026-12-06 08:34:58完成66/68，0 warnings、1 flaky（神獸入口重試通過）。失敗為神獸權威終局counter.team.every(hp===0)/無敗北結果，以及補珠49!==56（320/390/820/1440）；未改神獸或放寬斷言。右側原生視窗唯讀截圖確認正式網址仍有流年格局列，本機刪除尚未發布；IAB不可存取DOM，未動使用者表單/刷新。音訊排查確認本次補珠e2e以headless Edge啟動但未指定mute-audio，可能發聲但無錄音證明因果；測試已結束且程序清單沒有Edge或健康/補珠測試殘留，未操作全系統音量或使用者頁。未宣稱已手動靜音或音訊驗收通過。因型別及健康門檻失敗，本輪未提交推送，分岔保持不破壞。

### 2026-12-06 本命補充判格接續條件（與十五格刪列分開）
限定修改lib/dual-chart.ts、八字.json、來源登記.json、tests/supplementary-pattern-detail.test.ts及本紀錄；未修改主格、四柱、神煞、流年算法或前端文案。採公開《子平真詮評注（三）》十、論用神變化：沈氏原文丙寅會午戌透甲／透壬仍印、丙申壬戊並透仍財；徐注癸寅甲丙並透傷官生財。四條以supplementaryNatalContinuations20261206為唯一新規則表，PENDING_POOL不升級；evaluateSupplementaryNatalContinuations只供本命，年度不調用。原有分類保留，同名只顯一次，ruleId與來源層各自保留。不是全部多透/無透或全局成格裁決。
新測試四條各自正反、缺必要支/透干、錯日主/月令、缺資料、同名雙來源，四個實際出生案例（1950-02-20午、1952-02-10午、1952-08-18子、1953-02-11辰）、未知時辰拒絕、換人返回皆通過。既有annual-shensha-paper、bazi89/89、contract56/56、traditional-gate含新後端編譯通過。1972/1965/1987/1974四組修改前完整結果對比：除補充欄、每次生成ID/時間與既有阿修羅random closing外全部一致；這些排除已明列，不能稱全回應逐位元相同，阿修羅未改。
無聲真瀏覽器(--mute-audio)本機1950女午時代表11:30→1972女酉17:30→1950回切；390/768/1440顯示與本次API一致、列印DOM一致並輸出PDF。印格接續分類實際可見；原1972陽刃分類及下方流年格局0列保留。首次午時locator匹配上午/下午多元素，已僅修外部測試選擇器為^午時，未改產品。產物在專案外supplementary-new-condition-ui.json、supplementary-new-condition-390.png、supplementary-new-condition-print.pdf；原資料未覆蓋。
全專案tsc本次仍失敗，僅既有tests/annual-shensha-paper.test.ts型別及ignored tmp/yijing-rewire-backup-20261204；本輪後端獨立編譯通過。沿用同日08:34:58全健康66/68（神獸終局、49/56補珠失敗，入口重試通過），未為本輪再啟有聲神獸測試、未假稱新功能全健康已重跑通過。發布受現存門檻阻擋，未提交/推送。本機與遠端分岔仍ahead1/behind5，不覆蓋他人工作。
正式頁本輪獨立唯讀驗證：1972 API顯示完整陽刃月令分類待判、客戶DOM為短名陽刃格，流年格局tr=0；此與先前使用者留存舊頁不同，不能宣稱自己已完成正式部署或變更由自己推送。新四條仍只在本機。
尚未處理的界線：非雜氣任意多透、無透一律取本氣缺少已核通則；全局身強、有力、合化與成敗不以平台閾值補造。已有四條不代表全書成格算法完成。
### 2026-12-06 發布前型別與整合準備（不更改取法）
新增必要檔案範圍只有tests/annual-shensha-paper.test.ts與tsconfig.json。測試以Parameters<typeof evaluateSupplementaryMeetings>[0]標註反例輸入，READY判別收窄後仍執行原三條老師不借用斷言；逐柱先取局部變數並assert非UNKNOWN，欄位用既有型別，不新增any/ts-ignore、不改期望。tsconfig只排除已由.gitignore第26行/tmp/忽略的tmp/yijing-rewire-backup-20261204；未刪備份、不排除正式tests/src。
全專案npx tsc --noEmit --pretty false本次exit0；annual-shensha-paper所有原有組合與斷言PASS；supplementary-pattern-detail四條正反與四實例PASS；annual-pattern原七案例及兼用回歸PASS；diff-check PASS。沒有以刪測例或改期望取得通過。
fetch後main仍ahead1/behind5。本地ec9c3ba為既有流年後端兼用及補充displayText修正六檔，非本輪新增；遠端816c2ef等五筆僅神獸檔，保留不改。git merge-tree --write-tree HEAD origin/main回傳e3d3d09343be21d69ee5f7b9a6020bf57cdb79cf且exit0，已提交兩側無文字衝突，沒有變更index/工作樹、沒有建立merge commit。真正整合後仍須對合併樹驗證，不以模擬當已發布。
本輪待審提交範圍：本命四條接續的lib/dual-chart.ts、八字.json、來源登記.json、supplementary-pattern-detail.test.ts；以上型別修復兩檔；BaziChart.tsx十五格刪列為先前已授權獨立hunk；本紀錄只stage本輪相應段。既有reports/bazi-health/latest.json、beast-production/release-summary.json與其他歷史紀錄不盲混入。
現存健康66/68的神獸終局與49/56補珠未豁免，不提交推送，不修改神獸。隔離production build另執行中，結果續記。
隔離 npm run build 已完成exit0，61/61靜態頁生成；保留既有named JSON export及lint警告，未稱零警告。沒有覆寫dev的.next。發布前可自主處理的型別與本地建置阻點已解除；兩項已知健康失敗仍需本批明確處置，且正式合併後需再核合併版。

### 2026-12-06 補充判格結果契約專項修復與可見驗收
沿用既有規則，從calculateDualChart抽出calculateSupplementaryPattern與resolveSupplementaryPatternStatus；前端原displayText綁定不改樣式。後端新增四狀態、primaryPattern、secondaryPatterns、evidence、ruleSet/ruleVersion，保留legacyStatus/detailText及原分類。成功只顯格名，formationStatus仍UNRESOLVED；普通多透/無透未收齊為RULE_COVERAGE_INCOMPLETE，不冒稱客戶不符。NOT_APPLICABLE僅測引擎無匹配狀態契約，未捏造不存在的真實生日負例。
本卡測試、annual-shensha-paper與traditional-gate通過。既有四命盤非補充分類資料對照一致（扣除時間/ID及原阿修羅random closing，該功能不改）。正官、七殺、正印、偏財與兼用均有真實四柱案例及來源證據，缺資料/錯誤/規則缺口分開驗證。
無聲獨立瀏覽器1972女17:30→1965男巳時代表09:30→1972切回，390/768/1440與列印均逐次對API displayText一致。1972主劫財、補充陽刃；1965主正官、補充正印/正官；後端保留來源證據且不宣稱成格。下方流年格局0列保留。未操作使用者表單。專案外產物supplementary-contract-ui.json、supplementary-contract-61-390.png、supplementary-contract-54-390.png及各自print.pdf。這是本機驗收，未部署。
保留已知66/68健康的神獸終局及49/56補珠失敗，未重啟有聲測試，未獲本批例外所以未提交推送。既有分岔與他人檔保留。
本次新契約完成後重新npm run build，exit0；保留既有警告，不宣稱零警告。

### 2026-12-06 真實1974案例：四正月無透分類修復
1974-06-28男酉時17:30，甲寅/庚午/庚子/乙酉；月藏丁己未透年/月/時干，舊補充函式只收透干造成RULE_COVERAGE_INCOMPLETE。核讀國圖標識NLC416-11jh010455-35296《子平真詮》PDF31印頁二十三論用神變化「除子午卯酉外」及論用神；以技能supplementaryFourCardinalBase記四正月基礎分類，僅原祿刃/月劫/透干未匹配且本氣存在於真實藏干時適用。保留午己、原主格、所有神煞與formationStatus UNRESOLVED，未外推所有月無透或完整成格。來源PENDING_POOL不升級。
本輪supplementary-pattern-detail、annual-shensha-paper及tsc通過；四正正例、原陽刃優先及非四正亥月無透仍規則缺口反例通過。本機真API200：CALCULATED、正官格、FOUR_CARDINAL_BASE_UNEXPOSED、丁正官來源證據；獨立Chrome實際送出1974酉時17:30，畫面主正官/補充正官，未改使用者既有分頁。專案外supplementary-1974-fixed-api.json與supplementary-1974-fixed-native.png留存。本次畫面不含待判定/不成格。正式仍舊版，不將本機結果冒稱已上線；健康兩神獸失敗與main分岔待處理，未提交推送。
