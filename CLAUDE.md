## 技能檔入口
本專案技能總索引是 [`docs/skills/README.md`](docs/skills/README.md)。`AGENTS.md` 與本檔都只指向這一份索引，不複製正文。
Claude Code 進本專案時，先讀根目錄 [`AGENTS.md`](AGENTS.md)，再依總索引讀對應技能檔。
涉及易經、八卦、六十四卦、爻辭、古籍來源、歷史故事、占卦、阿修羅話術，或路徑含 `/numerology`、`/yijing-history`、`iching-wikisource-source-gate` 時，先讀 [`docs/skills/iching-bagua.md`](docs/skills/iching-bagua.md)。

---

# CLAUDE.md

使用者說「幫我開啟8888」時，執行：

1. 確認 http://localhost:8888 有沒有被占用
2. 沒有占用 → 直接開啟；有占用 → 先清除，再開啟
3. 同時開啟：Google Chrome，以及 Claude Code 內建瀏覽器（Browser pane）
4. 確認網頁有沒有正常運行（畫面正常渲染、無錯誤），沒有的話要處理到正常為止


## 口令：「三合一」

使用者說「三合一」＝**八字命盤、紫微斗數、易經卜卦**三核心一起查。
收到即依 `docs/three-core-cross-validation-skill.md` 〈六、三合一執行程序〉執行：
跑 `npm run test:three-core` → 同一組生辰實跑三層逐項核對 → 三大核心對照 → 附實測值回報。
**不得只報結論不附數據。**

### 三合一整合層（缺一不可）

完整結果 = 八字完成 && 紫微完成 && 易經完成 && 八字紫微四柱核對通過。
四項缺一，完整結果禁止成立。入口 `lib/three-in-one.ts` 的 `runThreeInOne()`。

八字與紫微的年、月、日、時四柱必須**逐字完全一致**——不是相近、不是三柱、不容錯。
對不上就停在核對關：不顯示紫微、不進入易經、不成立三合一，
並把哪一柱不同、兩邊各是什麼原封不動報出去。

**禁止自動把其中一套改成另一套**——那是把「抓錯」變成「藏錯」。

守門：`npm run test:three-in-one`（70 項）、健檢第 21 項。

## 口令：「神獸卡遊戲」／「戰鬥卡片」／「卡片對打」

**神獸卡的一切只有一份檔案：`docs/beast-game-skill.md`（十八章）。**
規則、卡片正統規格、戰鬥演出、本體聲音、卡圖生產規格、交付清單、公平性實測
全部在裡面。**不得再開第二份神獸卡文件，也不得建立第二套遊戲核心。**

沿用 `lib/beast-game/` 的 BeastCardGameCore。新內容只能補入
Card Registry（`cards/beasts/`）、Skill Registry（`cards/skills/`）、
Effect Registry、Game Mode——加卡加技能都不必改引擎。

每新增一張卡必須通過 `npm run test:beast-game`：
id 唯一、圖片存在、元素合法、數值合法、技能存在、平衡在預算帶內。
不合格就進不了正式牌庫（registry 真的會擋下，不是印警告）。

卡片一律走正統規格 63×88mm（`components/BeastCardFrame.module.css` 是唯一來源），
守門 `npm run test:beast-card-spec`。

**對手目前只有電腦。真人對戰尚未開放**——畫面上不得出現「線上對戰」
之類的字眼，也不得用電腦冒充真人。要做之前先看技能檔案〈六〉。

### 戰鬥演出（技能檔案〈八〉）

**動畫不得決定戰鬥結果**（規格第十二條）：後端已經把整場算完，
演出層只決定什麼時候把哪一段揭給你看。快轉、自動翻、重播，結果一樣。
守門 `npm run test:beast-ritual`——它會擋住演出層匯入任何
會決定結果的函式，也會擋 `Math.random`。

揭牌**預設手動**、一張一張交替翻（我一張、對方一張），
按「➤ 自動翻牌」才切自動。神獸本體立繪在
`public/beast-game/spirit/`（二十八成獸＋二十八幼子），
新增卡片要跑 `gen-beast-spirits.mjs` 補本體，
並以 `npm run check:beast-spirits` 確認去背成功——去背失敗會變成
一塊白方塊衝過去，這種事不能靠肉眼看。


## 口令：「易經」

**說「易經」＝打開 `docs/技能戰鬥檔案/易經/`**（業主定案 2026-09-15：易經就是這個技能檔案），**並一併帶出八字、紫微斗數，融會貫通**（2026-09-16 業主定案：八字、紫微、易經融會貫通，列為技能檔案，口令《易經》）。

- **口令《易經》先後順序（業主批准，不可顛倒）：① 填寫資料 → 八字命盤 → ② 紫微斗數命盤 → ③ 易經心理學、洋蔥心理學、權威心理學大數據**
- 公信力話術（大數據・公信力・權威性）：`docs/技能戰鬥檔案/易經/易經技能檔.md`〈十三之二、公信力話術〉——**後端運算、交叉比對**（`lib/credibility-wording.ts` 用來源閘門重算狀態組句，`GET /api/credibility`）；**前端只負責視覺感官**（照印＋WCAG／老年視覺／Fitts／完形等視覺心理學規則）；只有 VERIFIED 能說「已通過交叉比對」，前端不得寫「大數據將…」「判定準確度」等誇大句，守門 `npm run test:credibility-wording`（推送閘內）
- 融會貫通總覽：`docs/技能戰鬥檔案/易經/易經技能檔.md〈十二、三核心融會貫通〉`（三層資料線、貫通點、來源總表、公信力三分法、守門一覽）
- 三個技能資料夾：`docs/技能戰鬥檔案/八字/`（第一層核心）、`docs/技能戰鬥檔案/紫微斗數/`（第二層）、`docs/技能戰鬥檔案/易經/`（第三層＋易經洋蔥心理學＋神獸卡對手智能）；三份來源登記共用同一個閘門

- 全球權威來源與大數據總覽：`易經/易經技能檔.md`〈十一〉之〈八〉（易經原典書目、APA／PubMed／PMC／OSF 心理學大數據、心理學證據上限）；紫微斗數見 `紫微斗數/新人檔案.md`〈三〉〈四〉。

**鐵律：凡有「易經」兩個字，都要有交叉比對的來源、權威性的檔案、大數據的來源**——易經洋蔥心理學一樣列入。

- `易經技能檔.md`〈十一、來源治理〉：五級來源閘門（A 原典／研究圖書館書目、B 大學出版與學術、C 公開數位文本、D 以下只進候選區）、SOURCE_PERMISSION_GATE 必填欄位、三方交叉（VERIFIED／CONFLICT）、通過標準（授權 PASS、可信度 ≥ 90、交叉 ≥ 3、原典 ≥ 1、版本可追溯、重大衝突 0）；沒過只能放「待驗證資料池」，不得學進《易經》核心。公開網站不等於可以大量抓資料。
- `易經技能檔.md`〈十四之四、來源登記〉（原易經 `來源登記.json` 已併入；網頁與後端讀 `data/iching-skill-file.generated.json`，改完執行 `npm run gen:iching-skill-file`）：全站每個掛「易經」的功能都要登記；狀態由 `lib/iching-source-gate.ts` 算，不得手填 VERIFIED；外部條款未經人工確認一律「待查核」。
- `易經技能檔.md`〈十四之一〉＋〈十三之一〉：神獸卡對手智能正式資料與導讀；制度章在 `docs/beast-game-skill.md`〈二十四〉（遵守「神獸卡只有一份制度檔、不得第二套核心」）。
- 程式：`lib/beast-game/interactive.ts`（`chooseAI` 三級、首領反制、`bossNotice`）、`lib/beast-game/series.ts`（`chooseSeriesOpponent`）、`lib/beast-game/iching-skill-archive.ts`（讀技能檔生成的 `data/iching-skill-file.generated.json`，網頁與伺服器共用，不得用 node:fs）、`lib/iching-source-gate.ts`
- 對手鐵律：只變聰明、不改數值；不偷看玩家決策、陣容與種子；不假裝真人；首領反制先預告、畫面看得到。
- **後端運算、前端只顯示（米其林分工）：後端負責品質穩定與服務——技能、易經判斷、勝負、押注結算、來源治理全部在後端算完再送出；前端負責視覺感官與價值——把結果與有權威來源的易經洋蔥心理學好好呈現，不做任何運算。**
  - 困難戰場運算在 `app/api/beast-game/battlefield/route.ts`（每回合回傳 HMAC 戰局票 `lib/beast-game/battle-session.ts`，任何一台機器都能接續；網頁端不得匯入）；簡單的自動下一招走 turns API `AUTO_STEP`。
  - 第二階段完成：可出招、暴怒合體能否使用與原因、合體搭檔、合體教學由後端 `lib/beast-game/battle-view.ts` 的 `battleViewFor` 算好，隨困難戰場 API 與 turns API 送出；BattlePanel／BattleArena／BeastTurnGame 只照印。
  - 第三階段 3A 完成：困難頁開局的洗牌、發牌、易經自動佈陣由困難戰場 API 的 DEAL 在後端做，回傳簽名牌桌票；開戰（START）核對玩家只用發到手上的卡，易經陣容一律採用牌桌票裡後端排好的（前端送什麼都不採信）。
  - 第三階段 3B 完成：相剋與戰力分析由後端 `lib/beast-game/guide-book.ts` 算好——出戰基礎與五元素攻守表走 `/api/beast-game/guide-book`（頁面外層 `GuideBookProvider` 載入一次），戰況中能力、主戰對位、戰果解說隨 `view.guides` 送出；元件不得再呼叫 combatGuideFor／describeMatchup／explainOutcome／elementPercent／elementGuideRows／elementMultiplier。演出規劃（planTierPresentation／planFusionPresentation）只決定播哪段動畫與音效，屬前端視覺感官，不列入後端化。守門 `test:beast-backend-only` 掃全部元件，不看 'use client' 標記。
- 守門：`npm run test:beast-difficulty`、`npm run test:iching-sources`、`npm run test:beast-backend-only`（都在推送閘內）
- 「三合一」的易經卜卦、易經心理學，一樣受這套來源治理。

## 口令：「紫微斗數」

**說「紫微斗數」＝打開 `docs/技能戰鬥檔案/紫微斗數/`**（業主定案 2026-09-16：另開資料夾，歸納權威檔案、軟體、大數據與公信力）。

- `紫微斗數.json`：正式檔——排盤引擎、所用套件與授權、守門測試、鐵律。
- `新人檔案.md`：導讀＋權威來源總覽＋公信力說明（古籍權威、排盤正確性、科學效度三件事分開講）。
- `來源登記.json`：走同一個來源閘門 `lib/iching-source-gate.ts`、同一份規格 `易經/易經技能檔.md`〈十一、來源治理〉；狀態由程式算，外部條款未人工確認一律「待查核」。
- 公信力鐵律：紫微斗數可以有古籍權威與排盤正確性，**不得寫成科學已證實**；排盤結果以三合一交叉核對為準（四柱來自 `lib/bazi/engine.ts`）。
- 守門：`npm run test:iching-sources`（兩份登記表都檢查；名稱含 ziwei／紫微 的檔案沒登記就擋）、`npm run test:ziwei`、`npm run test:three-core`。
- **古籍為準、交叉精準（業主定案 2026-10-12）**：星曜位置、亮度、四化一律以《紫微斗數全書》為準，iztro 只提供計算；與古籍不同處在 `lib/ziwei/engine.ts` 的 `createZiweiAstrolabe` 源頭改正，只留一個版本。口訣存檔 `data/ziwei/quanshu-rules.md`，每顆星的依據分類 `data/ziwei/quanshu-coverage.json`（古籍查無口訣者不得宣稱出自古籍）。**沒有國家級認證機構，禁止宣稱國家認證。** **只留一個版本**：古籍對齊只在 `createZiweiAstrolabe` 一處，只有 `lib/ziwei/engine.ts` 可以直接用 iztro，iztro 釘死 2.5.8（升級前必須重新對照古籍）。守門 `npm run test:ziwei-quanshu`（亮度四化、獨立計算對照、單一版本三支，已進推送閘）。

## 口令：《易經神煞》／「特星神煞」

**說這個口令＝打開 `docs/技能戰鬥檔案/易經神煞/`**（獨立門派資料夾：正式檔 `易經神煞.json`＋`新人檔案.md`；維護技能在 `docs/技能戰鬥檔案/八字/iching-shensha-rule-integrity/`）（業主定案 2026-09-27 升級 2026-09-29：特星神煞列為檔案功能、檔案技能；八字、紫微、神煞、易經有邏輯地融會貫通以後，叫做《易經神煞》，易經為綱、神煞為用）。
- 常用神煞總覽（業主提供，D 級候選資料）已融入：原文 `docs/技能戰鬥檔案/易經神煞/參考/`，對照與擴充路線圖 `常用神煞對照.md`（總覽列出的神煞（逐名計）：本派已算 30 個，暫停 5 個（太極、福星與紙本衝突；詞館、天羅地網、血刃查表分歧）；2026-09-27 三批擴充＋2026-09-28 第四批（總覽以外：月德合、飛刃、金神、八專、九醜、六秀），第五批（喪門、白虎、病符、披麻，本派提醒與轉化讀法），第六批（歲破、月空、截路空亡、天轉、地轉、十靈、日德、日貴），第七批（攀鞍、暗祿、進神、退神；德秀貴人德秀須否同見有分歧，暫停），第八批（拱祿，三命通會五組日時夾拱），全卡共 65 項）；傳統三分類與本派三類並列顯示；「神煞是形容詞，格局看五行生剋與十神」為本派解盤原則；恐嚇、醫療、涉法、性別定論的說法不照搬。
- 整盤合看：`lib/iching-shensha-combos.ts`，13 條本派組合規則（同柱或整盤；第七批加「上鞍出征」，暗祿併入衣食有底、退神併入心思深重），把神煞串成一段整體導師解讀；紙本命盤成立 4 組為標準答案（德星化煞年柱、時柱兩組合併顯示為一組，共 3 項）。
- 流年神煞（業主定案 2026-09-28，兩種取法、分兩段、今年＋明年）：甲「今年遇到」（原稱本命被觸動，客人審查改名：本命盤上不一定有這顆）＝流年干支當第五柱，沿用本卡既有取法（`buildFlowYearShenSha`，只收以本命為取主的規則；沐浴、只看日時的組合、年支歲神不收）；乙「今年歲神」＝流年地支起算太歲0、喪門2、五鬼4、龍德7、白虎8、披麻9、天狗10、病符11，看落在本命哪一柱（歲破由甲段「流年沖年支」表達，不重複）。話術 `lib/iching-shensha-flow-year.ts`，四柱下方常駐一句話，完整內容在第三張折疊卡「流年神煞」；流年以立春為界。
- 分享卡（客人審查第 6 項）：`lib/iching-shensha-share.ts` 後端組好內容（四柱神煞、本命卦、易經老師一句話、今年流年一句話），**不含出生日期、時辰與姓名**（測試會擋）；前端按「製作分享卡」才用畫布排成 1080×1350 圖，支援系統分享或下載，不組句。
- 洋蔥心理學層：`lib/iching-shensha-onion.ts`，每個神煞剝三層 殼→心→禮物；心理學名詞只掛已登記 A 級原始文獻（10 項），出處由程式從登記表讀出；來源登記 `C-ICHING-SHENSHA-ONION`，不診斷。

- 衍生鏈（本站自家一派「太極紫微易經派」，順序不可顛倒）：客戶填寫資料 → ①八字運算 → ②生成紫微斗數，四柱逐字核對（沿用三合一 `runZiweiLayer`＋`verifyFourPillars`）→ ③有邏輯地衍生特星神煞 → ④易經（沿用三合一 `runIChingLayer` 起卦，每一個命中的神煞都逐項延伸進解盤）→ 前端只顯示。對不上就停在核對關，不自動改任一套。
- 第④層：`lib/iching-shensha-iching.ts`，來源登記 `docs/技能戰鬥檔案/易經/易經技能檔.md`〈十四之四〉的 `C-ICHING-SHENSHA`（閘門算狀態，不手填）。導師解盤話術：`lib/iching-shensha-teacher-readings.ts`，22 個神煞各有本派話術（本意→意境→柱位→落地），例：外桃花＝牆外的好人緣（異性緣、外面的貴人）。這是本派自撰，不是古籍原文，卡片照實標「僅作自我反思參考」；凶煞只講提醒與轉化（殼與禮物），禁止「必定、註定、大凶、血光」等字（測試會擋）。
- 老師解盤「字有字的意境」：取姓名學字庫字義（`lib/iching-shensha-char-imagery.ts`＋`data/iching-shensha-char-imagery.json`，由 `scripts/build-iching-shensha-char-imagery.mjs` 抽出）。教育部辭典 CC BY-ND：只挑義項、原文照引、標出處，不改字；找不到合適義項只寫五行。
- 取法與標準答案：`references/參考命盤取法.md`（紙本命盤 1974-06-28 18:00 男，17 項逐柱）。
- **後端只負責運算，前端只負責顯示，前端禁止生成**（業主定案 2026-09-27）：卡片上每一句話（話術、字義說明、爻位、來源說明）都由後端產出，前端只照印；守門 `tests/dual-chart-iching-shensha-output.test.cjs` 掃卡片前端程式碼，含「，。；」的中文句子一律擋下。
- 後端運算、前端只顯示：`lib/dual-chart-iching-shensha.ts`（運算）→ `lib/dual-chart-iching-shensha-card.ts`（卡片檢視）→ `app/dual-chart/BaziChart.tsx` 的 `IchingShenShaCard`（只照印）。
- 只動這張卡：八字核心、紫微、共用元件與其他卡片一律不動。
- 無原典頁碼的項目標＊、來源狀態維持 `PENDING_POOL`，不得寫成已通過交叉比對。
- 守門：`tests/dual-chart-iching-shensha-extension.test.ts`、`tests/dual-chart-iching-shensha-output.test.cjs`、`npm run check:dual-chart-iching-shensha-display`、`npm run test:iching-shensha-live-api`。

### 鬼魅老師分身（易經神煞的對立面 ── 同一後端、雙分工）

**目前封印中（業主定案 2026-09-28，暫不對外開放）**：`lib/iching-shensha-ghost.ts` 的 `GHOST_SEALED = true`——後端只送卡頭（名稱、年齡標示、摘要、封印說明），話術本文不出後端；前端貼現有封印符 `SharedElementSealPaper`、點不開。**解封＝改成 false**；要微調話術時先解封，改好再決定是否封回。測試以 `calculateDualChart(input, { revealSealedGhost: true })` 照常核對後端話術。

- 同一條後端（八字→紫微→特星神煞→易經），只換說法：`lib/iching-shensha-ghost.ts` → `specialStars.ghost` → 前端 `IchingShenShaGhostSection` 只照印。
- 兩張老師卡（易經老師、鬼魅老師）在四柱神煞表下方折疊點閱；四柱神煞表本身不可折疊（健康檢查會擋）。
- 人設後端資料：`lib/ghost-teacher-persona.ts`（來歷、歷劫四段 逆天→天罰→贖罪→涅槃、座右銘「心不死，道不生」）——只在後端運算、不送前端；前端只顯示話術（開壇一句底氣、收壇回扣座右銘）。
- 人設：`鬼魅老師人設.md`——學過茅山最高等級、泰國黑白兩派最強法術；曾作惡多端、改邪歸正、專行正義，史上最強鬼魅老師；只看、只解、只破，不下；破解不耽誤求助（真有人傷害你：先找信任的人、找專業、必要時報警）；不教不做降頭、情降、借運，不賣陰牌、古曼童，不講屍油、陰料、控靈的做法（測試會擋）。
- 茅山參考：〈認識茅山傳承〉（業主提供，D 級，只存摘要與出處）；泰國黑衣阿贊與降頭（業主提供，D 級，只存概念摘要）。茅山正統不以恐嚇立教：不說會出事、不說附身、不賣符咒、不作驅邪法事或預言。

## 推送閘：編不過就不准上正式站

`git push` 會先跑 **編譯 ＋ 七支守門測試**，任何一項沒過就擋下來。
推上 origin/main 等於 Vercel 部署，等於正式站，所以守在出口。

```bash
npm run hooks:install     # 換機器或重新 clone 之後要跑一次
SKIP_PUSH_GATE=1 git push # 真的要跳過（只推文件、或正在救火）
```

**閘門的來源在 `scripts/hooks/`，不是 `.git/hooks/`**——後者不在版控裡，
重新 clone 就消失。改閘門要改 `scripts/hooks/` 再 `npm run hooks:install`。

為什麼編譯排第一：2026-09-06 有一次紅 build 被推上 main
（`beast-battle-fx` 匯出 `chargeVideoFor`，但 `beast-skill-archive` 沒有那個函式）。
**當時的推送閘只跑測試、不編譯，所以擋不下來**——
測試全過、專案卻編不起來，是完全可能的。

## 命盤架構鐵律：八字為核心，紫微為第二輪

順序固定：**先算八字命盤 → 再跑紫微斗數**。一切以八字命盤為主。

任何模組需要年、月、日、時四柱，一律呼叫 `lib/bazi/engine.ts` 的 `createBaziCore()`。
**禁止任何卡片自己再實作一套四柱推算。**

判準素材（專業命理師客訴後永久鎖定，見 `tests/bazi-core.test.ts`）：

```
1974-07-02 03:30 女 → 甲寅／庚午／甲辰／丙寅
  月柱＝庚午：小暑(7/7)前仍屬午月，甲年五虎遁，不是辛未
對照組 1974-07-08 → 辛未（小暑後）
```

完整制度見 `docs/three-core-cross-validation-skill.md`（三核心交叉技能）。

三層順序：**八字命盤 → 紫微斗數 → 易經卜卦 → 前端只顯示**。
易經層負責產出話術交給前端，前端不得自己編結論、自己算數字。

**立下這種鐵律時，必須同時生出一支 CI 測試**——沒有測試的鐵律等於沒有鐵律。
以 `npm run test:three-core` 守住：兩張卡的四柱必須一致，
且紫微卡回應內的 `meta.dayPillar` 與 `ziweiSanFang.bazi.day` 不得矛盾。

## 測試檔案命名與副檔名鐵律

- **含 JSX/TSX 元素之測試**：凡測試檔案中含有 React 元件渲染或 JSX 標籤語法（如 `<Component />`、`render(<Component />)`），副檔名**一律強制使用 `.test.tsx`**（例如 `GhostAsuraHomeEntry.test.tsx`、`GhostAsuraHomeEntry.a11y.test.tsx`、`GhostAsuraHomeEntry.integration.test.tsx`）。
- **純邏輯與無 JSX 之測試**：純邏輯、演算法、API 呼叫或無 React 標籤渲染之測試，副檔名使用 `.test.ts`。
- **嚴禁在 `.test.ts` 內書寫 JSX**：TypeScript Lexer/Parser 在 `.ts` 模式下無法解析 JSX，會引發 TS1005 `'>' expected` 與 TS1161 語法層級錯誤，破壞全域型別檢查與語法分析。

## 後端運算、前端只顯示（2026-10-23 backend-only，業主確認）

> Backend owns all computation; frontend is display-only; no AI-generated or placeholder content.

1. **後端負責所有運算**，包含十二宮解盤邏輯與來源查詢（出處、條文、連結）。Backend owns all computation, including 12-palace reading logic and source lookup.
2. **前端只負責顯示**：字型、版面、視覺。不做任何運算、排盤、挑句或內容生成。Frontend is display-only (fonts, layout, visuals); no computation or content generation.
3. **不得顯示 AI 生成或空白佔位內容**；每個顯示值都必須來自後端真實運算結果。後端無結果時，顯示明確的中文狀態（如「暫時無法取得」），不得以假內容、預設文案或 fallback 文字頂替。Every displayed value must come from a real backend result; when none exists, show an explicit Chinese status such as 「暫時無法取得」, never fake/fallback copy.

- 適用於所有人與 AI 代理的後續工作；完整規則見 `.cursor/rules/backend-owns-computation.mdc`。
- 本規則不授權修改既有凍結卡片；既有違規由業主指定範圍後才修正（見上方「全卡片功能凍結」）。

## 全面禁止 AI 生成（2026-10-23 backend-only，業主確認，永久）

> AI generation is banned project-wide, permanently, for every component and every future feature.

1. 全專案、所有元件與日後所有新功能，**永久禁止 AI 生成內容**（不得呼叫任何 AI／LLM 產生顯示文字）。
2. 所有內容一律採「阿修羅方法」產出：以專案既有技能檔為權威來源 → 後端依實際命盤／輸入運算 → 前端只負責顯示。All content follows the 阿修羅 method: project skill files as authority, backend-computed from the actual chart/input, frontend display-only.
3. 技能檔沒有對應內容時，顯示明確的中文狀態（如「暫時無法取得」），**不得**以 AI 文字或佔位文字頂替。Where no skill-file content exists, show an explicit Chinese status, never AI or placeholder text.

### 🔒 鎖定規則：後端五種方式（不得增減或改名）（2026-10-23 five-methods，業主定義）

後端計算只有以下五種方式，名稱固定、順序固定：
1. 八字命盤（填入出生資料）— 專屬技能檔 `docs/技能戰鬥檔案/八字/八字.json`（另 `來源登記.json`）
2. 紫微斗數命盤 — 專屬技能檔 `docs/技能戰鬥檔案/紫微斗數/紫微斗數.json`（另 `來源登記.json`）
3. 易經姓名學 — 專屬技能檔 `docs/技能戰鬥檔案/姓名學/姓名學.json`
4. 易經卜卦 — 專屬技能檔 `docs/技能戰鬥檔案/易經/易經技能檔.md`（對手智能、來源登記、梅花年月日時原典算例都在〈十四〉機器可讀區塊；網頁與後端讀生成檔 `data/iching-skill-file.generated.json`）
5. 鬼滅阿修羅 — 專屬技能檔 `docs/技能戰鬥檔案/鬼魅阿修羅/`（`SKILL_LOCK.md`、`權威來源/`）

每種方式各有自己的技能檔；五種方式可整合、互相交叉驗證，但每一筆輸出都必須追溯到這五種方式之一；永久禁止 AI 生成內容。本規則取代任何先前「四種方式」的說法。LOCKED: backend has exactly these five methods; every output must trace to one of them; no AI generation.

🔒 用語定義：當業主說「阿修羅」或「技能檔案阿修羅」，一律指五種方式（1) 八字命盤 2) 紫微斗數命盤 3) 易經姓名學 4) 易經卜卦 5) 鬼滅阿修羅）融合、交叉對照作為產生話術的後端；阿修羅技能檔（docs/技能戰鬥檔案/鬼魅阿修羅/SKILL_LOCK.md L335-345）是前端，以五種為後援來源。適用於所有未來要求。永久禁止 AI 生成。（2026-10-23 asura-term）
