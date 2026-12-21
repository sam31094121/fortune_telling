> 來源：共用技能庫 `skill-1789479988536` 與 `skill-1789480057995`，2026-12-19 合併遷移，原文未改。
> 六十四卦、四百五十段古籍、解卦閘門、歷史故事、`/numerology` 與阿修羅話術的易經來源，一律改讀 [`iching-bagua.md`](iching-bagua.md)。本檔只保留易經老師、梅花與三核心流程。
> **阿修羅技能體系升級（2026-12-21 業主確認）**：阿修羅技能體系已升級。《易經八卦》（四百五十段古籍來源＋防幻覺把關）正式納入阿修羅技能標準。未來阿修羅話術一律由「八字＋紫微斗數＋具備古籍來源的新版易經」三合一綜合生成；舊版無來源現代解卦話術徹底停用。唯一正文見 [`docs/skills/iching-bagua.md`](iching-bagua.md)，本檔不複製該正文。

# 第一部分：《易經》（原 `skill-1789479988536`）

## Command
User says **《易經》**、**易經**、**易經變聰明**、**易經老師**、梅花易數 → run this skill.
All **new** 易經-related files from now on belong in this skill’s `易經/` folder (the standing 「易經」檔案). Do not scatter them.

## Orthodox order (never reverse, never fake Layer 1)
1. Layer 1 = existing **八字 + 紫微** engines only. 不作假。
2. Approved **心理學洋蔥** (academic terms, no medical diagnosis).
3. **正統交叉比對** (`three-in-one`) must PASS.
4. Then **《易經》**: hexagram from birth (梅花), teachers, narrative. 易經不得改四柱、不得自行安星。

## 「易經」檔案（新人檔一律進這裡）
Working corpus lives next to this skill as `易經/` (copies also under `iching-corpus/` if needed for QA).

| Role | Typical source |
|------|----------------|
| Hexagram from birth | `iching-engine` (`castHexagramFromBirth`) |
| Psychology onion | `iching-psychology` |
| Three-in-one gate | `three-in-one` / `three-core-engine` |
| Teachers | STRUCTURE＝易經老師、LIFE＝危機、NARRATIVE＝鬼魅 |
| UI | `BaziTeacherModes` / insight teacher-analysis |
| API | `google-reading` / `horror-reading` / `teacher-analysis` |
| Run notes | health-check probes → append to `易經/學習.md` |

## Invoke teachers correctly
- `palaceId` = **LIFE** (not `MING`)
- 時辰 **exact**；unknown 不代填
- `ziwei-debug` needs `debugZiwei=1`
- Teachers only read verified `PalaceAnalysisContext`
- Missing chart → refuse; never invent
- Live `local-fallback` must be labeled

## 變聰明（不造假）
1. Same birth → same hexagram forever.
2. After three-in-one PASS, teachers cite palace evidence (no generic templates).
3. Missing params → 人話引導.
4. Each real probe/playtest appends to `易經/學習.md` (大數據＝實跑紀錄).
5. Keep service up on local-fallback; score 服務 honestly.

## Related
- 米其林精神
- 右側螢幕連結健康檢查
- 命理客戶逐步審查

---

# 第二部分：《易經》（來源治理版・指令別名：易經，原 `skill-1789480057995`）

> **以後指令「易經」＝本技能檔。** 不是抓越多越聰明，而是來源夠權威、授權清楚、能交叉驗證，才准進核心。

## 太極核心假設（系統形狀）

1. **外殼＝空心太極**：儀式／UI／老師話術層，包住核心，本身不算「學進核心」。
2. **內核＝四角形四維空間**：四邊對應可運算的四維軸（見下），空心太極把它包裹起來。
3. **動力＝強大且過閘的大數據**：只在四維核心內運算；未過閘資料只能進「待驗證資料池」，禁止污染 CORE。

### 四維軸（四角形四邊）

| 維 | 名稱 | 運算意義 |
|----|------|----------|
| D1 | 時間軸 | 生辰／時辰／動爻時刻；梅花易數種子 |
| D2 | 空間軸 | 上下卦結構、宮位／場域、版本底本空間 |
| D3 | 關係軸 | 五行生剋、三合一交叉、多來源共識／衝突 |
| D4 | 敘事軸 | 格局名、洋蔥層、老師分身話術（不改卦算） |

多重宇宙＝同一輸入在授權來源網路上的**可驗證多版本**；衝突要留下差異，不可靜默選邊。

## 工程管線（鎖死順序）

```
八字真實排盤 → 紫微真實排盤 → 洋蔥核對 → 三合一 PASSED
  → 易經來源閘門 → 多來源交叉 → 授權檢查 → 一致性評分
  → 才進《易經》CORE_KNOWLEDGE
```

缺任一關：停在待驗證池或拒送；**永不倒序**。

## SOURCE_PERMISSION_GATE（硬閘門）

每一筆來源必須記錄：

`source_id` · 作者／機構 · 原始網址或出版資訊 · 資料類型 · 原典／註疏／研究／二手 · 是否可引用 · 是否可重製 · 是否可大量擷取 · 是否允許自動化抓取 · 是否可納入訓練 · 授權條款 · 存取日期 · 版本／底本 · 信任等級 A/B/C/D

**公開網站 ≠ 可大量抓取。** 可人工查證／比對／引用；中國哲學書電子化計劃等有自動下載限制者，禁止當自動大量擷取源。

## 來源 5 級

1. **A 原典／可靠底本**：《周易》《易傳》《周易正義》《周易本義》；可追溯武英殿／阮元十三經注疏／四庫全書等交叉底本。
2. **A 國際研究型圖書館／書目**：哈佛燕京、WorldCat 等——核對版本、年代、館藏存在性。
3. **B 大學出版社／正式學術**：詮釋與歷史研究層；**不可取代原典**。
4. **C 公開數位文本／二級整理**：輔助比字比版；不可單獨定核心規則。
5. **D 以下**：論壇／部落格／短影音／自媒體／無出處——只能候選區，禁止直餵 CORE。

## 權威來源網路（非單一大數據庫）

同一判定至少：

- 1 個原典來源
- 1 個可靠古籍版本／注疏
- 1 個國際學術或研究型圖書館來源

三邊一致 → `VERIFIED`
兩邊一致、一邊不同 → `CONFLICT`（必留：衝突版本、差異文字、版本年代、來源權重、採用理由；系統不可自己亂選）

## 資料不可污染核心

```
RAW_SOURCE → LICENSE_CHECK → AUTHORITY_CHECK → VERSION_CHECK
  → CROSS_REFERENCE → CONSENSUS_SCORE → HUMAN/ENGINE_RULE → CORE_KNOWLEDGE
```

**通過標準（全過才學進核心）**

| 項 | 門檻 |
|----|------|
| 授權狀態 | PASS |
| 來源可信度 | ≥ 90 |
| 交叉來源數 | ≥ 3 |
| 原典來源 | ≥ 1 |
| 版本可追溯 | PASS |
| 重大衝突 | 0 |

任一未過 → **待驗證資料池** only。

## 既有可運算語料（本機已收回）

命理專案：`docs/iching-skill-manual.md`、`lib/iching-engine.ts`、`lib/iching-psychology.ts`、`lib/iching-numbers.ts`、`data/iching-hexagrams.json`（64）、`data/iching-number-map.json`
Box：`/workspace/iching-corpus/`
工程骨架：`lib/iching-governance/`（來源閘門＋共識評分）

**誠實邊界**：未在環境找到完整「77 份易經檔」實體包時，不得假裝已改那 77 份；只對現有可操作檔案嵌閘門，77 份出現後再批次接入。

## 鐵律（算得準）

1. 同輸入同卦（決定性）；產品解讀禁用隨機。
2. 前端只說「易經」／易經卜卦。
3. 共感／鬼魅層必須用同一顆卦。
4. 卦名＋格局名：提示詞 → schema → **程式後置補齊**。
5. 心理學真學術詞；不做醫療診斷。

## 啟動時動作

1. 宣告：本回合＝《易經》來源治理版。
2. 確認 Layer1／三合一狀態；未 PASSED 不進易經老師。
3. 新知識先跑 SOURCE_PERMISSION_GATE；不過不入 CORE。
4. 運算結果標 `VERIFIED` / `CONFLICT` / `PENDING_POOL`。
5. 用繁中回報：過閘數、拒收原因、四維軸各自產出、下一步可學進核心的候選。
