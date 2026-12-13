/**
 * 二十五宮格 AI 老師專業解析（離線、規則式，不呼叫任何 AI API）。
 * 驗證閘門：只有 verified === true 且獨立驗算器重算通過才產生解析；否則拋出 TWENTY_FIVE_GRID_VERIFICATION_FAILED。
 * 輸出分四類，不可混寫：數學計算事實／五行傳統概念／平台自訂象徵模型／尚未驗證的命理推論。
 * 十二線等和是公式的數學結構，不是命運的證明；本層不把它說成命運必然。
 */
import { assertVerifiedTwentyFiveGrid, pad2, type TwentyFiveGridResult } from './engine';
import { computeTwentyFiveGridStatistics } from './statistics';
import { FIVE_ELEMENT_LIFE_CYCLE, GENERATION_ORDER_SOURCE, LIFE_CYCLE_LABEL } from './life-cycle';
import { TWENTY_FIVE_GRID_INTERPRETATION_ENABLED } from './config';

export const RULE_PENDING = '規則待核可（待威諺核准）';
export interface TeacherItem { text: string; basis: string }
export interface TeacherCategory { id: 'math' | 'tradition' | 'platform' | 'unverified'; title: string; label: string; items: TeacherItem[] }
export interface PendingRule { topic: string; status: typeof RULE_PENDING }

export function buildTwentyFiveGridTeacher(result: TwentyFiveGridResult) {
  assertVerifiedTwentyFiveGrid(result);
  const s = computeTwentyFiveGridStatistics(result);
  const { a, b, c, d } = result.parts;
  const math: TeacherItem[] = [
    { text: '生日拆成 ' + [a, b, c, d].map(pad2).join('、') + '，相加 ' + result.partsSum + '，各位數字相加一次得第五格 ' + pad2(result.fifth) + '。', basis: '引擎 TWENTY_FIVE_GRID_V1 第一排規則' },
    { text: '第一排 ' + result.firstRow.map(pad2).join('｜') + '，往下每排向左循環兩格。', basis: '引擎循環公式' },
    { text: '12 條線（5 橫、5 直、2 斜）逐條實算，全部等於 ' + result.commonSum + '。這是公式的數學結構，不是命運的證明。', basis: '獨立驗算器重算 12 線加總' },
    { text: '中央第 13 格是 ' + s.center.display + '，在盤上的位置屬' + s.center.element + '。', basis: 'matrix[2][2]／固定五行宮位表' },
    { text: '第一排的五個數各在盤上出現 5 次，每條線各用一次；數字出現次數只是計數，不代表五行強弱。', basis: '循環排列的結構事實（非解讀）' },
  ];
  if (new Set(result.firstRow).size < 5) math.push({ text: '第一排有重複的數字，所以同一數字在盤上超過 5 次。', basis: '數字出現次數統計' });
  const tradition: TeacherItem[] = [
    { text: '五行相生次序：木生火、火生土、土生金、金生水、水生木。', basis: GENERATION_ORDER_SOURCE.title + '（' + GENERATION_ORDER_SOURCE.status + '：待查核）' },
    { text: '五行相剋次序：木剋土、土剋水、水剋火、火剋金、金剋木。', basis: GENERATION_ORDER_SOURCE.title + '（' + GENERATION_ORDER_SOURCE.status + '：待查核）' },
    { text: '本站只取生剋次序；不取任何「數字配五行」的說法，也不是八字四柱計算。', basis: GENERATION_ORDER_SOURCE.supports },
  ];
  const platform: TeacherItem[] = FIVE_ELEMENT_LIFE_CYCLE.map((x) => ({ text: x.element + '：' + x.stage + '（' + x.keywords + '），下一站是' + x.next + '。', basis: LIFE_CYCLE_LABEL }));
  const pending: PendingRule[] = ['二十五宮格數字的命理意義', '中央格的命理意義', '重複數字的命理意義', '五行宮位對個人的判讀'].map((topic) => ({ topic, status: RULE_PENDING }));
  const unverified: TeacherItem[] = pending.map((p) => ({ text: p.topic + '：' + p.status, basis: '尚無核可的命理對應規則，不編造；清單見 待核准清單.md' }));
  const categories: TeacherCategory[] = [
    { id: 'math', title: '數學計算事實', label: '可重算、可驗證', items: math },
    { id: 'tradition', title: '五行傳統概念', label: '只含生剋次序；來源登記待查核', items: tradition },
    { id: 'platform', title: '平台自訂象徵模型', label: LIFE_CYCLE_LABEL, items: platform },
    { id: 'unverified', title: '尚未驗證的命理推論', label: RULE_PENDING, items: unverified },
  ];
  return { categories, pending, interpretationEnabled: TWENTY_FIVE_GRID_INTERPRETATION_ENABLED, note: '本層只陳述已驗證的計算結果；命理判讀要有核可的對應規則才會開啟。' };
}
