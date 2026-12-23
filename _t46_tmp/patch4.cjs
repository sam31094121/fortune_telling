const fs = require('fs');
const f = 'app/twenty-five-grid/page.tsx';
let t = fs.readFileSync(f, 'utf8');
function rep(from, to) { const n = t.split(from).length - 1; if (n !== 1) throw new Error('count ' + n + ' for ' + from); t = t.replace(from, () => to); }
if (!t.includes('useCurrentTaipeiYear')) {
  rep("import { useCardWait } from '@/components/useCardWait';\n", "import { useCardWait } from '@/components/useCardWait';\nimport cy from '@/components/current-year/current-year-highlight.module.css';\nimport { CurrentYearBadge } from '@/components/current-year/CurrentYearBadge';\nimport { useCurrentTaipeiYear } from '@/components/current-year/useCurrentTaipeiYear';\nimport { currentYearElementOf } from '@/lib/current-year-highlight';\n");
  const anchor = "export default function";
  const idx = t.indexOf(anchor);
  if (idx < 0) throw new Error('no default export');
  const brace = t.indexOf('{', t.indexOf(')', idx));
  t = t.slice(0, brace + 1) + "\n  const currentTaipeiYear = useCurrentTaipeiYear();" + t.slice(brace + 1);
  const old = "bazi.flowYears.map((y) => <li key={y.year} className={y.current ? s.luckOn : ''}><b>{y.year} {y.ganZhi}</b><small>{y.stemTenGod}／{y.branchTenGod}</small></li>)";
  const nw = "bazi.flowYears.map((y) => { const isCurrent = y.year === currentTaipeiYear; return <li key={y.year} className={[y.current ? s.luckOn : '', isCurrent ? cy.plaque : ''].filter(Boolean).join(' ') || undefined} data-current-year={isCurrent ? 'true' : undefined} data-current-year-element={isCurrent ? currentYearElementOf({ ganzhi: y.ganZhi }) : undefined}><b>{y.year} {y.ganZhi}</b><small>{y.stemTenGod}／{y.branchTenGod}</small>{isCurrent && <CurrentYearBadge block />}</li>; })";
  rep(old, nw);
  fs.writeFileSync(f, t, 'utf8');
  console.log('patched', f);
}
