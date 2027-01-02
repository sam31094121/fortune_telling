'use client';

/**
 * 紫微八字神煞／雙盤頁的五行五圓：只讀後端已排出的五行比例、十神分數與對應，
 * 點閱解說共用 lib/bazi-five-element-asura-reading.ts 的同一份白話。
 */

import { FiveElementOrbit } from './FiveElementOrbit';
import type { ElementShares, FiveElementOrbitItem, FiveElementOrbitViewModel } from './adapter';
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
  elementStatistics?: {
    percentages?: Record<string, number>;
    stems?: Record<string, number>;
    branches?: Record<string, number>;
    hiddenStems?: Record<string, number>;
  };
  fiveElementTenGodMap?: Record<string, string[]>;
  tenGodDistribution?: {
    ranked?: Array<{ tenGod: string; score: number }>;
    missing?: string[];
  };
};

export function DualChartTenGodGuide({ chart, seasonal, printSurface = false }: {
  chart: DualChartTenGodSource;
  seasonal?: ElementShares;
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
        tenGodShares: seasonal?.elements.find(row => row.element === sourceLabel)?.tenGodShares,
        status: typeof value === 'number' ? 'AVAILABLE' : 'UNAVAILABLE',
      };
    }),
  };
  const evidence = ORDER.map(({ sourceLabel }) => ({
    element: sourceLabel,
    percent: typeof percentages[sourceLabel] === 'number' ? percentages[sourceLabel] : null,
    stems: chart.elementStatistics?.stems?.[sourceLabel] ?? 0,
    branches: chart.elementStatistics?.branches?.[sourceLabel] ?? 0,
    hiddenStems: chart.elementStatistics?.hiddenStems?.[sourceLabel] ?? 0,
    tenGodLabels: tenGodMap[sourceLabel] ?? [],
  }));

  return (
    <FiveElementOrbit
      printSurface={printSurface}
      view={view}
      evidence={evidence}
      tenGodsRanked={chart.tenGodDistribution?.ranked ?? []}
      tenGodsMissing={chart.tenGodDistribution?.missing ?? []}
    />
  );
}
