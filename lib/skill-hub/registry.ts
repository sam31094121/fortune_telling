/**
 * 技能貫通層（Skill Hub）— 登記表（唯一的「場景 → 負責模組」對照）
 *
 * 目的：阿修羅十二核心、十二道境界話術、三主題話術、二十五宮格阿修羅解讀、生命三密碼，都用同一個入口、
 * 依「場景」叫出對應話術，且一個場景只有一個負責模組，互不衝突。
 *
 * 鐵律（本層只做「登記與轉接」）：
 *   - 不重算任何數學、不新增公式／分數／權重／排名、不作吉凶判定；所有數字與話術都由既有模組產生。
 *   - 不修改既有技能與計算規則；不 import 任何命理引擎以外的新計算；engine.ts／verifier.ts 唯讀。
 *   - 二十五宮格驗證閘門沒過＝BLOCKED（見 resolver.ts），不出任何話術。
 *   - 不標 VERIFIED：本層沒有任何「已核准」狀態；暫定與來源待核照原樣帶出。
 * 說明文件：docs/技能戰鬥檔案/貫通層/SkillHub.md
 */

export const SKILL_HUB_MODULE = 'SkillHub' as const;
export const SKILL_HUB_VERSION = 'Draft 1.0' as const;

/** 場景鍵（一個場景只能有一個負責模組）。 */
export type SkillHubScene = 'grid-overview' | 'life-codes' | 'twelve-core' | 'three-themes' | 'realm-wisdom';

/** 狀態（沒有 VERIFIED：本層不替任何內容背書）。 */
export type SkillHubStatus = 'ENGINE_READONLY' | 'DRAFT' | 'PROVISIONAL_PENDING_REFINE' | 'USER_ORIGINAL';

export interface SkillHubEntry {
  readonly id: string;
  readonly scenes: readonly SkillHubScene[];
  readonly title: string;
  /** 負責模組（相對專案根目錄的檔案路徑）與它被呼叫的匯出名稱。 */
  readonly ownerModule: string;
  readonly ownerExport: string;
  readonly status: SkillHubStatus;
  readonly statusLabel: string;
  /** 是否仍有「來源待核」的句子（只提示，由模組自己的句子標籤為準）。 */
  readonly hasSourcePendingLines: boolean;
  /** 此場景要呼叫端額外指定的輸入。 */
  readonly needs: readonly string[];
  readonly docs: readonly string[];
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.getOwnPropertyNames(value)) deepFreeze((value as Record<string, unknown>)[key]);
  }
  return value;
}

const DOC_GRID = 'docs/技能戰鬥檔案/二十五宮格/TwentyFiveGridSkill.md';
const DOC_CORE = 'docs/技能戰鬥檔案/阿修羅十二核心/AsuraTwelveCoreFourRealms.md';

export const SKILL_HUB_ENTRIES: readonly SkillHubEntry[] = deepFreeze([
  {
    id: 'grid-overview', scenes: ['grid-overview'], title: '二十五宮格阿修羅命魂解讀（看聽心快）',
    ownerModule: 'lib/twenty-five-grid/asura.ts', ownerExport: 'buildTwentyFiveGridAsura',
    status: 'ENGINE_READONLY', statusLabel: '只讀已驗證宮格；判讀規則待核可，不斷吉凶', hasSourcePendingLines: false, needs: [], docs: [DOC_GRID],
  },
  {
    id: 'life-codes', scenes: ['life-codes'], title: '生命三密碼（投胎出生密碼／影響生命密碼／終身幸運密碼）',
    ownerModule: 'lib/twenty-five-grid/life-codes.ts', ownerExport: 'buildLifeCodes',
    status: 'ENGINE_READONLY', statusLabel: '只讀引擎輸出；閘門不過回傳空，不補算', hasSourcePendingLines: false, needs: [], docs: [DOC_GRID],
  },
  {
    id: 'twelve-core', scenes: ['twelve-core'], title: '阿修羅十二核心・四重境界解讀',
    ownerModule: 'lib/twenty-five-grid/asura-twelve-core.ts', ownerExport: 'buildTwentyFiveGridTwelveCore',
    status: 'DRAFT', statusLabel: 'Draft 1.0（可整合測試）；第四境暫定，非永久封存', hasSourcePendingLines: false, needs: [], docs: [DOC_CORE],
  },
  {
    id: 'three-themes', scenes: ['three-themes'], title: '三主題話術（你自己／戰功／錢袋）',
    ownerModule: 'lib/twenty-five-grid/asura-three-themes.ts', ownerExport: 'buildAsuraThreeThemes',
    status: 'PROVISIONAL_PENDING_REFINE', statusLabel: '暫定，待威諺細修（主題對應：你自己＝木格、戰功＝火格、錢袋＝土格）；《春秋繁露》句子來源待核',
    hasSourcePendingLines: true, needs: [], docs: [DOC_CORE],
  },
  {
    id: 'realm-wisdom', scenes: ['realm-wisdom'], title: '阿修羅十二道境界話術（依處境挑選，不得十二道全套）',
    ownerModule: 'lib/asura/twelve-realm-wisdom.ts', ownerExport: 'pickAsuraWisdom',
    status: 'USER_ORIGINAL', statusLabel: '阿修羅自身思想（使用者原創，非古籍原文）；第四層暫定', hasSourcePendingLines: false, needs: ['coreIds'], docs: [DOC_CORE],
  },
] as SkillHubEntry[]);

export type SkillHubDecisionId = 'theme-mapping' | 'chunqiu-source' | 'skill-files-22-25';
export interface SkillHubPendingDecision { readonly id: SkillHubDecisionId; readonly label: string; readonly appliesTo: readonly string[]; readonly owner: '威諺'; readonly note: string }

/** 待威諺決定的三件事（暫定版，已由威諺口頭決定「暫定維持」，後續由威諺自行細修）。 */
export const SKILL_HUB_PENDING_DECISIONS: readonly SkillHubPendingDecision[] = deepFreeze([
  { id: 'theme-mapping', label: '暫定，待威諺細修', appliesTo: ['three-themes'], owner: '威諺',
    note: '你自己＝木格、戰功＝火格、錢袋＝土格；沿用平台自訂生命敘事模型，不是古籍對應。' },
  { id: 'chunqiu-source', label: '來源待核', appliesTo: ['three-themes', 'grid-overview'], owner: '威諺',
    note: '《春秋繁露》〈五行相生〉原文逐字待補；在能逐字核對前，每一句都只標「來源待核」，不得寫成「出自」。' },
  { id: 'skill-files-22-25', label: '暫定維持未定（使用者指為二十五宮格技能檔），待威諺細修', appliesTo: ['grid-overview', 'life-codes'], owner: '威諺',
    note: '第 22～25 號技能檔：專案內沒有此編號；使用者表示指的是二十五宮格技能檔（' + DOC_GRID + '）。編號對照仍待威諺細修，本層不替它編號。' },
] as SkillHubPendingDecision[]);

export const SKILL_HUB_SCENES: readonly SkillHubScene[] = deepFreeze(SKILL_HUB_ENTRIES.flatMap((e) => [...e.scenes]));

/** 單一場景 → 唯一負責的登記項（找不到回傳 undefined）。 */
export function getSkillHubEntry(scene: string): SkillHubEntry | undefined {
  return SKILL_HUB_ENTRIES.find((e) => (e.scenes as readonly string[]).includes(scene));
}
