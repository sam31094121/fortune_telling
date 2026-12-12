/**
 * 二十五宮格 × 阿修羅「分層回應」：同一個阿修羅（不另立人格），依使用者正在看或點的內容換話：
 * 總覽／某一格／某個數／某一條線／某個五行／八字延伸層。仍用 看／聽／心／快 節奏。
 * 每句只引用已驗證資料（經驗證閘門＋本檔即時計算）；出處沿用 buildTwentyFiveGridAsura 的出處晶片，缺者標「待補」。
 */
import { assertVerifiedTwentyFiveGrid, GRID_LINES, pad2, type Element, type TwentyFiveGridResult } from './engine';
import { computeTwentyFiveGridStatistics, relationOf } from './statistics';
import { FIVE_ELEMENT_LIFE_CYCLE } from './life-cycle';
import { buildTwentyFiveGridAsura } from './asura';
import type { BaziCrossFacts } from './math-facts';

export type AsuraContext =
  | { kind: 'overview' }
  | { kind: 'cell'; index: number }
  | { kind: 'number'; value: number }
  | { kind: 'line'; id: string }
  | { kind: 'element'; element: Element }
  | { kind: 'bazi'; facts: BaziCrossFacts };
export interface AsuraContextLine { mode: '看' | '聽' | '心' | '快'; text: string; basis: string }
export interface AsuraContextView { context: AsuraContext['kind']; title: string; lines: AsuraContextLine[]; sources: ReturnType<typeof buildTwentyFiveGridAsura>['sources']; label: string; note: string }

const TITLES: Record<AsuraContext['kind'], string> = { overview: '總覽', cell: '這一格', number: '這個數', line: '這一條線', element: '這個五行', bazi: '八字延伸層' };

export function buildAsuraContext(result: TwentyFiveGridResult, ctx: AsuraContext): AsuraContextView {
  assertVerifiedTwentyFiveGrid(result);
  const base = buildTwentyFiveGridAsura(result);
  const s = computeTwentyFiveGridStatistics(result);
  let lines: AsuraContextLine[];
  if (ctx.kind === 'cell' || ctx.kind === 'number') {
    const cell = ctx.kind === 'cell' ? s.cells[ctx.index - 1] : s.cells.find((c) => c.value === ctx.value);
    if (!cell) throw new Error('INVALID_CONTEXT');
    const f = s.frequency.find((x) => x.value === cell.value)!;
    const through = s.lines.filter((l) => l.positions.includes(cell.index));
    lines = [
      { mode: '看', text: '第 ' + cell.index + ' 格，' + cell.display + '。第 ' + cell.row + ' 排、第 ' + cell.col + ' 直，' + cell.element + '位。', basis: '已驗證矩陣與固定五行宮位' },
      { mode: '聽', text: cell.display + ' 在盤上出現 ' + f.count + ' 次：第 ' + f.positions.join('、') + ' 格。', basis: '同數位置計數' },
      { mode: '心', text: '穿過這格的線有 ' + through.length + ' 條，每條加總都是 ' + result.commonSum + '。', basis: '12 線實算等和' },
      { mode: '快', text: '數是排出來的，意義等規則核可。先看清位置。', basis: '判讀規則待威諺核准' },
    ];
  } else if (ctx.kind === 'line') {
    const l = s.lines.find((x) => x.id === ctx.id);
    if (!l) throw new Error('INVALID_CONTEXT');
    lines = [
      { mode: '看', text: l.label + '：' + l.values.map(pad2).join('、') + '。', basis: '已驗證矩陣取值' },
      { mode: '聽', text: '加起來 ' + l.total + '，跟其他 11 條一樣。', basis: '12 線實算等和' },
      { mode: '心', text: '五行依序是 ' + l.elements.join('、') + '，五行各一。', basis: '固定五行宮位表' },
      { mode: '快', text: '同一組五個數，換個順序而已。', basis: '線內數字與第一排比對' },
    ];
  } else if (ctx.kind === 'element') {
    const d = s.elementDistribution.find((x) => x.element === ctx.element);
    const stage = FIVE_ELEMENT_LIFE_CYCLE.find((x) => x.element === ctx.element);
    if (!d || !stage) throw new Error('INVALID_CONTEXT');
    lines = [
      { mode: '看', text: ctx.element + '位 ' + d.count + ' 格：第 ' + d.positions.join('、') + ' 格。', basis: '固定五行宮位表' },
      { mode: '聽', text: '坐在' + ctx.element + '位的數：' + d.values.map(pad2).join('、') + '。', basis: '已驗證矩陣取值' },
      { mode: '心', text: ctx.element + '生' + stage.next + '。這是相生次序，不是你的命。', basis: '相生次序（來源待威諺核准）' },
      { mode: '快', text: '位置固定，數字隨生日變。', basis: '宮位表固定＋第一排來自生日' },
    ];
  } else if (ctx.kind === 'bazi') {
    const b = ctx.facts;
    const n = result.elements.flat().filter((e) => e === b.dayMasterElement).length;
    lines = [
      { mode: '看', text: '這層是八字模組算的：日主 ' + b.dayMasterStem + '，屬' + b.dayMasterElement + '。', basis: '八字延伸層（由本站八字模組計算）' },
      { mode: '聽', text: '四柱 ' + b.pillars.map((p) => p.ganZhi).join('、') + (b.currentDaYun ? '；大運走 ' + b.currentDaYun : '') + '。', basis: '八字模組輸出原樣引用' },
      { mode: '心', text: '宮格上標' + b.dayMasterElement + '的有 ' + n + ' 格。兩套算法並列，不互相推論。', basis: '固定五行宮位表計數' },
      { mode: '快', text: '八字歸八字，宮格歸宮格。', basis: '兩模組資料來源不同' },
    ];
  } else {
    lines = base.lines as AsuraContextLine[];
  }
  return { context: ctx.kind, title: TITLES[ctx.kind], lines, sources: base.sources, label: base.label, note: base.note };
}

/** 測試用：某格相鄰四向的生剋（供詳情面板使用）。 */
export function neighborRelations(result: TwentyFiveGridResult, index: number) {
  const r = Math.floor((index - 1) / 5), c = (index - 1) % 5;
  const dirs = [['上', -1, 0], ['下', 1, 0], ['左', 0, -1], ['右', 0, 1]] as const;
  return dirs.filter(([, dr, dc]) => r + dr >= 0 && r + dr < 5 && c + dc >= 0 && c + dc < 5).map(([dir, dr, dc]) => {
    const r2 = r + dr, c2 = c + dc;
    return { dir, index: r2 * 5 + c2 + 1, element: result.elements[r2][c2], relation: relationOf(result.elements[r][c], result.elements[r2][c2]) };
  });
}
export const linesThrough = (index: number) => { const r = Math.floor((index - 1) / 5), c = (index - 1) % 5; return GRID_LINES.filter((l) => l.cells.some(([a, b]) => a === r && b === c)); };
