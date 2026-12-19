# 命理專案技能檔索引（單一真相來源）

本資料夾收錄從共用技能庫搬來的命理專案專屬技能，是這些規則的唯一正文。
`AGENTS.md`（GPT／Codex、Grok Bot、Cursor）與 `CLAUDE.md`（Claude Code）只放入口連結，不複製正文；修改規則只改本資料夾。
專案既有規則（`AGENTS.md` 凍結與鎖定、`docs/技能戰鬥檔案/`）仍然有效；兩者衝突時，以業主最新親口指示與較新的業主核定版本為準，並回報差異。

| 檔案 | 來源技能 | 內容 | 負責 |
|---|---|---|---|
| [shensha-core.md](shensha-core.md) | `skill-1791099540412` | 四柱神煞權威運算核心（LOCKED_STANDARD） | 命理工程師 |
| [ziwei-twelve-gods.md](ziwei-twelve-gods.md) | `ziwei-twelve-gods` | 紫微長生十二神、博士十二神 | 命理工程師 |
| [iching-pipeline.md](iching-pipeline.md) | `skill-1789479988536`＋`skill-1789480057995` | 《易經》正統順序、老師呼叫、來源治理閘門 | 命理工程師 |
| [beast-cards-retouch-and-taiji-transition.md](beast-cards-retouch-and-taiji-transition.md) | `56` | 56 張神獸卡修圖、太極 3D 修色轉場、切換佔位過渡 | 命理工程師2號 |
| [bead-battle-cards.md](bead-battle-cards.md) | `skill-1793263181019` | 寶珠戰鬥卡片玩法、動效、阿修羅死亡動畫 | 命理工程師2號 |
| [asura-cards-and-retouch.md](asura-cards-and-retouch.md) | `skill-1793942656347`（含 `氣場語料.md`） | 鬼魅阿修羅話術、年齡時間線、修圖、現在音效 | 命理工程師2號 |
| [asura-audio-bgm.md](asura-audio-bgm.md) | `skill-1795338521333` | 鬼魅阿修羅配音／BGM | 命理工程師2號 |
| [stage-clear-crisis-and-rollback.md](stage-clear-crisis-and-rollback.md) | `skill-1795622293959` | 過關技能檔、危機處理、Vercel 回滾 | 命理工程師2號 |
| [five-locale-translation.md](five-locale-translation.md) | 原 3 份五國／五語翻譯技能合併 | 五國在地化翻譯（台灣・中國・美國・日本・韓國） | 命理組共用／命理工程師 |

## 什麼時候讀哪一份
- 四柱神煞 → `shensha-core.md`，並先看 `docs/技能戰鬥檔案/八字/shensha-rule-integrity/`
- 紫微十二神 → `ziwei-twelve-gods.md`
- 易經、易經老師、梅花 → `iching-pipeline.md`，並先看 `docs/技能戰鬥檔案/易經/易經技能檔.md`
- 神獸卡修圖、太極 24 段、畫面切換佔位 → `beast-cards-retouch-and-taiji-transition.md`
- 寶珠戰鬥、擊敗阿修羅死亡動畫 → `bead-battle-cards.md`
- 阿修羅卡文案與修圖 → `asura-cards-and-retouch.md`
- 阿修羅配音、BGM → `asura-audio-bgm.md`
- 過關、危機處理、正式站回滾 → `stage-clear-crisis-and-rollback.md`

## 備註
- 過關技能檔引用的完整腳本 `過關技能檔.sh` 未收錄在本資料夾。
- 寶珠戰鬥技能檔第 5 章註明「尚未實作」，但倉庫已有 `components/battlefield/asura-death/`，現況請以程式碼為準。
