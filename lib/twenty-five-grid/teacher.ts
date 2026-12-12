/**
 * 二十五宮格 AI 老師專業解析（離線、規則式，不呼叫任何 AI API）。
 * 驗證閘門：只有 verified === true 且重算通過才產生解析；否則拋出 TWENTY_FIVE_GRID_VERIFICATION_FAILED。
 * 只引用已驗證的數學結果；命理對應規則尚未核可的部分一律回「規則待核可」，不補寫。
 */
import { assertVerifiedTwentyFiveGrid, pad2, type TwentyFiveGridResult } from './engine';
import { computeTwentyFiveGridStatistics } from './statistics';

export const RULE_PENDING = '規則待核可';
export interface TeacherFact { text: string; basis: string }
export interface PendingRule { topic: string; status: typeof RULE_PENDING }

export function buildTwentyFiveGridTeacher(result: TwentyFiveGridResult) {
  assertVerifiedTwentyFiveGrid(result);
  const s = computeTwentyFiveGridStatistics(result);
  const { a, b, c, d } = result.parts;
  const facts: TeacherFact[] = [
    { text: '生日拆成 ' + [a, b, c, d].map(pad2).join('、') + '，相加 ' + result.partsSum + '，位數相加得第五格 ' + pad2(result.fifth) + '。', basis: '引擎 TWENTY_FIVE_GRID_V1 第一排規則' },
    { text: '第一排 ' + result.firstRow.map(pad2).join('｜') + '，往下每排向左循環兩格。', basis: '引擎循環公式' },
    { text: '12 條線（5 橫、5 直、2 斜）逐條實算，全部等於 ' + result.commonSum + '。', basis: '驗證閘門重算 12 線加總' },
    { text: '中央第 13 格是 ' + s.center.display + '，宮位屬' + s.center.element + '。', basis: 'matrix[2][2]／elements[2][2]' },
    { text: '五個基礎數各在盤上出現 5 次，每條線各用一次。', basis: '循環排列的結構事實（非解讀）' },
    { text: '五行在每條線上各出現一次；橫向相鄰全是相生、直向相鄰全是相剋。', basis: '生剋統計（relationOf 逐對計算）' },
  ];
  if (new Set(result.firstRow).size < 5) facts.push({ text: '第一排有重複的數字，所以同一數字在盤上超過 5 次。', basis: '數字出現次數統計' });
  const pending: PendingRule[] = ['二十五宮格數字的命理意義', '中央格的命理意義', '重複數字的命理意義', '五行宮位對個人的判讀'].map((topic) => ({ topic, status: RULE_PENDING }));
  return { facts, pending, note: '本層只陳述已驗證的計算結果；命理判讀要有核可的對應規則才會開啟。' };
}
