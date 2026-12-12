/**
 * 二十五宮格 × 阿修羅命魂解讀（沿用既有阿修羅語氣：看字說意境、快狠準、不討好不編造）。
 * 只讀已驗證資料（走驗證閘門）；經典句只用 lib/asura-karmic-cycle.ts 已登記、測試逐字比對過的專案語料（唯讀引用，不改原檔）。
 * 白話句標「平台白話解讀（本站整理，非古籍原文）」；象徵敘事不是命運預測；不修改宮格數字與規則。
 */
import { KARMIC_PLATFORM_LABEL, KARMIC_SOURCES } from '../asura-karmic-cycle';
import { assertVerifiedTwentyFiveGrid, pad2, type TwentyFiveGridResult } from './engine';
import { computeTwentyFiveGridStatistics } from './statistics';
import { GENERATION_ORDER_SOURCE } from './life-cycle';
import { APPROVAL_PENDING_LABEL } from './config';

export function buildTwentyFiveGridAsura(result: TwentyFiveGridResult) {
  assertVerifiedTwentyFiveGrid(result);
  const s = computeTwentyFiveGridStatistics(result);
  const lines = [
    { mode: '看', text: result.commonSum + '。十二條線，條條同數。這是公式排出來的結構，不是命運的證明。', basis: '12 線實算等和' },
    { mode: '聽', text: '你的生日只給了五個數：' + result.firstRow.map(pad2).join('、') + '。盤上二十五格，沒有第六個數。', basis: '第一排＝生日拆分＋第五格' },
    { mode: '心', text: '中央坐的是 ' + s.center.display + '，在' + s.center.element + '位。位置是排出來的，意義要等規則核可。', basis: '中央第 13 格；判讀規則待核可' },
    { mode: '快', text: '橫看相生，直看相剋。生與剋同在一張盤上——果，又成了下一個因。', basis: '生剋統計＋因果循環語料（見出處）' },
  ];
  const cycle = KARMIC_SOURCES.find((x) => x.id === 'ABHIDHARMAKOSA-10');
  const sources: { title: string; quote: string | null; where: string; status: string; approval?: string }[] = [
    ...(cycle ? [{ title: cycle.title, quote: cycle.quote, where: cycle.repoFile + '｜' + cycle.repoLocation, status: cycle.statusLabel }] : []),
    { title: GENERATION_ORDER_SOURCE.title, quote: null, where: GENERATION_ORDER_SOURCE.registry, status: GENERATION_ORDER_SOURCE.status, approval: APPROVAL_PENDING_LABEL },
    { title: '二十五宮格數字與命理對應的傳統出處', quote: null, where: '—', status: '待補', approval: APPROVAL_PENDING_LABEL },
  ];
  return { label: KARMIC_PLATFORM_LABEL, lines, sources, note: '以上是數字象徵的自我對照，不是已驗證的命運預測。' };
}
