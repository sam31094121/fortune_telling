/**
 * 阿修羅因果輪迴論 AsuraKarmicCycleEngine（純解讀層）
 * ============================================================================
 * 既有阿修羅解讀的深化，不是新的命理功能，也不是第二套阿修羅人格。
 *
 * 鐵律：
 * - 不新增任何數字算法。三數只取生命密碼引擎已算好的「三週期數」（periods 卡：出生月、出生日、出生年各自縮減），
 *   交叉關係只取引擎已算好的挑戰數（challenges 卡）與個人流年數（year 卡）。
 * - 解說文字只取《主數解說.json》既有條目（Decoz 主數主題摘要），或由短模板＋數字規則組成；
 *   主數解說原本寫給生命主數，本層借用到週期數屬「本站延伸」，每句 basis 都寫明。
 * - 大師數（11／22／33）沒有核可解說：只陳述數字，不借單位數的話。
 * - 不寫客戶經歷；所有句子都是數字象徵，不是已證實的事實。
 * - 傳統因果思想只引用專案語料裡查得到的原文（並寫明檔案位置）；查不到的標「待補」。
 *   本層不標 VERIFIED；語料收錄不等於人工核定。
 */
import lifeCodeMeanings from '../docs/技能戰鬥檔案/西方生命密碼/主數解說.json';

export const ASURA_KARMIC_CYCLE_VERSION = 'ASURA_KARMIC_CYCLE_V1';
export const KARMIC_PLATFORM_LABEL = '平台白話解讀（本站整理，非古籍原文）';
export const KARMIC_SYMBOLIC_NOTE = '以下皆為數字象徵的自我對照，不是已發生的事實，也不是命運定論。';

/** 使用者規格指定的核心話術（平台白話，不得標為古籍）。 */
export const KARMIC_CORE_SCRIPT = [
  '因不改，果容易重演。',
  '果不是終點，而是下一個因的起點。',
  '你今天面對的問題，未必全由過去決定；但你今天如何選擇，會影響明天走向何處。',
  '真正的輪迴，可以從反覆出現的行為與選擇看見。',
  '看清自己的因，才有機會改變後面的果。',
] as const;

export type KarmicSourceStatus = 'IN_REPO_CORPUS' | 'PENDING';
export interface KarmicSource {
  id: string;
  title: string;
  /** 逐字原文；PENDING 時為 null（不捏造） */
  quote: string | null;
  /** 專案內可查的檔案位置；PENDING 時為 null */
  repoFile: string | null;
  repoLocation: string | null;
  status: KarmicSourceStatus;
  statusLabel: string;
  usedFor: string;
}

const CORPUS = '專案語料已收錄（未經人工核定）';
const PENDING = '待補';

/** 只登記在本 repo 檔案中逐字查得到的原文；測試會逐字比對。 */
export const KARMIC_SOURCES: readonly KarmicSource[] = [
  {
    id: 'YIJING-KUN-WENYAN',
    title: '《周易・坤・文言》',
    quote: '積善之家，必有餘慶。積不善之家，必有餘殃。',
    repoFile: 'docs/技能戰鬥檔案/易經/易經技能檔.md',
    repoLocation: '坤卦《文言》「積善之家」一節（同段：「其所由來者漸矣」）',
    status: 'IN_REPO_CORPUS', statusLabel: CORPUS,
    usedFor: '因會累積：同樣的因不改，結果容易一再出現',
  },
  {
    id: 'ABHIDHARMAKOSA-10',
    title: '《阿毘達磨俱舍論》卷10（玄奘譯）',
    quote: '如是緣起煩惱業事，生生相續不過四有',
    repoFile: 'docs/技能戰鬥檔案/鬼魅阿修羅/阿修羅技能文件-循環鏈.md',
    repoLocation: 'T29n1558_p0054c14–c15（檔內附 CBETA 連結）',
    status: 'IN_REPO_CORPUS', statusLabel: CORPUS,
    usedFor: '因、緣、果相續成環：果會再成為下一個因',
  },
  {
    id: 'ZHENGFA-NIANCHU-30',
    title: '《正法念處經》卷30',
    quote: '汝等觀於一切業報',
    repoFile: 'docs/技能戰鬥檔案/鬼魅阿修羅/詞彙庫.md',
    repoLocation: 'T17n0721_p0177c06–c07（業鏡條，檔內附 CBETA 連結）',
    status: 'IN_REPO_CORPUS', statusLabel: CORPUS,
    usedFor: '先看清自己的業與因，才談改變',
  },
  {
    id: 'PENDING-YUAN',
    title: '「遇到的緣」傳統出處',
    quote: null, repoFile: null, repoLocation: null,
    status: 'PENDING', statusLabel: PENDING,
    usedFor: '「緣」對應個人流年數，屬本站對應；傳統出處尚未補齊',
  },
  {
    id: 'PENDING-CHOICE',
    title: '「當下選擇改變後果」傳統出處',
    quote: null, repoFile: null, repoLocation: null,
    status: 'PENDING', statusLabel: PENDING,
    usedFor: '「現在的新因」與「改變選擇」方向；傳統出處尚未補齊',
  },
];

export interface KarmicBasis {
  /** 依據的數字規則（取自既有引擎） */
  rule: string;
  /** 解讀依據（主數解說條目、平台模板或傳統出處） */
  reading: string;
  /** 對應 KARMIC_SOURCES 的 id（可無） */
  sourceId?: string;
}
export interface KarmicLine { text: string; basis: KarmicBasis }
export type KarmicStepKey = 'pastCause' | 'condition' | 'presentEffect' | 'newCause' | 'futureEffect' | 'nextCause';
export interface KarmicStep { key: KarmicStepKey; order: number; name: string; line: KarmicLine }

export interface AsuraKarmicCycleInput {
  /** 三週期數 [第一週期(出生月), 第二週期(出生日), 第三週期(出生年)]；未通過核對傳 null */
  periods: readonly number[] | null;
  /** 挑戰數 [第一, 第二, 主挑戰, 第四]；未通過核對傳 null */
  challenges: readonly number[] | null;
  /** 個人流年數（year 卡）；未通過核對傳 null */
  personalYear: number | null;
  /** 查詢日期（只用於 basis 文字） */
  targetDate?: string;
}

export interface AsuraKarmicCycle {
  version: typeof ASURA_KARMIC_CYCLE_VERSION;
  status: 'READY' | 'UNAVAILABLE';
  statusMessage: string;
  label: string;
  symbolicNote: string;
  numbers: { past: number; present: number; future: number } | null;
  core: { short: string[]; rest: string[]; label: string };
  cycle: KarmicStep[];
  past: KarmicLine | null;
  present: KarmicLine | null;
  future: { unchanged: KarmicLine; changed: KarmicLine } | null;
  cross: KarmicLine[];
  scenes: KarmicLine[];
  sources: KarmicSource[];
  pending: string[];
}

interface MeaningEntry { number: number; title: string; declaration: string; challenge: string; action: string; reviewStatus?: string; sourceId?: string }
const MEANINGS = (lifeCodeMeanings as unknown as { entries: MeaningEntry[] }).entries;
const MASTERS = [11, 22, 33];

function entryOf(n: number): MeaningEntry | null {
  if (MASTERS.includes(n)) return null;
  const e = MEANINGS.find((m) => m.number === n);
  return e && e.reviewStatus === 'SOURCE_CHECKED' ? e : null;
}
function firstSentence(text: string) {
  const s = text.split('。').map((x) => x.trim()).filter(Boolean)[0] ?? '';
  return s ? s + '。' : '';
}
function titleOf(n: number) {
  const e = entryOf(n);
  return e ? e.title : MASTERS.includes(n) ? '大師數' : '—';
}
const READ = (n: number, field: string, target = '週期數') => {
  const e = entryOf(n);
  return e ? '主數解說.json 第 ' + n + ' 條「' + field + '」（' + (e.sourceId ?? '來源未記') + ' 主題摘要；借用到' + target + '屬本站延伸）'
    : '主數解說.json 無 ' + n + ' 的核可條目，只陳述數字';
};
const MASTER_LINE = (n: number) => n + ' 為大師數，解說未核，只陳述數字。';

const RULE_P = ['第一週期數＝出生月縮減（保留 11、22、33）', '第二週期數＝出生日縮減（保留 11、22、33）', '第三週期數＝出生年縮減（保留 11、22、33）'];
const RULE_C = ['第一挑戰數＝|出生月單數 − 出生日單數|', '第二挑戰數＝|出生日單數 − 出生年單數|', '主挑戰數＝|第一挑戰 − 第二挑戰|', '第四挑戰數＝|出生月單數 − 出生年單數|'];
const TEMPLATE = '平台短模板＋數字規則';

function unavailable(message: string): AsuraKarmicCycle {
  return {
    version: ASURA_KARMIC_CYCLE_VERSION, status: 'UNAVAILABLE', statusMessage: message,
    label: KARMIC_PLATFORM_LABEL, symbolicNote: KARMIC_SYMBOLIC_NOTE, numbers: null,
    core: { short: KARMIC_CORE_SCRIPT.slice(0, 2), rest: KARMIC_CORE_SCRIPT.slice(2), label: KARMIC_PLATFORM_LABEL },
    cycle: [], past: null, present: null, future: null, cross: [], scenes: [],
    sources: [...KARMIC_SOURCES], pending: KARMIC_SOURCES.filter((s) => s.status === 'PENDING').map((s) => s.title),
  };
}

/** 輸入既有三數，輸出因果輪迴解讀。不計算任何新數字。 */
export function AsuraKarmicCycleEngine(input: AsuraKarmicCycleInput): AsuraKarmicCycle {
  const p = input.periods;
  if (!p || p.length !== 3 || p.some((n) => !Number.isInteger(n) || n < 1)) return unavailable('三週期數尚未通過核對，因果輪迴暫不推演。');
  const [n1, n2, n3] = p;
  const c = input.challenges && input.challenges.length === 4 ? input.challenges : null;
  const yr = input.personalYear;
  const e1 = entryOf(n1), e2 = entryOf(n2), e3 = entryOf(n3);

  const past: KarmicLine = {
    text: e1 ? '過去的因・' + n1 + '「' + e1.title + '」傾向：' + firstSentence(e1.challenge) : '過去的因・' + MASTER_LINE(n1),
    basis: { rule: RULE_P[0], reading: READ(n1, '課題'), sourceId: 'YIJING-KUN-WENYAN' },
  };
  const present: KarmicLine = {
    text: e2 ? '現在的果・' + n2 + '「' + e2.title + '」：' + e2.declaration : '現在的果・' + MASTER_LINE(n2),
    basis: { rule: RULE_P[1], reading: READ(n2, '宣言') },
  };
  const future = {
    unchanged: {
      text: e3 ? '不改：' + n3 + '「' + e3.title + '」的老問題接著來——' + firstSentence(e3.challenge) : '不改：' + MASTER_LINE(n3),
      basis: { rule: RULE_P[2], reading: READ(n3, '課題'), sourceId: 'YIJING-KUN-WENYAN' },
    },
    changed: {
      text: e3 ? '改變選擇：' + firstSentence(e3.action) : '改變選擇：先從一個可做到的小改變開始。',
      basis: { rule: RULE_P[2], reading: e3 ? READ(n3, '行動') : TEMPLATE + '（大師數無核可行動句）', sourceId: 'PENDING-CHOICE' },
    },
  };

  const cross: KarmicLine[] = [];
  cross.push(n1 === n2
    ? { text: '過去與現在同為 ' + n1 + '：舊因直接長成現在的果，最容易重演。', basis: { rule: RULE_P[0] + '；' + RULE_P[1] + '；兩數相同', reading: TEMPLATE } }
    : { text: '因 ' + n1 + ' 走到果 ' + n2 + '：象徵上，「' + titleOf(n1) + '」的舊習慣，接上「' + titleOf(n2) + '」的現況。', basis: { rule: RULE_P[0] + '；' + RULE_P[1], reading: TEMPLATE + '；主題名取主數解說.json' } });
  if (c) {
    cross.push({ text: '第一挑戰 ' + c[0] + '：從過去到現在，要補的落差。', basis: { rule: RULE_C[0], reading: TEMPLATE } });
    cross.push(c[1] === 0
      ? { text: '第二挑戰 0：現在與未來同調，選擇不變就一路延續。', basis: { rule: RULE_C[1], reading: TEMPLATE } }
      : { text: '第二挑戰 ' + c[1] + '：從現在走向未來，要跨的距離。', basis: { rule: RULE_C[1], reading: TEMPLATE } });
    const ce = entryOf(c[2]);
    cross.push(ce
      ? { text: '反覆出現的問題看主挑戰 ' + c[2] + '「' + ce.title + '」：' + firstSentence(ce.challenge), basis: { rule: RULE_C[2], reading: READ(c[2], '課題', '挑戰數') } }
      : { text: '主挑戰 ' + c[2] + '：課題不在某一種性格，而在每次怎麼選。', basis: { rule: RULE_C[2] + '；主挑戰為 0 時沒有對應條目', reading: TEMPLATE } });
  }
  if (n1 === n3) cross.push({ text: '過去與未來同為 ' + n1 + '：因不改，就繞回起點。', basis: { rule: RULE_P[0] + '；' + RULE_P[2] + '；兩數相同', reading: TEMPLATE, sourceId: 'ABHIDHARMAKOSA-10' } });

  const t1 = titleOf(n1), t2 = titleOf(n2), t3 = titleOf(n3);
  const sceneBasis = (rule: string): KarmicBasis => ({ rule, reading: TEMPLATE + '（現代情境為平台白話，不是你的經歷）' });
  const scenes: KarmicLine[] = [
    { text: '工作：同一種卡關又出現，先對照「' + t1 + '」這個舊因。', basis: sceneBasis(RULE_P[0]) },
    { text: '科技：換工具前先看習慣換了沒；現在的果是「' + t2 + '」。', basis: sceneBasis(RULE_P[1]) },
    { text: '金錢：花錢模式不變，帳面結果容易重複；下一步看「' + t3 + '」。', basis: sceneBasis(RULE_P[2]) },
    { text: '感情：同樣的爭執重來，回頭看 ' + n1 + ' 到 ' + n2 + ' 的落差。', basis: sceneBasis(RULE_P[0] + '；' + RULE_P[1]) },
    { text: '生活：今天改一個小選擇，就是替「' + t3 + '」種新因。', basis: sceneBasis(RULE_P[2]) },
  ];

  const step = (key: KarmicStepKey, order: number, name: string, text: string, basis: KarmicBasis): KarmicStep => ({ key, order, name, line: { text, basis } });
  const cycle: KarmicStep[] = [
    step('pastCause', 1, '過去的因', n1 + '・' + t1, { rule: RULE_P[0], reading: READ(n1, '主題'), sourceId: 'YIJING-KUN-WENYAN' }),
    step('condition', 2, '遇到的緣', yr !== null ? '流年 ' + yr + '・' + titleOf(yr) : '流年未核', { rule: '個人流年數＝出生月＋出生日＋查詢年' + (input.targetDate ? '（查詢日 ' + input.targetDate + '）' : ''), reading: '「緣」對應流年屬本站對應', sourceId: 'PENDING-YUAN' }),
    step('presentEffect', 3, '現在的果', n2 + '・' + t2, { rule: RULE_P[1], reading: READ(n2, '主題') }),
    step('newCause', 4, '現在的新因', '今天的一個選擇', { rule: '不取新數字；以第二週期數為起點', reading: TEMPLATE, sourceId: 'PENDING-CHOICE' }),
    step('futureEffect', 5, '未來可能的果', n3 + '・' + t3, { rule: RULE_P[2], reading: READ(n3, '主題') }),
    step('nextCause', 6, '再形成新的因', '果再成因', { rule: '六步回到第一步，不產生新數字', reading: '輪迴循環', sourceId: 'ABHIDHARMAKOSA-10' }),
  ];

  return {
    version: ASURA_KARMIC_CYCLE_VERSION, status: 'READY', statusMessage: '',
    label: KARMIC_PLATFORM_LABEL, symbolicNote: KARMIC_SYMBOLIC_NOTE,
    numbers: { past: n1, present: n2, future: n3 },
    core: { short: KARMIC_CORE_SCRIPT.slice(0, 2), rest: KARMIC_CORE_SCRIPT.slice(2), label: KARMIC_PLATFORM_LABEL },
    cycle, past, present, future, cross, scenes,
    sources: [...KARMIC_SOURCES],
    pending: KARMIC_SOURCES.filter((s) => s.status === 'PENDING').map((s) => s.title),
  };
}
