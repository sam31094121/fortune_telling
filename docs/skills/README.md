# 命理專案技能檔總索引（唯一正文入口）

本資料夾是全倉庫技能規則的總索引。`AGENTS.md` 與 `CLAUDE.md` 兩個入口都只指向本檔，不複製正文。

## 防散落鐵律
1. 未來新增專案技能，一律只寫在 `docs/skills/`，並登記於本表。
2. 不再於 `.codex/skills/`、`docs/` 根目錄或其他資料夾複製第二份規則正文。
3. `.codex/skills/*/SKILL.md` 只保留觸發用 frontmatter 與薄指標。
4. 被程式、測試、腳本或鎖定檔引用的舊路徑，保留原位置與原內容；本表註明它因測試／鎖定留原位，以及對應的 `docs/skills/` 檔或說明。
5. 專案既有規則（`AGENTS.md` 凍結與鎖定、`docs/技能戰鬥檔案/`）仍然有效。兩者衝突時，以業主最新親口指示與較新的業主核定版本為準，並回報差異。

## 一、`docs/skills/` 正文
| 檔案 | 觸發情境／關鍵詞 | 負責 | 備註 |
|---|---|---|---|
| [shensha-core.md](shensha-core.md) | 四柱神煞、LOCKED_STANDARD | 命理工程師 | 並先看 `docs/技能戰鬥檔案/八字/shensha-rule-integrity/` |
| [ziwei-twelve-gods.md](ziwei-twelve-gods.md) | 紫微長生十二神、博士十二神 | 命理工程師 | 三核心第二層；阿修羅話術須連同易經八卦見 [iching-bagua.md](iching-bagua.md) |
| [iching-pipeline.md](iching-pipeline.md) | 《易經》、易經老師、梅花 | 命理工程師 | 並先看鎖定原檔 `docs/技能戰鬥檔案/易經/易經技能檔.md`；阿修羅話術易經標準見 [iching-bagua.md](iching-bagua.md) |
| [iching-bagua.md](iching-bagua.md) | 易經、八卦、六十四卦、爻辭、古籍來源、歷史故事、占卦、跨功能整合、阿修羅話術、鬼魅阿修羅話術、易經解卦、`/numerology`、`/yijing-history` | 命理工程師 | 《易經八卦》唯一正文，已納入阿修羅技能標準。阿修羅話術須經八字＋紫微＋四百五十段古籍易經三大核心後才生成；舊現代解卦話術已停用封存。鎖定原檔仍看 `易經技能檔.md` |
| [three-core-cross-validation.md](three-core-cross-validation.md) | 三合一、八字→紫微→易經 | 命理工程師 | 舊路徑 `docs/three-core-cross-validation-skill.md` 已改薄指標；阿修羅話術的三合一易經層見 [iching-bagua.md](iching-bagua.md) |
| [beast-cards-retouch-and-taiji-transition.md](beast-cards-retouch-and-taiji-transition.md) | 56 張神獸卡修圖、太極 24 段、切換佔位 | 命理工程師2號 | |
| [bead-battle-cards.md](bead-battle-cards.md) | 寶珠戰鬥、阿修羅死亡動畫 | 命理工程師2號 | 第 5 章寫「尚未實作」，現況以 `components/battlefield/asura-death/` 為準；阿修羅話術標準見 [iching-bagua.md](iching-bagua.md) |
| [asura-cards-and-retouch.md](asura-cards-and-retouch.md) | 阿修羅卡文案、修圖、現在音效 | 命理工程師2號 | 阿修羅技能體系已升級；話術與易經八卦標準見 [iching-bagua.md](iching-bagua.md) |
| [asura-audio-bgm.md](asura-audio-bgm.md) | 阿修羅配音、BGM | 命理工程師2號 | 阿修羅技能體系已升級；話術與易經八卦標準見 [iching-bagua.md](iching-bagua.md) |
| [stage-clear-crisis-and-rollback.md](stage-clear-crisis-and-rollback.md) | 過關、危機處理、正式站回滾 | 命理工程師2號 | 完整腳本 `過關技能檔.sh` 未收錄 |
| [five-locale-translation.md](five-locale-translation.md) | 五國在地化、zh-TW／zh-CN／en-US／ja-JP／ko-KR | 命理組共用／命理工程師 | 已併入 multilingual 獨有規則 |
| [multilingual-translation.md](multilingual-translation.md) | 多語閱讀、Google 翻譯串接、字幕 SRT | 命理組共用／命理工程師 | 舊路徑 `docs/技能戰鬥檔案/翻譯/multilingual-translation/SKILL.md` 已改薄指標 |
| [mobile-health-check.md](mobile-health-check.md) | 健康檢查、手機優先掃描 | 命理組共用 | 舊路徑 `.codex/skills/mobile-health-check/SKILL.md` 已改薄指標 |
| [precision-arrow-review.md](precision-arrow-review.md) | 螢幕箭頭指令、右側頁面對準 | 命理組共用 | 舊路徑 `.codex/skills/precision-arrow-review/SKILL.md` 已改薄指標 |
| [beast-six-second-production.md](beast-six-second-production.md) | 六秒戰鬥影片、互咬、細修 | 命理工程師2號 | 舊路徑 `.codex/skills/beast-six-second-production/SKILL.md` 已改薄指標 |
| [home-beast-entry-blending.md](home-beast-entry-blending.md) | 修圖技能檔案、首頁神獸入口、阿修羅修圖 | 命理工程師2號 | 鎖定原檔仍留 `.codex/skills/home-beast-entry-blending/SKILL.md`；阿修羅話術標準見 [iching-bagua.md](iching-bagua.md) |
| [beast-rage-fusion.md](beast-rage-fusion.md) | 暴怒合體 | 命理工程師2號 | 舊路徑 `docs/beast-rage-fusion-skill.md` 已改薄指標 |
| [beast-skill-adjudication.md](beast-skill-adjudication.md) | 戰鬥技能判決、stake-duel | 命理工程師2號 | 舊路徑 `docs/beast-skill-adjudication.md` 已改薄指標 |
| [beast-battle-skill-registration.md](beast-battle-skill-registration.md) | 六十隻神獸戰鬥技能登錄 | 命理工程師2號 | 舊路徑 `docs/beast-battle-skill-registration.md` 已改薄指標 |
| [counter-integrity.md](counter-integrity.md) | 瀏覽／按讚／回饋計數 | 命理組共用 | 舊路徑 `docs/技能戰鬥檔案/計數器/counter-integrity/SKILL.md` 已改薄指標 |

## 二、因測試／鎖定保留原位的權威檔
這些檔案被程式、測試、腳本或鎖定檔直接引用，**原路徑與原內容不改**。閱讀時以原檔為準；本表只做對照，不另造第二套運算規則。

| 原路徑 | 原因 | 對應 `docs/skills/` |
|---|---|---|
| `docs/beast-game-skill.md` | 多支測試直接讀取正文；`CLAUDE.md` 定為神獸卡唯一制度檔 | 寶珠／暴怒等已拆出的主題見上表；制度正文仍以本檔為準 |
| `.codex/skills/home-beast-entry-blending/SKILL.md` | `SKILL_LOCK.md` 引用 `#asura-retouch-integration` | [home-beast-entry-blending.md](home-beast-entry-blending.md) |
| `docs/技能戰鬥檔案/易經/易經技能檔.md` | 測試讀取機器可讀區塊與章節 | [iching-pipeline.md](iching-pipeline.md)、[iching-bagua.md](iching-bagua.md) |
| `docs/iching-skill-manual.md` | `data/iching-skill-file.generated.json` 與程式註解引用其章節 | [iching-pipeline.md](iching-pipeline.md)、[iching-bagua.md](iching-bagua.md) |
| `data/iching-skill-file.generated.json` | 網頁與後端讀取的易經生成檔；由 `npm run gen:iching-skill-file` 產生 | [iching-bagua.md](iching-bagua.md) |
| `reports/iching/網路直抓來源-20261212.json` | 四百五十段四庫全書本直抓 sidecar；測試直接讀取 | [iching-bagua.md](iching-bagua.md) |
| `reports/iching/manual-scan-collations.json` | 114 段手工影像 `VERIFIED` 與 9 段待第二影像比對 | [iching-bagua.md](iching-bagua.md) |
| `docs/knowledge/yijing-history-story-v1.1.json` | `/yijing-history` 只讀此歷史知識檔 | [iching-bagua.md](iching-bagua.md) |
| `lib/iching-modern-reading.ts`、`docs/技能戰鬥檔案/鬼魅阿修羅/易經現代解卦話術.json` | 舊版無來源現代解卦話術；已停用／封存，未來不再引用。原檔暫留，本輪不刪 | [iching-bagua.md](iching-bagua.md) |
| `docs/技能戰鬥檔案/八字/shensha-rule-integrity/SKILL.md` | 來源登記與程式註解引用行號／路徑 | [shensha-core.md](shensha-core.md) |
| `docs/技能戰鬥檔案/二十五宮格/TwentyFiveGridSkill.md` | `tests/twenty-five-grid.test.ts` 讀取正文 | 二十五宮格制度仍以原檔為準 |
| `docs/技能戰鬥檔案/鬼魅阿修羅/SKILL_LOCK.md` | 鎖定檔；測試核對其連結。本輪不改原檔 | [asura-cards-and-retouch.md](asura-cards-and-retouch.md)；阿修羅話術與易經八卦標準見 [iching-bagua.md](iching-bagua.md) |
| `docs/技能戰鬥檔案/鬼魅阿修羅/技能清單.md` | `tests/ghost-asura-skill-file.test.cjs` 讀取。本輪不改原檔 | 阿修羅技能清單仍以原檔為準；話術與易經八卦標準見 [iching-bagua.md](iching-bagua.md) |
| `docs/技能戰鬥檔案/鬼魅阿修羅/核心精神與話術.markdown` | 同上測試讀取章節結構 | 話術正文仍以原檔為準 |
| `docs/技能戰鬥檔案/鬼魅阿修羅/阿修羅脾氣系統.md` | `tests/red-luan-heartbeat.test.ts` 讀取 | 仍以原檔為準 |
| `docs/技能戰鬥檔案/鬼魅阿修羅/首頁箴言修圖規則.md` | `tests/home-motto-retouch.test.cjs` 指定為規則檔 | 仍以原檔為準 |
| `docs/技能戰鬥檔案/八字/八字.json`、`來源登記.json` | 八字正式檔與來源閘門測試讀取 | 資料檔，不是可搬走的敘事正文 |
| `docs/技能戰鬥檔案/紫微斗數/紫微斗數.json`、`來源登記.json`、`新人檔案.md` | 來源閘門測試讀取 | [ziwei-twelve-gods.md](ziwei-twelve-gods.md) 只覆蓋十二神 |
| `docs/技能戰鬥檔案/姓名學/姓名學.json` | 姓名學測試讀取 | 正式資料仍以原檔為準 |
| `docs/技能戰鬥檔案/西方生命密碼/` | 來源登記與主數解說被測試讀取 | 限定擴充，不併入五種方式 |
| `docs/技能戰鬥檔案/九宮格靈動數字/九宮格靈動數字.json` | 九宮格測試讀取 | 正式資料仍以原檔為準 |

## 三、`docs/技能戰鬥檔案/` 其餘有效技能與資料
下列檔案本輪不搬、不刪。它們是導讀、規格、話術、來源或產出資料；總索引只登記位置。

| 路徑 | 類型 | 說明 |
|---|---|---|
| `docs/技能戰鬥檔案/README.md` | 資料夾導讀 | 頂部已加導流至本總索引 |
| `docs/技能戰鬥檔案/八字/新人檔案.md` 及公式／對照／修復紀錄 | 八字導讀與查核 | 運算仍以 `八字.json` 與既有後端為準 |
| `docs/技能戰鬥檔案/八字/shensha-rule-integrity/references/` | 神煞參考 | 含參考命盤取法、參考審核 |
| `docs/技能戰鬥檔案/紫微斗數/話術強化.md` | 紫微話術 | 排盤仍以正式檔為準 |
| `docs/技能戰鬥檔案/易經神煞/` | 《易經神煞》導讀與對照 | 含新人檔案、常用神煞對照、參考原文 |
| `docs/技能戰鬥檔案/神煞異君/` | 鬼魅老師人設與參考摘要 | 封印規則見既有入口檔 |
| `docs/技能戰鬥檔案/姓名學/新人檔案.md` | 姓名學導讀 | |
| `docs/技能戰鬥檔案/九宮格靈動數字/新人檔案.md` 與參考素材 | 九宮格導讀 | 素材為待驗證參考 |
| `docs/技能戰鬥檔案/西方生命密碼/新人檔案.md` | 西方生命密碼導讀 | |
| `docs/技能戰鬥檔案/二十五宮格/待核准清單.md` | 二十五宮格待核 | 測試讀取，留原位 |
| `docs/技能戰鬥檔案/翻譯/整頁翻譯驗收.md`、`翻譯分工.md`、`開源翻譯來源.md` | 翻譯配套 | 正文見 multilingual／five-locale |
| `docs/技能戰鬥檔案/計數器/counter-integrity/` | 計數技能目錄 | 正文已在 [counter-integrity.md](counter-integrity.md) |
| `docs/技能戰鬥檔案/貫通層/SkillHub.md` | 貫通層索引 | 留原位 |
| `docs/技能戰鬥檔案/寶珠阿修羅/` | 寶珠戰現行規則、裁判、復活、組隊、穩定性 | 對應 [bead-battle-cards.md](bead-battle-cards.md) |
| `docs/技能戰鬥檔案/阿修羅/`、`阿修羅十二核心/` | 阿修羅敘事與十二核心 | 對應阿修羅技能正文 |
| `docs/技能戰鬥檔案/鬼魅阿修羅/` 其餘 md／json | 話術、規格、權威來源、鎖定清單 | 測試或後端引用者留原位 |
| `docs/技能戰鬥檔案/八字/原典影像/` | 證據圖檔 | 不是技能正文 |

## 四、薄指標對照
| 舊路徑 | 現況 | 正文 |
|---|---|---|
| `.codex/skills/mobile-health-check/SKILL.md` | 薄指標 | [mobile-health-check.md](mobile-health-check.md) |
| `.codex/skills/precision-arrow-review/SKILL.md` | 薄指標 | [precision-arrow-review.md](precision-arrow-review.md) |
| `.codex/skills/beast-six-second-production/SKILL.md` | 薄指標 | [beast-six-second-production.md](beast-six-second-production.md) |
| `docs/three-core-cross-validation-skill.md` | 薄指標 | [three-core-cross-validation.md](three-core-cross-validation.md) |
| `docs/beast-rage-fusion-skill.md` | 薄指標 | [beast-rage-fusion.md](beast-rage-fusion.md) |
| `docs/beast-skill-adjudication.md` | 薄指標 | [beast-skill-adjudication.md](beast-skill-adjudication.md) |
| `docs/beast-battle-skill-registration.md` | 薄指標 | [beast-battle-skill-registration.md](beast-battle-skill-registration.md) |
| `docs/技能戰鬥檔案/計數器/counter-integrity/SKILL.md` | 薄指標 | [counter-integrity.md](counter-integrity.md) |
| `docs/技能戰鬥檔案/翻譯/multilingual-translation/SKILL.md` | 薄指標 | [multilingual-translation.md](multilingual-translation.md) |

## 什麼時候讀哪一份
- 先讀本表，再打開對應正文。
- 四柱神煞 → `shensha-core.md`，並核對鎖定原檔 `shensha-rule-integrity/`
- 三合一 → `three-core-cross-validation.md`；阿修羅話術的易經層另讀 `iching-bagua.md`
- 易經老師、梅花、三核心流程 → `iching-pipeline.md`，鎖定正文仍看 `易經技能檔.md`
- 易經、八卦、六十四卦、爻辭、古籍來源、歷史故事、占卦、阿修羅話術、`/numerology`、`/yijing-history` → `iching-bagua.md`
- 阿修羅技能體系升級、鬼魅阿修羅話術 → 先讀 `iching-bagua.md`；`SKILL_LOCK.md`、`技能清單.md` 仍留原位不改
- 神獸卡制度 → 仍讀鎖定原檔 `docs/beast-game-skill.md`
- 五語在地化 → `five-locale-translation.md`；多語串接與字幕 → `multilingual-translation.md`
- 健康檢查 → `mobile-health-check.md`
- 修圖 → `home-beast-entry-blending.md`；鎖定錨點仍在原 `.codex` 檔
