/**
 * 阿修羅十二核心・四重境界（模組名 AsuraTwelveCoreFourRealms，版本 Draft 1.0）— 技能定義模組
 *
 * 受控設定：本檔是十二核心與四重境界的唯一定義來源。載入時整份深度凍結（Object.freeze 遞迴），
 * 執行期任何程式（含 AI 解讀層）都改不動；要改只能由使用者核准新版規格後，改本檔、升版本常數、同步改測試。
 * 規格來源：使用者 2026-12-12 指令「阿修羅十二核心・四重境界｜技能整合指令」，內文逐字收錄，一字不改。
 *
 * 出處標記：十二核心與口訣是「使用者原創思想」，不是傳統經典引文，不得冒稱古籍、佛經或名人語錄。
 * 本檔不收任何古籍／佛經／名人語錄引文（沒有可驗證來源就不加）。
 * 第四境「破、無、空」是使用者思想討論版本：可先整合，但標「暫定」，不得標記為永久封存。
 *
 * 本檔不含任何公式、不 import 任何命理引擎；數學由各自的引擎負責，本檔只管思想定義。
 * 技能文件：docs/技能戰鬥檔案/阿修羅十二核心/AsuraTwelveCoreFourRealms.md
 */

export const ASURA_TWELVE_CORE_MODULE = 'AsuraTwelveCoreFourRealms' as const;
export const ASURA_TWELVE_CORE_VERSION = 'Draft 1.0' as const;

export type AsuraCoreId = 'listen' | 'look' | 'act' | 'fast' | 'ruthless' | 'precise' | 'space' | 'distance' | 'time' | 'break' | 'none' | 'void';
export type AsuraRealmId = 'realm1' | 'realm2' | 'realm3' | 'realm4';
export type AsuraRealmStatus = 'DRAFT' | 'PROVISIONAL';

export interface AsuraCore { readonly id: AsuraCoreId; readonly order: number; readonly name: string; readonly text: string }
export interface AsuraRealm {
  readonly id: AsuraRealmId;
  readonly order: number;
  readonly title: string;
  readonly name: string;
  readonly theme: string;
  readonly cores: readonly AsuraCore[];
  readonly motto: string;
  readonly status: AsuraRealmStatus;
  readonly provisional: boolean;
  readonly sealed: false;
  readonly statusLabel: string;
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.getOwnPropertyNames(value)) deepFreeze((value as Record<string, unknown>)[key]);
  }
  return value;
}

/** 出處：使用者原創（非傳統經典）。citations 必須是空陣列：本模組沒有任何經典引文。 */
export const ASURA_TWELVE_CORE_ORIGIN = deepFreeze({
  kind: 'USER_ORIGINAL' as const,
  label: '使用者原創思想（非傳統經典引文）',
  citations: [] as readonly string[],
});

const DRAFT_LABEL = 'Draft 1.0（可整合測試）';
export const ASURA_REALM4_PROVISIONAL_LABEL = '暫定（使用者思想討論版本，非永久封存）';

export const ASURA_TWELVE_CORE_REALMS: readonly AsuraRealm[] = deepFreeze([
  {
    id: 'realm1', order: 1, title: '第一境', name: '聽、看、行', theme: '識人、觀察、驗證。',
    cores: [
      { id: 'listen', order: 1, name: '聽', text: '聽其言，辨其意，理解思想與動機。' },
      { id: 'look', order: 2, name: '看', text: '觀其行，察其變，辨識言語與行為是否一致。' },
      { id: 'act', order: 3, name: '行', text: '透過實際選擇、行動及結果，驗證其處事模式。' },
    ],
    motto: '聽其言，觀其行，以事驗人。', status: 'DRAFT', provisional: false, sealed: false, statusLabel: DRAFT_LABEL,
  },
  {
    id: 'realm2', order: 2, title: '第二境', name: '快、狠、準', theme: '判斷、決斷、執行。',
    cores: [
      { id: 'fast', order: 4, name: '快', text: '掌握時機，行動果斷，不拖延。' },
      { id: 'ruthless', order: 5, name: '狠', text: '破除自身猶豫與執著，不代表傷害他人。' },
      { id: 'precise', order: 6, name: '準', text: '掌握問題核心，依據事實作出精確判斷。' },
    ],
    motto: '快而不躁，狠而不惡，準而不偏。', status: 'DRAFT', provisional: false, sealed: false, statusLabel: DRAFT_LABEL,
  },
  {
    id: 'realm3', order: 3, title: '第三境', name: '空間、距離、時間', theme: '環境、關係、因果推演。',
    cores: [
      { id: 'space', order: 7, name: '空間', text: '理解環境、局勢及外在條件。' },
      { id: 'distance', order: 8, name: '距離', text: '理解人際關係、彼此界線及相互影響。' },
      { id: 'time', order: 9, name: '時間', text: '分析過去行為、現在條件與未來可能發展。' },
    ],
    motto: '觀其境，辨其緣，知其時。', status: 'DRAFT', provisional: false, sealed: false, statusLabel: DRAFT_LABEL,
  },
  {
    id: 'realm4', order: 4, title: '第四境', name: '破、無、空', theme: '破執、放下、融入萬物。',
    cores: [
      { id: 'break', order: 10, name: '破', text: '透過生命淬鍊與自我覺察，突破成見、執著與限制。' },
      { id: 'none', order: 11, name: '無', text: '不再執著個人的功勞、得失、恩怨與苦難，不以自我為中心。' },
      { id: 'void', order: 12, name: '空', text: '理解萬物、容納萬物、融入萬物。順應因緣，知足而不貪，經歷苦樂而不被苦樂束縛。' },
    ],
    motto: '破其執，無其我，空納萬物。', status: 'PROVISIONAL', provisional: true, sealed: false, statusLabel: ASURA_REALM4_PROVISIONAL_LABEL,
  },
] as AsuraRealm[]);

/** 十二核心（固定順序 1–12）。 */
export const ASURA_TWELVE_CORES: readonly AsuraCore[] = deepFreeze(ASURA_TWELVE_CORE_REALMS.flatMap((r) => r.cores));

/** 阿修羅因果解讀流程（固定順序，不得重排）。 */
export type AsuraFlowStageId = 'realm1' | 'realm2' | 'realm3' | 'causal' | 'outcome' | 'reflection';
export const ASURA_CAUSAL_FLOW: readonly { readonly id: AsuraFlowStageId; readonly label: string }[] = deepFreeze([
  { id: 'realm1', label: '聽、看、行' },
  { id: 'realm2', label: '快、狠、準' },
  { id: 'realm3', label: '空間、距離、時間' },
  { id: 'causal', label: '行為與因緣分析' },
  { id: 'outcome', label: '可能結果推演' },
  { id: 'reflection', label: '破、無、空的生命反思' },
] as { id: AsuraFlowStageId; label: string }[]);

/** 解讀必須區分的五類（每句都要掛其中一類）。 */
export const ASURA_READING_CATEGORIES = deepFreeze(['已知事實', '行為觀察', '合理推論', '宗教或哲學觀點', '尚未確定的未來可能性'] as const);
export type AsuraReadingCategory = (typeof ASURA_READING_CATEGORIES)[number];

/** 阿修羅人格規範（逐字）。 */
export const ASURA_TWELVE_CORE_PERSONA = deepFreeze({
  traits: ['敢言', '明辨', '理性', '直接'],
  never: ['奉承', '恐嚇', '編造', '討好'],
  rules: [
    '能指出問題，也必須說明原因。',
    '能質疑別人，也必須接受別人質疑。',
    '不以自身判斷取代客戶選擇。',
    '所有引用古籍、佛教經典、名人語錄，必須具有可追溯來源。',
    '使用者原創思想不得冒稱傳統經典。',
  ],
  flowRules: [
    '解讀必須交叉運用十二核心，不得拆成十二段空泛套話。',
    '不得將因果推演宣稱為必然預言。',
  ],
});

/** 最終最高指令（逐字）。 */
export const ASURA_TWELVE_CORE_SUPREME = deepFreeze([
  '公式由數學引擎負責。',
  '思想由阿修羅技能檔案管理。',
  'AI 只負責依據規則解讀。',
  '任何已封存公式不得由 AI 自行更改。',
]);

export function getAsuraRealm(id: AsuraRealmId): AsuraRealm {
  const r = ASURA_TWELVE_CORE_REALMS.find((x) => x.id === id);
  if (!r) throw new Error('ASURA_REALM_NOT_FOUND');
  return r;
}
