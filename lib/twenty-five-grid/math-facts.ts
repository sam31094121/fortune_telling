/**
 * 二十五宮格 × AI 老師「專業數學面向」：只做可重算的數學事實（排列、奇偶、位數和、位置對稱、列欄生剋、中央格與線、八字對照事實）。
 * 不含任何命理判讀；命理對應規則仍待威諺核准（config.ts 開關預設關閉）。所有數字都從已驗證結果即時算出，沒有寫死任何客戶答案。
 */
import { assertVerifiedTwentyFiveGrid, digitSum, ELEMENTS, GRID_LINES, pad2, type Element, type TwentyFiveGridResult } from './engine';
import { relationOf, type Relation } from './statistics';

export type MathFactCategory = '線結構' | '奇偶分布' | '位數和' | '位置對稱' | '列欄生剋' | '中央格與線' | '八字對照';
export interface MathFact { category: MathFactCategory; text: string; basis: string }
/** 八字延伸層提供的事實（由本站八字模組計算）；只用來並列對照，不推論。 */
export interface BaziCrossFacts { dayMasterStem: string; dayMasterElement: string; pillars: { label: string; ganZhi: string }[]; currentDaYun: string | null; currentFlowYear: { year: number; ganZhi: string } | null }

const ORD = ['一', '二', '三', '四', '五'];
const sortKey = (xs: number[]) => [...xs].sort((a, b) => a - b).join(',');

export function buildGridMathFacts(result: TwentyFiveGridResult, bazi?: BaziCrossFacts | null): MathFact[] {
  assertVerifiedTwentyFiveGrid(result);
  const { matrix, elements, firstRow } = result;
  const facts: MathFact[] = [];
  const at = (r: number, c: number) => matrix[r][c];
  const lineVals = GRID_LINES.map((l) => ({ line: l, values: l.cells.map(([r, c]) => at(r, c)) }));
  const perm = lineVals.filter((x) => sortKey(x.values) === sortKey(firstRow)).length;
  facts.push({ category: '線結構', text: '12 條線中有 ' + perm + ' 條，五個數恰好是第一排 ' + firstRow.map(pad2).join('、') + ' 的重新排列（同一組數，只是順序不同）。', basis: '逐線排序後與第一排比對' });
  const diag = lineVals.filter((x) => x.line.kind === 'diagonal').map((x) => x.line.label + ' ' + x.values.map(pad2).join('-'));
  facts.push({ category: '線結構', text: '兩條對角線：' + diag.join('；') + '。', basis: 'matrix 對角線取值' });

  const all = matrix.flat();
  const odd = all.filter((v) => v % 2 === 1).length;
  facts.push({ category: '奇偶分布', text: '25 格中奇數 ' + odd + ' 格、偶數 ' + (25 - odd) + ' 格；第一排奇數 ' + firstRow.filter((v) => v % 2 === 1).length + ' 個，每條線的奇偶個數都與第一排相同（因為每條線用的是同一組數）。', basis: '逐格 mod 2 計數' });
  const rowOdd = matrix.map((row) => row.filter((v) => v % 2 === 1).length);
  facts.push({ category: '奇偶分布', text: '各橫排奇數個數：' + rowOdd.map((n, i) => '第' + ORD[i] + '排 ' + n).join('、') + '。', basis: '逐排 mod 2 計數' });

  const ds = all.map(digitSum);
  const dsRow = firstRow.map(digitSum);
  const hist = new Map<number, number>(); ds.forEach((d) => hist.set(d, (hist.get(d) ?? 0) + 1));
  facts.push({ category: '位數和', text: '第一排各數的位數和：' + firstRow.map((v, i) => pad2(v) + '→' + dsRow[i]).join('、') + '；全盤 25 格位數和總計 ' + ds.reduce((s, d) => s + d, 0) + '（＝第一排位數和 ' + dsRow.reduce((s, d) => s + d, 0) + ' × 5）。', basis: '各位數相加，不涉五行' });
  facts.push({ category: '位數和', text: '位數和分布：' + [...hist.entries()].sort((a, b) => a[0] - b[0]).map(([d, n]) => d + '（' + n + ' 格）').join('、') + '。', basis: '位數和計數' });

  const groups = firstRow.map((v, k) => { const pos: [number, number][] = []; for (let r = 0; r < 5; r++) pos.push([r, (k - 2 * r + 50) % 5]); return { v, k, pos }; });
  const knightOk = groups.every((g) => g.pos.every(([r, c]) => at(r, c) === g.v) && g.pos.slice(1).every(([r, c], i) => r - g.pos[i][0] === 1 && (g.pos[i][1] - c + 5) % 5 === 2));
  facts.push({ category: '位置對稱', text: knightOk ? '第一排每個數往下一排都移到「下 1 列、左 2 欄」（超出左邊從右邊接回），像西洋棋的馬步；所以同一個數在每一橫排、每一直排各出現一次。' : '位置規律比對未通過。', basis: '列＋1、欄−2（mod 5）逐格比對' });
  facts.push({ category: '位置對稱', text: '例：第一排第 1 個數 ' + pad2(groups[0].v) + ' 位於第 ' + groups[0].pos.map(([r, c]) => r * 5 + c + 1).join('、') + ' 格。', basis: '馬步位置列表' });

  const rel = (a: Element, b: Element): Relation => relationOf(a, b);
  const rowSeq = elements.map((row) => row.slice(1).map((e, i) => rel(row[i], e)));
  const rowAllSheng = rowSeq.every((s) => s.every((x) => x === '相生'));
  facts.push({ category: '列欄生剋', text: rowAllSheng ? '每一橫排左→右相鄰兩格都是「相生」（木→火→土→金→水的次序）。' : '橫排相鄰關係：' + rowSeq.map((s, i) => '第' + ORD[i] + '排 ' + s.join('/')).join('；'), basis: '固定五行宮位表＋相生相剋次序' });
  const colSeq = [0, 1, 2, 3, 4].map((c) => [1, 2, 3, 4].map((r) => rel(elements[r - 1][c], elements[r][c])));
  const colAllKe = colSeq.every((s) => s.every((x) => x === '相剋'));
  facts.push({ category: '列欄生剋', text: colAllKe ? '每一直排上→下相鄰兩格都是「相剋」（隔一位的次序）。' : '直排相鄰關係：' + colSeq.map((s, i) => '第' + ORD[i] + '直 ' + s.join('/')).join('；'), basis: '固定五行宮位表＋相生相剋次序' });

  const through = GRID_LINES.filter((l) => l.cells.some(([r, c]) => r === 2 && c === 2));
  facts.push({ category: '中央格與線', text: '中央第 13 格 ' + pad2(at(2, 2)) + '（' + elements[2][2] + '位）同時在 ' + through.length + ' 條線上：' + through.map((l) => l.label).join('、') + '；是唯一同時屬於橫、直、兩條對角線的格。', basis: 'GRID_LINES 位置比對' });
  const cIdx = firstRow.indexOf(at(2, 2));
  facts.push({ category: '中央格與線', text: '中央格的數是第一排第 ' + (cIdx + 1) + ' 個數；它在 12 條線的每一條各出現一次。', basis: '第一排索引＋線內計數' });

  if (bazi) {
    const el = bazi.dayMasterElement as Element;
    const n = ELEMENTS.includes(el) ? elements.flat().filter((e) => e === el).length : 0;
    facts.push({ category: '八字對照', text: '八字日主 ' + bazi.dayMasterStem + '（' + bazi.dayMasterElement + '）；二十五宮格中標' + bazi.dayMasterElement + '的宮位有 ' + n + ' 格，中央格位屬' + elements[2][2] + '。兩者並列，不互相推論。', basis: '八字延伸層（由本站八字模組計算）＋固定五行宮位表' });
    facts.push({ category: '八字對照', text: '四柱 ' + bazi.pillars.map((p) => p.label + p.ganZhi).join('、') + (bazi.currentDaYun ? '；目前大運 ' + bazi.currentDaYun : '') + (bazi.currentFlowYear ? '；' + bazi.currentFlowYear.year + ' 流年 ' + bazi.currentFlowYear.ganZhi : '') + '。宮格數字不參與八字計算。', basis: '八字模組輸出原樣引用' });
  }
  return facts;
}
