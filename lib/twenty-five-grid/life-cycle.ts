/**
 * FiveElementLifeCycle：平台自訂生命敘事模型（本站整理），不是傳統八字的判定。
 * 五行相生次序依專案來源登記 S-CHUNQIU-FANLU-WUXING（《春秋繁露》〈五行相生〉，頁碼與底本待人工查核；
 * 該登記註明只支持五行關係次序，不支持任何數字五行配法）。
 */
import type { Element } from './engine';

export const LIFE_CYCLE_LABEL = '平台自訂生命敘事模型（本站整理，非傳統八字判定）';
export const FIVE_ELEMENT_LIFE_CYCLE: ReadonlyArray<{ element: Element; stage: string; keywords: string; next: Element }> = [
  { element: '木', stage: '起點', keywords: '出生、萌芽、生命起點', next: '火' },
  { element: '火', stage: '成長', keywords: '成長、發展、行動力量', next: '土' },
  { element: '土', stage: '成熟', keywords: '成熟、累積、穩定根基', next: '金' },
  { element: '金', stage: '收斂', keywords: '收斂、沉澱、整理成果', next: '水' },
  { element: '水', stage: '再生', keywords: '智慧、傳承、未來與再生', next: '木' },
];
export const GENERATION_ORDER_SOURCE = {
  id: 'S-CHUNQIU-FANLU-WUXING',
  title: '漢・董仲舒《春秋繁露》〈五行相生〉',
  registry: 'docs/技能戰鬥檔案/易經/易經技能檔.md（來源登記 S-CHUNQIU-FANLU-WUXING）',
  status: '來源已登記，頁碼與底本待人工查核；原文逐字待補；待威諺核准',
  supports: '只支持「木生火、火生土、土生金、金生水、水生木」次序，不支持數字配五行',
} as const;
