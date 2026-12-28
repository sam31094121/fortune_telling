import type { DualChartResult } from '@/lib/dual-chart';
import styles from './dual-chart.module.css';
import '@/components/current-year/current-year-highlight.module.css';

function summaryValue(input: string) {
  return typeof input === 'string' && /^[金木水火土](、[金木水火土])+$/.test(input.trim())
    ? input.trim().split('、').map((el, i) => <span key={i}>{i > 0 ? '、' : ''}<span data-element-label={el}>{el}</span></span>)
    : input;
}

/** Print-only visual grouping; does not change labels, values, or calculation. */
function summaryGroup(label: string) {
  if (['忌神', '強弱', '格局', '喜用神', '日主', '補充判格'].includes(label)) return 'core';
  if (['命宮', '身宮', '胎元', '胎息'].includes(label)) return 'palace';
  if (['年空', '日空', '天運五行', '星座'].includes(label)) return 'sky';
  return undefined;
}

/** Owner-authorized local-method reference display; source status and shared gates stay unchanged. */
export default function BaziElementReading({ chart, core, tianYun, zodiac, supplementaryPattern }: { chart: DualChartResult['bazi']['professionalChart']; core: DualChartResult['core']; tianYun?: DualChartResult['tianYun']; zodiac?: string; supplementaryPattern?: DualChartResult['supplementaryPattern'] }) {
  const ready = chart.traditionalInterpretationGate?.coreReady === true;
  const value = (input: unknown) => ready && typeof input === 'string' && input.trim() && !['UNKNOWN', 'NOT_CALCULATED'].includes(input)
    ? input : '';
  const rows = [
    ['日主', `${core.dayMaster.stem}${core.dayMaster.element}（${core.dayMaster.yinYang}）`],
    ['強弱', value(chart.strengthAnalysis?.verdict)],
    ['喜用神', [value(chart.gods?.joyGod), value(chart.gods?.usefulGod)].filter(Boolean).join('、')],
    ['忌神', value(chart.gods?.avoidGod)],
    ['格局', value(chart.structurePattern?.primaryPattern)],
    ['天運五行', ready && tianYun?.element && ['金', '木', '水', '火', '土'].includes(tianYun.element) ? tianYun.element : ''],
    ['星座', ready ? zodiac ?? '' : ''],
    ['命宮', core.mingGong], ['身宮', core.shenGong],
    ['胎元', core.taiYuan], ['胎息', core.taiXi],
    ['年空', core.kongWang.yearXunKong], ['日空', core.kongWang.dayXunKong],
  ].filter(([, input]) => Boolean(input))
    // 版面整齊：整格字數少的排上面、最多的排最下面；字數相同維持原順序（Array.sort 為穩定排序）
    .sort((x, y) => (x[0].length + String(x[1]).length) - (y[0].length + String(y[1]).length));
  const cells = [
    ...rows.map(([label, input]) => ({
      label,
      input: String(input),
      reading: ['強弱', '喜用神', '忌神', '格局', '天運五行', '星座'].includes(label) ? true : undefined,
    })),
    ...(supplementaryPattern ? [{ label: supplementaryPattern.label, input: supplementaryPattern.displayText, reading: 'supplementary-pattern' as const }] : []),
  ];
  const ranked = cells.map((cell, index) => ({ index, length: `${cell.label}${cell.input}`.length }));
  const wide = new Set([...ranked].sort((a, b) => b.length - a.length || b.index - a.index).slice(0, Math.min(2, cells.length)).map(item => item.index));
  const mobileOrder = new Map<number, number>();
  let nextOrder = 0;
  cells.forEach((_, index) => { if (!wide.has(index)) mobileOrder.set(index, nextOrder++); });
  cells.forEach((_, index) => { if (wide.has(index)) mobileOrder.set(index, nextOrder++); });
  return <dl className={`${styles.summaryGrid} ${styles.elementReading}`} aria-label="五行與命盤摘要">
    {cells.map((cell, index) => <div key={cell.label} data-reading={cell.reading} data-wide-summary={wide.has(index) ? 'true' : undefined} data-wide-end={wide.has(index) && mobileOrder.get(index) === cells.length - 1 ? 'true' : undefined} data-mobile-order={mobileOrder.get(index)} data-summary-group={summaryGroup(cell.label)} data-summary-label={cell.label}><dt>{cell.label}</dt><dd data-element-label={/^[金木水火土]$/.test(cell.input.trim()) ? cell.input.trim() : undefined}>{summaryValue(cell.input)}</dd></div>)}
  </dl>;
}
