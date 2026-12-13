/**
 * 阿修羅十二核心・四重境界｜解讀層（AsuraTwelveCoreFourRealms Draft 1.0）
 *
 * 數學與解讀分離：本檔只「讀」既有引擎已算好、已驗證的結果，不重算、不改寫任何公式。
 *   - 二十五宮格：讀 TwentyFiveGridResult，先過既有驗證閘門 recomputeTwentyFiveGridVerified（獨立驗算器重算）。
 *   - 西方生命密碼：只讀 calculateLifeCode 輸出的 lifePath 卡 final_value（呼叫端傳入）。
 *   - 其他上游校驗（例：八字、指位）：呼叫端傳 gates；任何一項不是 PASS／PASSED → 整段 BLOCKED，不出解讀（鐵律禁止冒充）。
 * 輸出依固定流程：聽看行 → 快狠準 → 空間距離時間 → 行為與因緣分析 → 可能結果推演 → 破無空的生命反思；
 * 每句掛五類標籤之一，並標出交叉用到的核心（不是十二段各說各話）。不把推演說成必然預言，選擇權留給客戶。
 * 每句都過阿修羅既有禁詞（lib/asura-display-alias.ts 的 ASURA_FORBIDDEN_TERMS＋干支組合）；命中＝BLOCKED（不上線）。
 * 沒有寫死任何客戶答案：每句數字都由當次輸入即時讀出。
 */
import { ASURA_FORBIDDEN_TERMS, ASURA_GANZHI_PAIR } from '../asura-display-alias';
import { GRID_LINES, pad2, recomputeTwentyFiveGridVerified, type TwentyFiveGridResult } from '../twenty-five-grid/engine';
import {
  ASURA_CAUSAL_FLOW, ASURA_REALM4_PROVISIONAL_LABEL, ASURA_TWELVE_CORE_MODULE, ASURA_TWELVE_CORE_ORIGIN, ASURA_TWELVE_CORE_VERSION,
  type AsuraCoreId, type AsuraFlowStageId, type AsuraReadingCategory,
} from './twelve-core-four-realms';

export interface LifeCodeCardLike { id: string; final_value: number | number[] | null }
export interface AsuraTwelveCoreInput {
  grid?: TwentyFiveGridResult | null;
  lifeCode?: { cards: readonly LifeCodeCardLike[] } | null;
  /** 上游校驗狀態，例：{ bazi: 'PASS', ziwei: 'PASS' }；未 PASS＝BLOCKED。 */
  gates?: Readonly<Record<string, string>> | null;
}
export interface AsuraTwelveCoreSegment {
  stage: AsuraFlowStageId;
  stageLabel: string;
  category: AsuraReadingCategory;
  cores: AsuraCoreId[];
  text: string;
  basis: string;
}
export type AsuraTwelveCoreReading =
  | {
      status: 'OK'; module: typeof ASURA_TWELVE_CORE_MODULE; version: typeof ASURA_TWELVE_CORE_VERSION;
      segments: AsuraTwelveCoreSegment[]; originLabel: string; provisionalRealms: ['realm4']; realm4Label: string; note: string;
    }
  | { status: 'BLOCKED'; module: typeof ASURA_TWELVE_CORE_MODULE; version: typeof ASURA_TWELVE_CORE_VERSION; reasons: string[] };

const PASS = new Set(['PASS', 'PASSED']);

/** 阿修羅既有禁詞檢查（重用 lib/asura-display-alias.ts）。回傳命中的詞。 */
export function asuraTwelveCoreForbiddenHits(text: string): string[] {
  const hits = ASURA_FORBIDDEN_TERMS.filter((t) => text.includes(t));
  if (ASURA_GANZHI_PAIR.test(text)) hits.push('干支組合');
  return hits;
}

const blocked = (reasons: string[]): AsuraTwelveCoreReading => ({ status: 'BLOCKED', module: ASURA_TWELVE_CORE_MODULE, version: ASURA_TWELVE_CORE_VERSION, reasons });
const label = (id: AsuraFlowStageId) => ASURA_CAUSAL_FLOW.find((s) => s.id === id)!.label;

export function buildAsuraTwelveCoreReading(input: AsuraTwelveCoreInput): AsuraTwelveCoreReading {
  const reasons: string[] = [];
  for (const [k, v] of Object.entries(input.gates ?? {})) if (!PASS.has(String(v))) reasons.push('GATE_NOT_PASSED:' + k);
  const g = input.grid;
  if (!g) reasons.push('GRID_MISSING');
  else {
    let ok = false;
    try { ok = g.verified === true && recomputeTwentyFiveGridVerified(g); } catch { ok = false; }
    if (!ok) reasons.push('GRID_NOT_VERIFIED');
  }
  if (reasons.length || !g) return blocked(reasons);

  const firstRow = g.firstRow.map(pad2).join('、');
  const all = g.matrix.flat();
  const distinct = new Set(all).size;
  const center = pad2(g.matrix[2][2]);
  const throughCenter = GRID_LINES.filter((l) => l.cells.some(([r, c]) => r === 2 && c === 2)).length;
  const lp = input.lifeCode?.cards.find((c) => c.id === 'lifePath')?.final_value;
  const lifePath = typeof lp === 'number' ? lp : null;

  const seg = (stage: AsuraFlowStageId, category: AsuraReadingCategory, cores: AsuraCoreId[], text: string, basis: string): AsuraTwelveCoreSegment =>
    ({ stage, stageLabel: label(stage), category, cores, text, basis });

  const segments: AsuraTwelveCoreSegment[] = [
    seg('realm1', '已知事實', ['listen', 'look'],
      '你的生日拆出五個數：' + firstRow + '。二十五格，十二條線，條條加總 ' + g.commonSum + '。這是算出來的，我只照讀，不改一個數。',
      '二十五宮格引擎已驗證輸出（唯讀）'),
    ...(lifePath !== null ? [seg('realm1', '已知事實', ['listen', 'precise'],
      '另一套算法給的主數是 ' + lifePath + '。兩套數並列，我不拿一套去改另一套。',
      '西方生命密碼引擎輸出（唯讀）')] : []),
    seg('realm1', '行為觀察', ['look', 'act'],
      '你說過什麼、做過什麼，我手上沒有。數字不會替你出手。以事驗人，要驗的是你接下來的選擇。',
      '尚無行為資料；本模組不代填、不猜'),
    seg('realm2', '合理推論', ['precise', 'fast', 'ruthless'],
      '準，先準在事實：盤上能確定的只有結構，' + distinct + ' 個不同的數輪流坐滿二十五格。數字的吉凶意義還沒核准，我不硬扣——硬扣就是編造。快是不拖，狠是砍掉自己的猶豫，不是砍別人。',
      '只用結構事實；數字判讀規則待核准'),
    seg('realm3', '合理推論', ['space', 'distance', 'time'],
      '中央那格坐 ' + center + '，' + throughCenter + ' 條線都穿過它，位置最擠，牽動最多。盤只給得出空間；人與人的距離、你過去怎麼做、現在手上有什麼，要你自己的經歷補上。',
      '中央格與穿過的線數（已驗證矩陣）'),
    seg('causal', '合理推論', ['look', 'act', 'distance', 'time'],
      '果由行為來，行為由選擇來。生日排出的是起點，不是判決。言行對得上，因緣才看得清；對不上，先查自己，再查別人。',
      '十二核心因果流程（聽看行＋距離＋時間）'),
    seg('outcome', '尚未確定的未來可能性', ['fast', 'precise', 'time'],
      '往下走有兩條：看清了就動，事情照你的手走；拖著不動，局面會替你決定。哪一條成真，現在沒人能斷言，我也不斷言。怎麼選，是你的事。',
      '推演，不是預言；選擇權在客戶'),
    seg('reflection', '宗教或哲學觀點', ['break', 'none', 'void'],
      '破其執，無其我，空納萬物。贏了不必居功，輸了不必記恨；苦樂都會來，別被它綁住。這是使用者原創的思想，暫定版，不是經典原文。',
      '第四境（' + ASURA_REALM4_PROVISIONAL_LABEL + '）'),
  ];

  const hits = segments.flatMap((s) => asuraTwelveCoreForbiddenHits(s.text).map((h) => s.stage + ':' + h));
  if (hits.length) return blocked(hits.map((h) => 'FORBIDDEN_TERM:' + h));

  return {
    status: 'OK', module: ASURA_TWELVE_CORE_MODULE, version: ASURA_TWELVE_CORE_VERSION, segments,
    originLabel: ASURA_TWELVE_CORE_ORIGIN.label, provisionalRealms: ['realm4'], realm4Label: ASURA_REALM4_PROVISIONAL_LABEL,
    note: '以上依已驗證的數字與十二核心規則推演，不是必然預言；怎麼做，由你決定。',
  };
}
