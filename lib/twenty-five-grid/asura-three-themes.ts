/**
 * 二十五宮格 × 阿修羅三主題話術（AsuraTwelveCoreFourRealms Draft 1.0 的話術模組，2026-12-13）
 *
 * 規格對照：使用者要求「命宮、事業宮、財運宮優先」。畫面上宮位名、星曜名、干支、十二神屬阿修羅禁詞
 * （lib/asura-display-alias.ts），所以畫面只顯示白話主題：你自己／戰功／錢袋；程式內部 id 用 self／merit／purse。
 *
 * 只讀不算：數字一律取自二十五宮格引擎已驗證輸出（firstRow、elements、lineSums、commonSum），
 * 先過既有獨立驗算閘門 recomputeTwentyFiveGridVerified；不是 PASS＝BLOCKED，不出任何解讀。
 * 不新增公式、不改 engine.ts／verifier.ts；不作吉凶判定。
 *
 * 主題對應（暫定，待威諺細修；威諺 2026-12-14 11:56 暫定接受；status=PROVISIONAL_PENDING_REFINEMENT）：沿用既有平台自訂生命敘事模型 FIVE_ELEMENT_LIFE_CYCLE
 *   你自己 ← 木格（起點：出生、萌芽、生命起點）；戰功 ← 火格（成長：成長、發展、行動力量）；錢袋 ← 土格（成熟：累積、穩定根基）。
 * 出處標籤鐵律：只有原文可在專案內逐字核對時才寫「出自《…》」並附原文；否則一律「來源待核」。絕不編造出處。
 *   目前《春秋繁露》〈五行相生〉在專案登記為「原文逐字待補」，所以本模組一律標「來源待核」。
 */
import { GRID_LINES, pad2, recomputeTwentyFiveGridVerified, type Element, type TwentyFiveGridResult } from './engine';
import { FIVE_ELEMENT_LIFE_CYCLE, GENERATION_ORDER_SOURCE, LIFE_CYCLE_LABEL } from './life-cycle';
import { asuraTwelveCoreForbiddenHits } from '../asura/twelve-core-reading';
import { ASURA_TWELVE_REALM_WISDOM, ASURA_TWELVE_REALM_WISDOM_ORIGIN } from '../asura/twelve-realm-wisdom';
import type { AsuraCoreId } from '../asura/twelve-core-four-realms';

export type AsuraThemeId = 'self' | 'merit' | 'purse';
export const ASURA_THEME_MAPPING_STATUS = 'PROVISIONAL_PENDING_REFINEMENT' as const;
export const ASURA_THEME_MAPPING_LABEL = '主題對應暫定，待威諺細修' as const;
export const SOURCE_PENDING_LABEL = '來源待核' as const;

/** 規格名（只在文件／程式內部，畫面不顯示）→ 白話主題。 */
export const ASURA_THEMES: ReadonlyArray<{ id: AsuraThemeId; specName: string; title: string; element: Element; wisdomCore: AsuraCoreId }> = Object.freeze([
  Object.freeze({ id: 'self' as const, specName: '命宮', title: '你自己', element: '木' as Element, wisdomCore: 'listen' as AsuraCoreId }),
  Object.freeze({ id: 'merit' as const, specName: '事業宮', title: '戰功', element: '火' as Element, wisdomCore: 'act' as AsuraCoreId }),
  Object.freeze({ id: 'purse' as const, specName: '財運宮', title: '錢袋', element: '土' as Element, wisdomCore: 'precise' as AsuraCoreId }),
]);

export type AsuraSourceKind = 'ENGINE' | 'PLATFORM' | 'USER_ORIGINAL' | 'SOURCE_PENDING' | 'CLASSICAL_VERIFIED';
export interface AsuraThemeLine { text: string; sourceKind: AsuraSourceKind; sourceLabel: string; quote?: string }
export interface AsuraThemeReading { id: AsuraThemeId; title: string; number: string; element: Element; lines: AsuraThemeLine[] }
export type AsuraThreeThemes =
  | { status: 'OK'; mappingStatus: typeof ASURA_THEME_MAPPING_STATUS; mappingLabel: string; themes: AsuraThemeReading[]; note: string }
  | { status: 'BLOCKED'; reasons: string[] };

const SOURCE_PENDING_CHUNQIU = SOURCE_PENDING_LABEL + '：' + GENERATION_ORDER_SOURCE.title + '（登記 ' + GENERATION_ORDER_SOURCE.id + '，原文逐字待補）';

export function buildAsuraThreeThemes(g: TwentyFiveGridResult | null | undefined): AsuraThreeThemes {
  if (!g) return { status: 'BLOCKED', reasons: ['GRID_MISSING'] };
  let ok = false;
  try { ok = g.verified === true && recomputeTwentyFiveGridVerified(g); } catch { ok = false; }
  if (!ok) return { status: 'BLOCKED', reasons: ['GRID_NOT_VERIFIED'] };

  const themes: AsuraThemeReading[] = [];
  for (const t of ASURA_THEMES) {
    const col = g.elements[0].indexOf(t.element);
    if (col < 0) return { status: 'BLOCKED', reasons: ['ELEMENT_MISSING:' + t.element] };
    const num = pad2(g.firstRow[col]);
    const through = g.lineSums.filter((l) => GRID_LINES.find((x) => x.id === l.id)?.cells.some(([r, c]) => r === 0 && c === col));
    const allSame = through.every((l) => l.total === g.commonSum);
    const cycle = FIVE_ELEMENT_LIFE_CYCLE.find((c) => c.element === t.element)!;
    const wisdom = ASURA_TWELVE_REALM_WISDOM.find((w) => w.coreId === t.wisdomCore)!;
    const lines: AsuraThemeLine[] = [
      { text: t.title + '坐第一列的' + t.element + '格，數字 ' + num + '。穿過這格的線有 ' + through.length + ' 條，每條加總' + (allSame ? '都是 ' + g.commonSum : '不一致，不解讀') + '。數字照讀，一個不改。',
        sourceKind: 'ENGINE', sourceLabel: '二十五宮格引擎已驗證輸出（唯讀）' },
      { text: t.element + '在生命敘事裡是「' + cycle.stage + '」：' + cycle.keywords + '。這是本站整理的敘事，不拿來斷吉凶。',
        sourceKind: 'PLATFORM', sourceLabel: LIFE_CYCLE_LABEL },
      { text: t.element + '生' + cycle.next + '：' + t.title + '的力氣會往下一格走，不會停在原地。往哪裡用，看你的選擇。',
        sourceKind: 'SOURCE_PENDING', sourceLabel: SOURCE_PENDING_CHUNQIU },
      { text: wisdom.name + '：' + wisdom.line + '。',
        sourceKind: 'USER_ORIGINAL', sourceLabel: ASURA_TWELVE_REALM_WISDOM_ORIGIN.label },
    ];
    themes.push({ id: t.id, title: t.title, number: num, element: t.element, lines });
  }
  const hits = themes.flatMap((t) => [t.title, ...t.lines.map((l) => l.text)]).flatMap((x) => asuraTwelveCoreForbiddenHits(x));
  if (hits.length) return { status: 'BLOCKED', reasons: hits.map((h) => 'FORBIDDEN_TERM:' + h) };
  return { status: 'OK', mappingStatus: ASURA_THEME_MAPPING_STATUS, mappingLabel: ASURA_THEME_MAPPING_LABEL, themes,
    note: '只讀已驗證的數字；不新增公式、不斷吉凶。標「來源待核」的句子，原文還沒逐字核對。' };
}