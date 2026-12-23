const fs = require('fs');
function rep(t, from, to, file) {
  const n = t.split(from).length - 1;
  if (n !== 1) throw new Error(file + ' count ' + n + ' for ' + from.slice(0, 80));
  return t.replace(from, () => to);
}
const cssFile = 'components/current-year/current-year-highlight.module.css';
let css = fs.readFileSync(cssFile, 'utf8');
if (!css.includes('data-element-label')) fs.writeFileSync(cssFile, css + fs.readFileSync('_t46_tmp/append.css', 'utf8'), 'utf8');

// 當年框內若有五行標籤，仍保留五行本色（不被正紅覆蓋）
css = fs.readFileSync(cssFile, 'utf8');
if (!css.includes('框內五行標籤保留本色')) {
  css += "\n/* 框內五行標籤保留本色：當年框內的金木水火土標籤不被正紅覆蓋 */\n";
  for (const [el, c] of [['金', '#6b4a05'], ['木', '#0f5d38'], ['水', '#0f3f8f'], ['火', '#8f1414'], ['土', '#6f4e00']]) {
    css += ".plaque :global([data-element='" + el + "']), .colTop :global([data-element='" + el + "']), .colMid :global([data-element='" + el + "']), .colBottom :global([data-element='" + el + "']), .plaque :global([data-element-label='" + el + "']) { color: " + c + " !important; -webkit-text-fill-color: " + c + "; }\n";
  }
  fs.writeFileSync(cssFile, css, 'utf8');
}

// BaziChart: import side-effect + imagery element label
{
  const f = 'app/dual-chart/BaziChart.tsx';
  let t = fs.readFileSync(f, 'utf8');
  if (!t.includes('data-element-label')) {
    t = rep(t, "<small>{c.element}</small>", "<small data-element-label={c.element}>{c.element}</small>", f);
    fs.writeFileSync(f, t, 'utf8');
  }
  console.log('BaziChart ok');
}
// BaziElementReading: 摘要中剛好是單一五行字的值
{
  const f = 'app/dual-chart/BaziElementReading.tsx';
  let t = fs.readFileSync(f, 'utf8');
  if (!t.includes('data-element-label')) {
    t = rep(t, "import styles from './dual-chart.module.css';\n", "import styles from './dual-chart.module.css';\nimport '@/components/current-year/current-year-highlight.module.css';\n", f);
    t = rep(t, "<dd>{input}</dd>", "<dd data-element-label={typeof input === 'string' && /^[金木水火土]$/.test(input.trim()) ? input.trim() : undefined}>{input}</dd>", f);
    fs.writeFileSync(f, t, 'utf8');
  }
  console.log('reading ok');
}
