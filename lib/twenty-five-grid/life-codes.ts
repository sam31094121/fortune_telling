/**
 * 生命三密碼（只讀顯示層）：全部數字直接取自 TwentyFiveGridEngine 的輸出欄位，不新增任何公式、不改引擎。
 * - 投胎密碼＝第一排五格（木火土金水）：result.firstRow，五行取 result.elements[0]。
 * - 終身生命密碼＝十二線共同總和：result.commonSum。
 * - 終身幸運密碼＝第五格（水）：result.fifth。
 * - 算式列＝引擎欄位 parts（a,b,c,d）、partsSum、fifth、commonSum 的原樣呈現；位數拆解只是把 partsSum 這個引擎欄位逐位寫出。
 * 只有在既有驗證閘門（assertVerifiedTwentyFiveGrid）通過、且所需欄位都在時才輸出；缺欄位就回傳 null，不補算。
 */
import { ELEMENTS, assertVerifiedTwentyFiveGrid, pad2, type Element, type TwentyFiveGridResult } from './engine';
import { computeTwentyFiveGridStatistics } from './statistics';

export type GuideKind = 'birth' | 'life' | 'lucky';
export interface GuideStep { positions: number[]; formula: string }

/** Only the verified twelve lines, independent of the optional twenty-pattern selector. */
export function buildCodeGuide(result: TwentyFiveGridResult) {
  const codes = buildLifeCodes(result);
  if (!codes) return null;
  const { lines, cells } = computeTwentyFiveGridStatistics(result);
  const first = lines[0].positions;
  const [a,b,c,d] = codes.birthCode.map(cell => cell.display);
  const fifth = codes.luckyCode;
  return {
    entry: cells.slice(0, 5).map(cell => ({
      index: cell.index, sourceIndex: cell.sourceIndex,
      positions: cells.filter(c => c.sourceIndex === cell.sourceIndex).map(c => c.index),
      delay: 1160,
    })),
    birth: [
      { positions: first.slice(0,1), formula: `年首　${a}${b} → ${a}` },
      { positions: first.slice(0,2), formula: `年尾　${a}${b} → ${a}｜${b}` },
      { positions: first.slice(0,3), formula: `月　${a}＋${b}＋${c}` },
      { positions: first.slice(0,4), formula: '日　' + codes.calc.parts },
      { positions: first, formula: '第五格　' + codes.calc.digits },
      { positions: first, formula: codes.birthCode.map(x => x.display + x.element).join(' · ') },
    ],
    life: lines.map(line => ({
      positions: line.positions, formula: line.label.split('（')[0] + '　' + line.values.map(pad2).join('＋') + '＝' + line.total,
    })),
    lucky: [{ positions: [first[4]], formula: '第五格　' + codes.calc.digits + ' ' + fifth.element }],
  };
}

export interface LifeCodeCell { element: Element; value: number; display: string }
export interface LifeCodes {
  basis: { birth: string; life: string; lucky: string };
  birthCode: LifeCodeCell[];
  lifeCode: { value: number; display: string; numberLabel: string };
  luckyCode: LifeCodeCell;
  calc: { parts: string; partsSum: string; digits: string; fifth: string; total: string };
}

export function buildLifeCodes(result: TwentyFiveGridResult): LifeCodes | null {
  try { assertVerifiedTwentyFiveGrid(result); } catch { return null; }
  const row = result.firstRow;
  const els = result.elements && result.elements[0];
  const p = result.parts;
  if (!Array.isArray(row) || row.length !== 5 || !Array.isArray(els) || els.length !== 5) return null;
  if (!p || ![p.a, p.b, p.c, p.d, result.partsSum, result.fifth, result.commonSum].every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  if (!ELEMENTS.every((e, i) => els[i] === e)) return null;
  if (row[4] !== result.fifth) return null;
  const birthCode = row.map((value, i) => ({ element: els[i] as Element, value, display: pad2(value) }));
  const year = Number(result.birthDate.slice(0, 4));
  const century = Math.floor((year - 1) / 100) + 1;
  const decade = Math.floor(year / 10) * 10;
  return {
    birthCode,
    basis: {
      birth: `${year} 年出生｜第 ${century} 世紀・${decade} 年代（${decade}–${decade + 9}）。那時家裡看重的事，今天還影響你的選擇嗎？西元年拆成 ${pad2(p.a)}、${pad2(p.b)}，加上 ${pad2(p.c)} 月、${pad2(p.d)} 日。總和的各位數只加一次，得到第五格。`,
      life: '第一排五格相加。五橫、五直、兩條對角線，十二線總和相同。',
      lucky: `取第一排第五格 ${pad2(result.fifth)}。水是這一格的固定五行。`,
    },
    lifeCode: { value: result.commonSum, display: String(result.commonSum), numberLabel: String(result.commonSum).padStart(3, '0') },
    luckyCode: birthCode[4],
    calc: {
      parts: [p.a, p.b, p.c, p.d].map(pad2).join('＋') + '＝' + result.partsSum,
      partsSum: String(result.partsSum),
      digits: String(result.partsSum).split('').join('＋') + '＝' + pad2(result.fifth),
      fifth: pad2(result.fifth),
      total: result.partsSum + '＋' + pad2(result.fifth) + '＝' + result.commonSum,
    },
  };
}
