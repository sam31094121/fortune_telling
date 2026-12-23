const fs = require('fs');
const IMPORTS = "import cy from '@/components/current-year/current-year-highlight.module.css';\nimport { CurrentYearBadge } from '@/components/current-year/CurrentYearBadge';\nimport { useCurrentTaipeiYear } from '@/components/current-year/useCurrentTaipeiYear';\nimport { currentYearElementOf } from '@/lib/current-year-highlight';\n";
function rep(t, from, to, file) {
  const n = t.split(from).length - 1;
  if (n !== 1) throw new Error(file + ' count ' + n + ' for ' + from.slice(0, 80));
  return t.replace(from, () => to);
}
// ProfessionalBaziTable
{
  const f = 'components/bazi/customer/ProfessionalBaziTable.tsx';
  let t = fs.readFileSync(f, 'utf8');
  if (!t.includes('useCurrentTaipeiYear')) {
    t = rep(t, "import { shenShaDisplayCopy, shenShaDisplayNames } from '@/lib/iching-shensha-display-copy';\n", "import { shenShaDisplayCopy, shenShaDisplayNames } from '@/lib/iching-shensha-display-copy';\n" + IMPORTS, f);
    t = rep(t, "  const { language } = useInterfaceLanguage();\n", "  const { language } = useInterfaceLanguage();\n  const currentTaipeiYear = useCurrentTaipeiYear();\n", f);
    const start = t.indexOf('{result.annualFortunes.map((y: any) => (');
    const end = t.indexOf('))}', start);
    if (start < 0 || end < 0) throw new Error('annual map not found');
    const block = t.slice(start, end + 3);
    console.log('OLD BLOCK:\n' + block);
    const nb = "{result.annualFortunes.map((y: any) => {\n            const isCurrent = Number(y.year) === currentTaipeiYear;\n            return <p key={y.year} className={isCurrent ? cy.plaque + ' px-3 py-1.5' : undefined} data-current-year={isCurrent ? 'true' : undefined} data-current-year-element={isCurrent ? currentYearElementOf({ element: y.element, pillar: y.pillar }) : undefined}>{y.year}｜{y.pillar}｜{y.element}{y.tenGod ? " + "'｜'" + " + y.tenGod : ''}{isCurrent && <CurrentYearBadge inline />}</p>;\n          })}";
    t = t.slice(0, start) + nb + t.slice(end + 3);
    fs.writeFileSync(f, t, 'utf8');
    console.log('patched', f);
  }
}
// insight
{
  const f = 'app/insight/page.tsx';
  let t = fs.readFileSync(f, 'utf8');
  if (!t.includes('useCurrentTaipeiYear')) {
    t = rep(t, "import { useCardWait } from '@/components/useCardWait';\n", "import { useCardWait } from '@/components/useCardWait';\n" + IMPORTS, f);
    t = rep(t, "  if (!analysis || analysis.timeConfidence === 'exact') return null;\n  const bazi = analysis.bazi;\n", "  const currentTaipeiYear = useCurrentTaipeiYear();\n  if (!analysis || analysis.timeConfidence === 'exact') return null;\n  const bazi = analysis.bazi;\n", f);
    t = rep(t, '        <div className="mt-4 rounded-2xl border border-amber-400/25 bg-amber-950/15 p-5">\n          <p className="text-xs font-black tracking-[0.2em] text-amber-200">\n            {annual.year} {annual.ganzhi}年・{annual.yearElement}\n          </p>',
      '        <div className={"mt-4 rounded-2xl border border-amber-400/25 bg-amber-950/15 p-5" + (Number(annual.year) === currentTaipeiYear ? \' \' + cy.plaque : \'\')} data-current-year={Number(annual.year) === currentTaipeiYear ? \'true\' : undefined} data-current-year-element={Number(annual.year) === currentTaipeiYear ? currentYearElementOf({ element: annual.yearElement, ganzhi: annual.ganzhi }) : undefined}>\n          <p className="text-xs font-black tracking-[0.2em] text-amber-200">\n            {annual.year} {annual.ganzhi}年・{annual.yearElement}{Number(annual.year) === currentTaipeiYear && <CurrentYearBadge inline />}\n          </p>', f);
    fs.writeFileSync(f, t, 'utf8');
    console.log('patched', f);
  }
}
