const fs = require('fs');
function edit(file, pairs) {
  let t = fs.readFileSync(file, 'utf8');
  for (const [from, to] of pairs) {
    const count = t.split(from).length - 1;
    if (count !== 1) throw new Error(file + ': expected 1 match, got ' + count + ' for: ' + from.slice(0, 90));
    t = t.replace(from, () => to);
  }
  fs.writeFileSync(file, t, 'utf8');
  console.log('patched', file);
}
const IMPORTS = "import cy from '@/components/current-year/current-year-highlight.module.css';\nimport { CurrentYearBadge } from '@/components/current-year/CurrentYearBadge';\nimport { useCurrentTaipeiYear } from '@/components/current-year/useCurrentTaipeiYear';\nimport { currentYearElementOf } from '@/lib/current-year-highlight';\n";

edit('app/dual-chart/BaziChart.tsx', [
  ["import styles from './dual-chart.module.css';\n",
   "import styles from './dual-chart.module.css';\n" + IMPORTS],
  ["function FlowYearSummaryCard({ year }: { year: ShenShaFlowYear }) {\n",
   "function FlowYearSummaryCard({ year }: { year: ShenShaFlowYear }) {\n  const currentTaipeiYear = useCurrentTaipeiYear();\n  const isCurrent = year.year === currentTaipeiYear;\n  const element = currentYearElementOf({ ganzhi: year.ganZhi });\n"],
  ["  return <div className={styles.flowYearSummary} data-vibe={vibe}>\n    <div className={styles.flowSummaryHeader}>\n      <h4>{year.label}</h4>",
   "  return <div className={isCurrent ? styles.flowYearSummary + ' ' + cy.plaque : styles.flowYearSummary} data-vibe={vibe} data-current-year={isCurrent ? 'true' : undefined} data-current-year-element={isCurrent ? element : undefined}>\n    <div className={styles.flowSummaryHeader}>\n      <h4>{year.label}{isCurrent && <CurrentYearBadge inline />}</h4>"],
  ["function ShenShaFlowSection({ view }: { view?: DualChartResult['specialStars']['flow'] }) {\n",
   "function ShenShaFlowSection({ view }: { view?: DualChartResult['specialStars']['flow'] }) {\n  const currentTaipeiYear = useCurrentTaipeiYear();\n"],
  ["      <div className={styles.flowYear} data-flow-year={year.year}>\n        <h4 className={styles.shenshaSectionTitle}>{year.label}</h4>",
   "      <div className={year.year === currentTaipeiYear ? styles.flowYear + ' ' + cy.plaque : styles.flowYear} data-flow-year={year.year} data-current-year={year.year === currentTaipeiYear ? 'true' : undefined} data-current-year-element={year.year === currentTaipeiYear ? currentYearElementOf({ ganzhi: year.ganZhi }) : undefined}>\n        <h4 className={styles.shenshaSectionTitle}>{year.label}{year.year === currentTaipeiYear && <CurrentYearBadge inline />}</h4>"],
  ["  const columns = printMode ? card?.columns : card?.columns.slice().sort((a, b) => order.indexOf(a.pillar) - order.indexOf(b.pillar));\n",
   "  const columns = printMode ? card?.columns : card?.columns.slice().sort((a, b) => order.indexOf(a.pillar) - order.indexOf(b.pillar));\n  const currentTaipeiYear = useCurrentTaipeiYear();\n"],
  ["result.specialStars.flow.years.map(year => <p key={year.year}><b>{year.label}</b>{year.oneLiner}</p>)",
   "result.specialStars.flow.years.map(year => { const isCurrent = year.year === currentTaipeiYear; return <p key={year.year} className={isCurrent ? cy.plaque : undefined} data-current-year={isCurrent ? 'true' : undefined} data-current-year-element={isCurrent ? currentYearElementOf({ ganzhi: year.ganZhi }) : undefined}><b>{year.label}</b>{isCurrent && <CurrentYearBadge inline />}{year.oneLiner}</p>; })"],
  ["export default function BaziChart({ result, colorPrint = false, monochrome = false, language = 'zh', hideShenShaCard = false }: { result: DualChartResult; colorPrint?: boolean; monochrome?: boolean; language?: string; hideShenShaCard?: boolean }) {\n",
   "export default function BaziChart({ result, colorPrint = false, monochrome = false, language = 'zh', hideShenShaCard = false }: { result: DualChartResult; colorPrint?: boolean; monochrome?: boolean; language?: string; hideShenShaCard?: boolean }) {\n  const currentTaipeiYear = useCurrentTaipeiYear();\n  const currentCol = (a: { year: number; ganzhi?: string }, part: 'colTop' | 'colMid' | 'colBottom') => a.year === currentTaipeiYear ? { className: cy[part], 'data-current-year': part, 'data-current-year-element': currentYearElementOf({ ganzhi: a.ganzhi }) } : {};\n"],
  [": <th key={a.year}>{a.year}<small>{a.age}虛歲</small></th>)}</tr>",
   ": <th key={a.year} {...currentCol(a, 'colTop')}>{a.year}<small>{a.age}虛歲</small>{a.year === currentTaipeiYear && <CurrentYearBadge block />}</th>)}</tr>"],
  ["filter(a => a !== annual[0]).map(a => <td key={a.year}><b>{a.ganzhi}</b>",
   "filter(a => a !== annual[0]).map(a => <td key={a.year} {...currentCol(a, 'colMid')}><b>{a.ganzhi}</b>"],
  ["filter(a => a !== annual[0]).map(a => <td key={a.year} className={styles.annualShensha} title={a.annualShenSha?.rule}>",
   "filter(a => a !== annual[0]).map(a => { const cur = currentCol(a, 'colBottom'); return <td key={a.year} {...cur} className={cur.className ? styles.annualShensha + ' ' + cur.className : styles.annualShensha} title={a.annualShenSha?.rule}>"],
  ["{a.annualShenSha?.name ?? \"暫時無法取得\"}</td>)}</tr>",
   "{a.annualShenSha?.name ?? \"暫時無法取得\"}</td>; })}</tr>"],
]);

edit('components/bazi/customer/ProfessionalBaziTable.tsx', [
  ["import { shenShaDisplayCopy, shenShaDisplayNames } from '@/lib/iching-shensha-display-copy';\n",
   "import { shenShaDisplayCopy, shenShaDisplayNames } from '@/lib/iching-shensha-display-copy';\n" + IMPORTS],
  ["  const locale = language === 'en' ? 'en' : 'zh';\n",
   "  const locale = language === 'en' ? 'en' : 'zh';\n  const currentTaipeiYear = useCurrentTaipeiYear();\n"],
  ["          {result.annualFortunes.map((y: any) => (\n            <p key={y.year}>{y.year}｜{y.pillar}｜{y.element}{y.tenGod ? '｜' + y.tenGod : ''}</p>\n          ))}",
   "          {result.annualFortunes.map((y: any) => {\n            const isCurrent = Number(y.year) === currentTaipeiYear;\n            return <p key={y.year} className={isCurrent ? cy.plaque + ' px-3 py-1.5' : undefined} data-current-year={isCurrent ? 'true' : undefined} data-current-year-element={isCurrent ? currentYearElementOf({ element: y.element, pillar: y.pillar }) : undefined}>{y.year}｜{y.pillar}｜{y.element}{y.tenGod ? '｜' + y.tenGod : ''}{isCurrent && <CurrentYearBadge inline />}</p>;\n          })}"],
]);

edit('app/insight/page.tsx', [
  ["import { useCardWait } from '@/components/useCardWait';\n",
   "import { useCardWait } from '@/components/useCardWait';\n" + IMPORTS],
  ["  if (!analysis || analysis.timeConfidence === 'exact') return null;\n  const bazi = analysis.bazi;\n",
   "  const currentTaipeiYear = useCurrentTaipeiYear();\n  if (!analysis || analysis.timeConfidence === 'exact') return null;\n  const bazi = analysis.bazi;\n"],
  ["        <div className=\"mt-4 rounded-2xl border border-amber-400/25 bg-amber-950/15 p-5\">\n          <p className=\"text-xs font-black tracking-[0.2em] text-amber-200\">\n            {annual.year} {annual.ganzhi}年・{annual.yearElement}\n          </p>",
   "        <div className={\"mt-4 rounded-2xl border border-amber-400/25 bg-amber-950/15 p-5\" + (Number(annual.year) === currentTaipeiYear ? ' ' + cy.plaque : '')} data-current-year={Number(annual.year) === currentTaipeiYear ? 'true' : undefined} data-current-year-element={Number(annual.year) === currentTaipeiYear ? currentYearElementOf({ element: annual.yearElement, ganzhi: annual.ganzhi }) : undefined}>\n          <p className=\"text-xs font-black tracking-[0.2em] text-amber-200\">\n            {annual.year} {annual.ganzhi}年・{annual.yearElement}{Number(annual.year) === currentTaipeiYear && <CurrentYearBadge inline />}\n          </p>"],
]);
