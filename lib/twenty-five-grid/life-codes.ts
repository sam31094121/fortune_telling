/**
 * 生命三密碼（只讀顯示層）：全部數字直接取自 TwentyFiveGridEngine 的輸出欄位，不新增任何公式、不改引擎。
 * - 投胎密碼＝第一排五格（木火土金水）：result.firstRow，五行取 result.elements[0]。
 * - 終身生命密碼＝十二線共同總和：result.commonSum。
 * - 終身幸運密碼＝第五格（水）：result.fifth。
 * - 算式列＝引擎欄位 parts（a,b,c,d）、partsSum、fifth、commonSum 的原樣呈現；位數拆解只是把 partsSum 這個引擎欄位逐位寫出。
 * 只有在既有驗證閘門（assertVerifiedTwentyFiveGrid）通過、且所需欄位都在時才輸出；缺欄位就回傳 null，不補算。
 */
import { ELEMENTS, assertVerifiedTwentyFiveGrid, pad2, type Element, type TwentyFiveGridResult } from './engine';

export interface LifeCodeCell { element: Element; value: number; display: string }
export interface LifeCodes {
  birthCode: LifeCodeCell[];
  lifeCode: { value: number; display: string };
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
  return {
    birthCode,
    lifeCode: { value: result.commonSum, display: String(result.commonSum) },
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
