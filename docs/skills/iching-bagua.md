# 《易經八卦》技能檔

本檔是命理專案《易經八卦》的**唯一正文**。`AGENTS.md`、`CLAUDE.md` 只指向總索引 [`docs/skills/README.md`](README.md)，不複製本檔。禁止把本檔正文再抄到 `.cursor/skills/`、`.claude/skills/`、`.codex/skills/` 或其他資料夾。

本檔只記錄倉庫裡已核對過的路徑、函式、指令與數字。未親眼核對的內容不寫。本檔不改應用程式邏輯，也不把待核狀態升成 `VERIFIED`。

既有流程技能 [`iching-pipeline.md`](iching-pipeline.md) 仍負責「易經老師、梅花、三核心順序」。六十四卦、四百五十段古籍、解卦閘門、歷史故事、`/numerology` 入口，以及阿修羅話術的易經來源，一律以本檔為準。鎖定原檔 `docs/技能戰鬥檔案/易經/易經技能檔.md` 與生成檔 `data/iching-skill-file.generated.json` 留原位，本檔只引用、不搬移。

**阿修羅技能體系升級（2026-12-21）**：本檔已正式納入鬼魅阿修羅技能標準。`docs/skills/` 內阿修羅與三核心相關技能檔只加指向、不複製本檔正文。受保護鎖定檔 `SKILL_LOCK.md`、`技能清單.md` 本輪不改。

---

## 〇、醒目規則：阿修羅話術與全站易經解卦唯一來源

**2026-12-21 業主核定，未來一律遵守。**

1. **唯一標準**：未來包含「鬼魅阿修羅的話術」，以及站內所有需要易經解卦的功能，一律改用現行這套「全部都有古籍來源」的六十四卦／四百五十段，以及把關機制 `lib/iching-wikisource-source-gate.ts`。不得另寫無來源解卦，不得用邏輯推演代替古籍出處。
2. **舊版無來源話術已停用／封存**：過去僅憑邏輯推演、沒有真正古籍出處的舊版現代解卦話術，明確列為**已停用／封存**。未來不再使用、不再引用、不再作為阿修羅話術或任何新功能的參考來源。封存檔包括：
   - `lib/iching-modern-reading.ts`
   - `docs/技能戰鬥檔案/鬼魅阿修羅/易經現代解卦話術.json`
3. **本輪只寫規則、不改程式**：上述兩個封存檔目前仍留在倉庫。`lib/iching-daishi.ts` 仍匯入 `approvedModernReading`；`lib/asura/sourced-lines.ts` 仍跳過檔名 `易經現代解卦話術.json`。正式環境下，`tests/iching-reading-source-gate.test.ts` 與 `tests/iching-classical-reading.test.ts` 核對：未審定現代解說不得顯示，`modern` 為 `null`。話術 JSON 版本 `2026-12-10.1`，111 筆 `review` 皆為 `待逐段審定`。拆除接線須另案由業主指定範圍後才做。
4. **無來源就停**：`lib/iching-wikisource-source-gate.ts` 的缺來源訊息是 `暫時無法取得對應古籍來源，暫不提供解卦。` 沒有對應古籍來源時，顯示明確中文狀態，不得用舊話術、AI 文字或佔位句頂替。
5. **鬼魅阿修羅話術生成唯一管線**：以後凡是鬼魅阿修羅的話術，一律必須經過 **「八字＋紫微斗數＋具備古籍來源的新版易經（六十四卦／四百五十段）」三大核心綜合後**，再交由阿修羅生成話術；徹底停用過去沒有古籍來源、僅靠邏輯拼湊的舊話術。三核心整合入口沿用既有 `lib/three-in-one.ts` 的 `runThreeInOne()`，四柱唯一來源仍是 `lib/bazi/engine.ts`；易經層只准讀本節第 1 點的四百五十段古籍閘門。三大核心缺一不可，不得跳過八字或紫微直接出阿修羅話術。

---

## 一、適用情境與觸發條件

出現下列任一關鍵詞或路徑，必須先讀本檔：

- 關鍵詞：易經、八卦、六十四卦、爻辭、古籍來源、歷史故事、占卦、跨功能整合、阿修羅話術、鬼魅阿修羅話術、易經解卦、代筮、`/numerology`、`/yijing-history`
- 路徑：`lib/iching-wikisource-source-gate.ts`、`lib/iching-classical-reading.ts`、`lib/iching-classical-selection.ts`、`lib/iching-daishi.ts`、`lib/iching-engine.ts`、`data/iching-skill-file.generated.json`、`reports/iching/網路直抓來源-20261212.json`、`reports/iching/manual-scan-collations.json`、`docs/knowledge/yijing-history-story-v1.1.json`、`docs/knowledge/yijing-history-story-v1.1.md`、`app/numerology/`、`app/yijing-history/`、`components/iching/DaishiCard.tsx`、`components/yijing-history/`
- 封存路徑（只為辨識停用，不得再當來源）：`lib/iching-modern-reading.ts`、`docs/技能戰鬥檔案/鬼魅阿修羅/易經現代解卦話術.json`

口令「易經」仍須依 `CLAUDE.md` 帶出八字、紫微與鎖定原檔 `docs/技能戰鬥檔案/易經/易經技能檔.md`。本檔補上八卦古籍、解卦閘門與歷史頁，不取代三核心順序。

---

## 二、唯一權威古籍資料來源規範

### 2.1 四百五十段與固定抄本

段號規則與 `lib/iching-wikisource-source-gate.ts` 的 `expectedClassicalPassageIds()` 相同：文王卦序 1–64，每卦 `卦序-0` 為卦辭、`卦序-1` 至 `卦序-6` 為六爻，另加乾用九 `1-7`、坤用六 `2-7`。合計 **450** 段。

已核對事實：

| 項目 | 現況 |
|---|---|
| 直抓 sidecar | `reports/iching/網路直抓來源-20261212.json` |
| 版本 | 文淵閣四庫全書本《周易注疏》（魏王弼注、唐孔穎達疏），zh.wikisource 轉錄 |
| 統計 | 總段數 450、直抓成功 450、未抓到 0、缺注 33、缺疏 0 |
| 技能檔生成區塊 | `data/iching-skill-file.generated.json` 的 `classicalCollation.網路直抓.段數` 為 450 |
| 閘門覆蓋 | `classicalWikisourceCoverage()` 要求每段有 `url`、非空 `經`、非空 `疏` |
| 固定抄本對齊 | `readClassicalPassages()` 以 `requireClassicalPassageSource(\`${number}-${index}\`)` 取四庫全書本經注疏；缺段即丟出缺來源錯誤 |
| 先前漏抓已補 | `4-0`、`9-6`、`28-0`、`49-0` |
| 先前暫緩已補 | 大有 `14-0`～`14-6`、謙 `15-0`～`15-6` |

`tests/iching-wikisource-450.test.cjs` 核對：450 段齊全、技能檔經／注欄與 sidecar 一致、經欄不得混入「象曰／彖曰／文言曰」、缺注必須寫明原因含「未見王注」。

錄文原則：經／注／疏逐字取自公開頁，只移除 HTML 標籤、換行與小字括號；未改寫、未補字。缺注或缺疏如實留空並記錄原因。

### 2.2 三十三段原書無王弼註

`tests/iching-wikisource-450.test.cjs` 固定缺王注 **33** 段。sidecar `統計.缺注` 亦為 33。這 33 段注欄留空，原因欄寫「四庫全書本與《周易正義》此段均未見王注」或測試所要求的「未見王注」。**不可硬編王注。**

33 段段號：

`1-0`、`1-6`、`5-0`、`8-0`、`10-0`、`11-0`、`12-0`、`13-0`、`15-0`、`16-0`、`17-0`、`18-0`、`19-0`、`22-0`、`23-0`、`24-0`、`25-0`、`26-0`、`27-0`、`31-0`、`33-0`、`34-0`、`35-0`、`36-0`、`38-0`、`41-0`、`42-0`、`58-0`、`59-0`、`60-0`、`61-0`、`63-0`、`64-0`

其中測試另外鎖住六段完整卦辭、注欄必須留空：`8-0`、`13-0`、`26-0`、`42-0`、`59-0`、`61-0`。

### 2.3 一百一十四段人工古書影本核對

`reports/iching/manual-scan-collations.json`：

- `scope`：影像逐段對讀紀錄；只覆蓋列出的段落，不推及整卦或全書。
- `edition`：四部備要・周易正義
- `pdfSha256`：`d65ede4a334a3e10e59ef0857c5207897078675644ee9572e4df02d5231cbbe3`
- `entries`：**114** 筆，狀態全部為 `VERIFIED`
- 這 114 筆是既有手工影像對讀紀錄，**必須保護，不得改寫、不得刪除、不得因網路直抓完成就重寫或升格其他段落。**

`scripts/iching-scan-audit.cjs` 規定：人工校記的 `transcriptionSha256`、`displaySha256` 必須與現行錄文一致；文字變動必須重新核對影像。未列入這 114 筆的段落，不得自稱全面影像校勘完成。`docs/技能戰鬥檔案/易經/易經技能檔.md` 登記項 `C-ZHOUYI-PASSAGES` 狀態為 `PENDING_POOL`，註記「450段已補維基文庫四庫全書本經注疏直抓；影像核定仍見校勘簿，未因此升格VERIFIED。」

### 2.4 九段待第二套清晰影本比對

同一校勘簿的 `unresolved` 共 **9** 段。原則：字形或版本差異須等第二套清晰影本比對，不得用語感、OCR 或通行本直接改字，也不得標完成。

| 段號 | 頁碼 | 現況摘要 |
|---|---|---|
| `1-2` | 35–36 | `PARTIAL_COLLATION`；其餘經注尚未標為全段核畢 |
| `1-4` | 37–38 | `PARTIAL_COLLATION`；仍需完成全段異文清點 |
| `63-6` | 345 | 王注「不巳」的巳字須再以補充影印本辨字 |
| `62-2` | 340 | 「巳過於初」的首字待較清晰的第二影像辨字 |
| `60-2` | 335 | 「初巳制法」的字形待第二影像對讀 |
| `59-4` | 333 | 「巳逾於險」待補充影像辨字 |
| `57-0` | 326–327 | 錄文「初四」與影像「初九」有版本差異，須第二版本對照 |
| `57-2` | 327–328 | 「神祗」與「神祇」字形待放大比對，未以 OCR 代替 |
| `56-0` | 323–324 | 尚需 323 頁起首及「而巳」字形對照 |

---

## 三、嚴格防幻覺把關機制

核心檔：`lib/iching-wikisource-source-gate.ts`。

運作原則：

1. **無來源絕不解卦。** `getClassicalPassageSource(id)` 在缺 `url`、空 `經` 或空 `疏` 時回 `null`。`requireClassicalPassageSource(id)` 與 `assertClassicalSourcesReady()` 在未齊 450 段時丟出 `暫時無法取得對應古籍來源，暫不提供解卦。`
2. **絕不自標 `VERIFIED`。** 來源狀態由 `lib/iching-source-gate.ts` 的 `evaluateClaim()` 計算。登記表不得手填 `VERIFIED`。通過標準見該檔 `GATE_THRESHOLDS`：授權 PASS、可信度 ≥ 90、交叉來源 ≥ 3、原典 ≥ 1、版本可追溯、重大衝突 0。未過只能留 `PENDING_POOL` 或如實記 `CONFLICT`。
3. **未審定現代白話不得在正式站顯示。** 舊閘門 `approvedModernReading()` 要求 `review === '已審定'`、有 `reviewedBy`、且 `reviewedVersion` 等於話術檔版本；否則正式環境回 `null`。`app/api/iching-daishi/route.ts` 只在 `NODE_ENV === 'development'` 且 host 為 localhost 時才把 `localPreview` 設為 true。依本章第〇節，這套舊現代話術已封存，新功能不得再走這條路。
4. **古籍閱讀只出有來源的經注。** `readClassicalPassages()` 在 `classicalSelection.readyForCustomerReading` 未完成，或 `readingMode` 不是 `SOURCED_CLASSICAL_TEXT` 時，丟出「古籍經注來源尚未完成核對，暫時無法取得。」它不接舊摘要、分數、LLM，也不按問題文字生成結論。
5. **取辭只決定讀哪一段。** `selectClassicalReferences()` 依《易學啟蒙通釋》決定本卦／變卦與卦辭／爻辭／用九用六，不生成卦義、不判個人事件吉凶。
6. **代筮先過閘再取辭。** `calculateDaishi()` 先 `assertClassicalSourcesReady()`，再 `readClassicalPassages()`，並對每段 `requireClassicalPassageSource()`。`app/numerology/page.tsx` 以 `export { default } from '@/components/iching/DaishiCard'` 掛載六次代筮卡。`DaishiCard.tsx` 在閱讀狀態不是 `SOURCED_CLASSICAL_TEXT` 時顯示「暫時無法取得一致的卦象與經注結果，請重新整理。」
7. **前端只顯示。** 後端算出卦象、取辭與來源；前端不得自編卦辭、不得補白話、不得把歷史故事寫成吉凶保證。

`lib/iching-source-gate.ts` 仍是全站「易經」二字的來源登記閘門，守門指令是 `npm run test:iching-sources`。檔名符合 `/iching|易經|red-luan|紅鸞/i` 且位於 `lib`、`data`、`docs` 的檔案，必須登記在易經來源登記表。本技能檔因此以 `PENDING_POOL` 補登記，不得手填 `VERIFIED`。

---

## 四、跨功能融會貫通引用規範

站內其他命理或遊戲功能若需引用易經六十四卦、卦象、經文或解讀：

1. 一律透過既有共用模組與資料閘門讀取，禁止私自複製卦表，禁止另寫無來源解卦文案。
2. 四百五十段經注疏只從 `lib/iching-wikisource-source-gate.ts` 與 `readClassicalPassages()` 讀。
3. 六爻代筮只走 `calculateDaishi()`／`GET|POST /api/iching-daishi`。
4. 生辰起卦沿用 `lib/iching-engine.ts`。經過三核心儀式的入口是 `castHexagramCertified()`；`castHexagramFromBirth()` 仍被既有呼叫端使用，時辰未知不得代填。新程式不得另寫一套起卦。
5. 卦名與爻象描述沿用 `describeHexagramLines()`。
6. 三核心整合入口是 `lib/three-core-engine.ts`；四柱唯一來源仍是 `lib/bazi/engine.ts`。易經層不得改四柱、不得自行安星。
7. 既有仍引用 `castHexagramFromBirth` 或 `data/iching-hexagrams.json` 的模組，例如 `lib/red-luan-iching-reading.ts`、`lib/insight-engine.ts`、`lib/zodiac-engine.ts`、`lib/iching-psychology.ts`、`lib/result-english/hexagram.ts`、`lib/server/asura-three-core-voice.ts`，屬既有接線。新功能或改寫阿修羅話術時，解卦正文必須回到第〇節的四百五十段古籍閘門；不得把舊現代話術或無出處卦表當新來源。
8. 找不到共用結果時，顯示「暫時無法取得」或閘門原文，不得用預設斷語頂替。
9. 鬼魅阿修羅話術選句器 `lib/asura/sourced-lines.ts` 找不到原句時回 `暫時無法取得`。未來阿修羅易經話術不得再從封存的現代解卦 JSON 取材。

---

## 五、《易經》完整真實歷史故事 V1.1 與 `/numerology` 入口

### 5.1 歷史故事

- 閱讀頁：`app/yijing-history/page.tsx`，路由 `/yijing-history`
- 只讀 `docs/knowledge/yijing-history-story-v1.1.json`
- 對照閱讀稿：`docs/knowledge/yijing-history-story-v1.1.md`
- 呈現元件：`components/yijing-history/YijingHistoryReader.tsx`
- 版本：`V1.1`；8 卷、22 節點、28 筆來源；時間跨度「約 9,000 年」
- 原則：不腦補；以 A／B／C／D 區分證據；不提供占卜保證
- 頁面說明寫明：本頁只呈現已查證歷史知識，不提供占卜保證
- 閱讀器含「返回易經八卦」「回到章節選單」；樣式要求觸控高度至少 44px、部分字級 14px
- 守門：`node tests/yijing-history-page.test.cjs` 核對只讀 V1.1 JSON、入口在易經頁外層、`DaishiCard.tsx` 不含 `yijing-history`、閱讀器不含 `openai`／`generateText`／`Math.random`

維護時只更新已查證的歷史知識檔與閱讀頁外層。不得把歷史故事寫成解卦結論，不得在歷史頁產生吉凶保證。

### 5.2 `/numerology` 入口

- 首頁入口文字為「易經八卦」，連到 `/numerology`
- `app/numerology/page.tsx` 目前重新匯出 `DaishiCard`
- `app/numerology/layout.tsx` 在原卡片外層掛 `YijingHistoryEntry`、`ClassicalSourceCitation` 與 `BirthdayMagicSquareShell`
- `components/yijing-history/YijingHistoryEntry.tsx` 連到 `/yijing-history`，註解寫明不改 `DaishiCard` 既有文案與邏輯
- `components/iching/ClassicalSourceCitation.tsx` 只照印 `GET /api/iching-classical-citation` 的閘門欄位；缺王注如實顯示原因，不自標 `VERIFIED`
- **不可改 `components/iching/DaishiCard.tsx` 的文字或邏輯。** 歷史入口與古籍出典只放在 layout 外層
- 手機驗收以 **390×844** 為優先：無水平溢位、入口可點、歷史頁章節按鈕不遮內文。先前歷史頁驗收亦使用此尺寸
- `tests/iching-scan-audit.test.cjs` 與 `tests/numerology-request-lifecycle.test.cjs` 都要求 `/numerology` 掛載 `DaishiCard`，且卡片不得再走舊數字評分 `/api/number-fortune`

---

## 六、驗收與必跑測試清單

下列指令都實際存在於倉庫。`package.json` 有腳本的用 `npm run`；沒有腳本的直接用 `node` 跑 `tests/` 內檔案。

### 6.1 `package.json` 已有腳本

| 指令 | 作用 |
|---|---|
| `npm run test:iching-sources` | 易經／紫微／八字來源閘門；含「名稱符合的檔案一個都不能漏登記」 |
| `npm run test:iching-skill-file` | 易經技能檔機器可讀區塊與生成檔一致 |
| `npm run gen:iching-skill-file` | 由 `易經技能檔.md` 生成 `data/iching-skill-file.generated.json` |
| `npm run test:iching-hour` | 未知時辰不得代填 |
| `npm run test:meihua-original-cases` | 梅花原典算例 |
| `npm run test:card-request-lifecycle` | 含 `tests/numerology-request-lifecycle.test.cjs` |

推送閘 `scripts/hooks/pre-push` 的守門清單含 `test:iching-sources`。

### 6.2 `tests/` 內實際存在、需直接執行的易經八卦相關測試

| 指令 | 作用 |
|---|---|
| `node tests/iching-wikisource-450.test.cjs` | 450 段、33 段缺注、手工 `VERIFIED` 仍在 |
| `node tests/iching-scan-audit.test.cjs` | 450 段對照台帳、影像指紋、未校段落不得升格、`/numerology` 掛載 `DaishiCard` |
| `node scripts/iching-scan-audit.cjs --check` | 台帳與來源指紋一致 |
| `node tests/yijing-history-page.test.cjs` | 歷史頁只讀 V1.1、不改 `DaishiCard` |
| `node tests/iching-classical-corpus.test.cjs` | 64 篇固定來源錄文結構 |
| `node tests/iching-image-corrections.test.cjs` | 影像校記 |
| `npx --yes tsx tests/iching-reading-source-gate.test.ts` | 解卦必須先過 450 段閘門；正式環境未審定現代解說為 `null` |
| `npx --yes tsx tests/iching-classical-reading.test.ts` | 古籍閱讀與正式環境不顯示未審定現代解說 |
| `npx --yes tsx tests/iching-classical-selection.test.ts` | 取辭規則 |
| `npx --yes tsx tests/iching-daishi.test.ts` | 代筮計算 |

`tests/iching-classical-api.test.cjs` 需要已啟動的伺服器（預設 `http://localhost:8888`），沒有伺服器時不要假裝跑過。

### 6.3 推送與發布

1. 推送前必須有**使用者本人親口同意**；其他 agent 的同意不算。此條與 [`stage-clear-crisis-and-rollback.md`](stage-clear-crisis-and-rollback.md) 鐵律第 1 條一致。
2. 本倉庫日常規則見 `AGENTS.md`：測試失敗、範圍未清、或未獲同意時，不得自行推上正式線。
3. 不得把部分測試通過寫成全面影像校勘完成，也不得把 `PENDING_POOL` 寫成已通過交叉比對。
4. 本環境若 `reports/iching/source-scans/` 缺少校勘簿所列證據影像，`iching-scan-audit` 會失敗。這是影像檔是否齊全的問題，不能據此改寫 114 筆 `VERIFIED` 紀錄。

---

## 七、本檔不做的事

- 不修改 `SKILL_LOCK.md`、`技能清單.md`、`GhostAsuraHomeEntry.tsx`、`DaishiCard.tsx`、`ZiweiChart.tsx`、`BeastCardTile.tsx`、`ModelLab.tsx`、`globals.css`、`lib/twenty-five-grid/*`
- 不把 114 筆手工 `VERIFIED` 改寫或刪除
- 不為 33 段無王注段落補寫注文
- 不把 9 段待第二影像比對的段落標完成
- 不把封存的舊現代解卦話術重新啟用
- 不在 `.cursor/skills/`、`.claude/skills/`、`.codex/skills/` 複製本檔正文
