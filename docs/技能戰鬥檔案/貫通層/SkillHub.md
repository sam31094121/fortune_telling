# SkillHub — 技能貫通層（Draft 1.0）

> 狀態：Draft 1.0。三主題對應「暫定，待威諺細修」；《春秋繁露》句子「來源待核」；第 22～25 號技能檔「暫定維持未定（使用者指為二十五宮格技能檔），待威諺細修」。
> 本層**只做登記與轉接**：不重算數學、不新增公式／分數／權重／排名、不作吉凶判定、不標 VERIFIED、不修改任何既有技能與計算規則。

## 一、目的

阿修羅十二核心、十二道境界話術、三主題話術、二十五宮格阿修羅解讀、生命三密碼，原本各自被畫面直接 import。
貫通層把它們放進同一張登記表：**一個場景只有一個負責模組**，前端用同一個入口、依場景取話術，不互相衝突、不重複。

- 程式：`lib/skill-hub/`（`registry.ts` 登記表、`resolver.ts` 統一解析、`index.ts` 入口）
- 測試：`tests/skill-hub.test.ts`（`npm run test:skill-hub`）

## 二、技能檔與模組盤點（引用關係）

| 模組／文件 | 角色 | 被誰引用 | 它引用誰 | 貫通層場景 |
|---|---|---|---|---|
| `lib/twenty-five-grid/engine.ts`、`verifier.ts` | 二十五宮格引擎與獨立驗算器（**唯讀，不改**） | 所有二十五宮格模組、頁面、貫通層閘門 | verifier | （閘門，不是場景） |
| `lib/twenty-five-grid/asura.ts` | 二十五宮格阿修羅命魂解讀（看聽心快） | `asura-context.ts`、貫通層 | engine、statistics、life-cycle、config、`lib/asura-karmic-cycle.ts` | `grid-overview` |
| `lib/twenty-five-grid/life-codes.ts` | 生命三密碼（只讀引擎輸出；閘門不過回傳空） | `LifeCodesSection.tsx`、貫通層 | engine | `life-codes` |
| `lib/asura/twelve-core-four-realms.ts` | 十二核心・四重境界定義（深度凍結，唯一定義來源） | `twelve-core-reading.ts`、`twelve-realm-wisdom.ts`、`asura-three-themes.ts`、貫通層 | （無，不 import 任何引擎） | （定義層，被下列場景使用） |
| `lib/asura/twelve-core-reading.ts` | 十二核心解讀層＋阿修羅禁詞檢查 | `asura-twelve-core.ts`、`asura-three-themes.ts`、貫通層（禁詞檢查） | engine、`lib/asura-display-alias.ts`、定義層 | （由 `twelve-core` 使用） |
| `lib/twenty-five-grid/asura-twelve-core.ts` | 接點：已驗證宮格 → 十二核心解讀 | `app/twenty-five-grid/page.tsx`、貫通層 | `twelve-core-reading.ts` | `twelve-core` |
| `lib/asura/twelve-realm-wisdom.ts` | 十二道境界話術 AsuraTwelveRealmWisdom（深度凍結；選十二道全套會丟例外） | `asura-three-themes.ts`、貫通層 | 定義層 | `realm-wisdom` |
| `lib/twenty-five-grid/asura-three-themes.ts` | 三主題話術（你自己＝木格／戰功＝火格／錢袋＝土格） | `page.tsx`、貫通層 | engine、life-cycle、`twelve-core-reading.ts`、`twelve-realm-wisdom.ts` | `three-themes` |
| `lib/asura-karmic-cycle.ts` | 阿修羅因果輪迴論（**唯讀**） | `asura.ts`、`lib/western-life-code/engine.ts`、`twelve-realm-wisdom.ts`（只作引用說明） | — | 不單獨成場景；由 `grid-overview` 的出處帶出 |
| `docs/技能戰鬥檔案/二十五宮格/TwentyFiveGridSkill.md` | 二十五宮格技能檔（V1 原文不動） | `tests/twenty-five-grid.test.ts`（存在性檢查） | 程式檔對照表 | 文件；使用者指為「第 22～25 號技能檔」 |
| `docs/技能戰鬥檔案/阿修羅十二核心/AsuraTwelveCoreFourRealms.md` | 十二核心／十二道／三主題技能文件 | `twelve-core-four-realms.ts`（檔頭註記） | 上列程式檔 | 文件 |

### 禁詞與出處（所有場景共通）

- 阿修羅頁面禁詞：長生、博士、歲前、將前、十二神、48 名目、宮名、星曜名、干支；貫通層對每一句再過一次既有檢查（`asuraTwelveCoreForbiddenHits`），命中＝BLOCKED。
- 出處：只有原文可核對才寫「出自」；否則一律「來源待核」。貫通層不自己加、不自己升級任何出處標籤。

## 三、場景登記表（一個場景只有一個負責模組）

| 場景鍵 | 負責模組 → 匯出 | 狀態 | 需要的額外輸入 |
|---|---|---|---|
| `grid-overview` | `lib/twenty-five-grid/asura.ts` → `buildTwentyFiveGridAsura` | 只讀已驗證宮格；判讀規則待核可 | 無 |
| `life-codes` | `lib/twenty-five-grid/life-codes.ts` → `buildLifeCodes` | 只讀引擎輸出 | 無 |
| `twelve-core` | `lib/twenty-five-grid/asura-twelve-core.ts` → `buildTwentyFiveGridTwelveCore` | Draft 1.0；第四境暫定 | 無 |
| `three-themes` | `lib/twenty-five-grid/asura-three-themes.ts` → `buildAsuraThreeThemes` | **暫定，待威諺細修**；《春秋繁露》句來源待核 | 無 |
| `realm-wisdom` | `lib/asura/twelve-realm-wisdom.ts` → `pickAsuraWisdom` | 使用者原創；第四層暫定 | `coreIds`（依處境挑，不得十二全選） |

## 四、解析規則

```ts
import { resolveSkillScene, resolveSkillBundle } from '@/lib/skill-hub';

const r = resolveSkillScene(gridResult, 'three-themes');
// r.status === 'OK'      → r.lines[]：{ text, sourceKind, sourceLabel, tag, quote? }；r.statusLabel、r.provisional 要一併顯示
// r.status === 'BLOCKED' → r.reasons[]；畫面不出任何話術
```

1. **閘門**：宮格沒過既有獨立驗算（`assertVerifiedTwentyFiveGrid`＋`recomputeTwentyFiveGridVerified`）＝ BLOCKED；另外只做「比對」不做運算：`firstRow` 必須等於已驗證矩陣第一列，否則 `GRID_FIELDS_INCONSISTENT`。
2. **一個場景一個負責模組**：登記表測試檢查沒有任何場景被兩個項目認領，且每個負責模組檔案與匯出真的存在。
3. **永遠不丟例外**：任何異常轉成 BLOCKED＋原因碼（`GRID_MISSING`、`GRID_NOT_VERIFIED`、`GRID_FIELDS_INCONSISTENT`、`SCENE_UNKNOWN`、`WISDOM_CORE_SELECTION_REQUIRED`、`WISDOM_NO_MECHANICAL_FULL_SET`、`FORBIDDEN_TERM:…` 等）。
4. **多場景去重**：`resolveSkillBundle(grid, [場景…], options)` 依給定順序，相同句子只保留先出現的場景（例：三主題已用過的十二道句，不會在 `realm-wisdom` 重複出現）。
5. **十二道不得機械全套**：`realm-wisdom` 必須由呼叫端依真實處境指定 `coreIds`；沒指定或十二道全選＝BLOCKED。

## 五、暫定決定（登記在 `SKILL_HUB_PENDING_DECISIONS`）

| 項目 | 標籤 | 說明 |
|---|---|---|
| 三主題對應 | 暫定，待威諺細修 | 你自己＝木格、戰功＝火格、錢袋＝土格；沿用平台自訂生命敘事模型，不是古籍對應 |
| 《春秋繁露》原文 | 來源待核 | 原文逐字待補；在能逐字核對前每句只標「來源待核」，不得寫「出自」 |
| 第 22～25 號技能檔 | 暫定維持未定（使用者指為二十五宮格技能檔），待威諺細修 | 專案內沒有此編號；本層不替它編號 |

## 六、給頁面的呼叫說明（頁面由另一位同事重排版面，本次未改頁面檔）

頁面日後只需把分散的 import 換成一個入口，不改任何文案與資料：

- 現況：`page.tsx` 直接呼叫 `buildTwentyFiveGridTwelveCore(ok.result)` 與 `buildAsuraThreeThemes(ok.result)`；`LifeCodesSection.tsx` 直接呼叫 `buildLifeCodes(result)`。
- 換法（逐一對應，輸出句子逐字相同）：
  - 十二核心面板：`resolveSkillScene(ok.result, 'twelve-core')`
  - 三主題：`resolveSkillScene(ok.result, 'three-themes')`（要把 `statusLabel` 的「暫定，待威諺細修」顯示在畫面上）
  - 生命三密碼：`resolveSkillScene(ok.result, 'life-codes')`（只提供文字列；色塊與算式列仍用 `buildLifeCodes` 的結構化輸出）
  - 要同時顯示多個場景：用 `resolveSkillBundle`，由它去重。
- `BLOCKED` 時整區不出現（與現行「驗證不過整區不顯示」一致）。

## 七、限制（測試會擋）

- 貫通層程式不得含數學運算（`Math.`）、分數／權重／排名字眼、VERIFIED 標記、寫入或連網。
- 不改 `engine.ts`、`verifier.ts`、生命密碼公式、既有技能文字與測試。
