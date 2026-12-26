'use client';

/**
 * 紫微八字神煞／雙盤頁的十神銘牌：只讀後端已排出的十神分數與五行對應，
 * 點閱解說與列印導讀共用 lib/bazi-five-element-asura-reading.ts 的同一份白話。
 */

import { FiveElementOrbit } from './FiveElementOrbit';
import type { FiveElementOrbitItem, FiveElementOrbitViewModel } from './adapter';
import { getProductElementNameFromTraditional } from '@/lib/five-element-engine';

const ORDER: Array<{ element: FiveElementOrbitItem['element']; sourceLabel: string }> = [
  { element: 'WOOD', sourceLabel: '木' },
  { element: 'FIRE', sourceLabel: '火' },
  { element: 'EARTH', sourceLabel: '土' },
  { element: 'METAL', sourceLabel: '金' },
  { element: 'WATER', sourceLabel: '水' },
];

type DualChartTenGodSource = {
  dayMaster?: { stem?: string; element?: string };
  elementStatistics?: { percentages?: Record<string, number> };
  fiveElementTenGodMap?: Record<string, string[]>;
  tenGodDistribution?: {
    ranked?: Array<{ tenGod: string; score: number }>;
    missing?: string[];
  };
};

export function DualChartTenGodGuide({ chart, printSurface = false }: {
  chart: DualChartTenGodSource;
  printSurface?: boolean;
}) {
  const percentages = chart.elementStatistics?.percentages ?? {};
  const tenGodMap = chart.fiveElementTenGodMap ?? {};
  const stem = chart.dayMaster?.stem ?? '';
  const element = chart.dayMaster?.element ?? '';
  const view: FiveElementOrbitViewModel = {
    centerLabel: stem && element ? `${stem}${element}` : '',
    items: ORDER.map(({ element: key, sourceLabel }) => {
      const value = percentages[sourceLabel];
      return {
        element: key,
        sourceLabel,
        label: getProductElementNameFromTraditional(sourceLabel),
        value: typeof value === 'number' ? value : null,
        ratio: typeof value === 'number' ? value : null,
        strength: typeof value === 'number' ? value : null,
        tenGodLabels: tenGodMap[sourceLabel] ?? [],
        status: typeof value === 'number' ? 'AVAILABLE' : 'UNAVAILABLE',
      };
    }),
  };

  return (
    <FiveElementOrbit
      plaquesOnly
      printSurface={printSurface}
      view={view}
      tenGodsRanked={chart.tenGodDistribution?.ranked ?? []}
      tenGodsMissing={chart.tenGodDistribution?.missing ?? []}
    />
  );
}
