// 特星神煞公式表：由正式後端實際算出的取法彙整而成，不手寫、不生成。
// 產生：node scripts/build-shensha-formula-table.cjs　　核對：加上 --check
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const jiti = require(path.join(root, 'node_modules/jiti'))(path.join(root, 'package.json'), { interopDefault: true });
const { createBaziCore } = jiti(path.join(root, 'lib/bazi/engine.ts'));
const { buildDualChartShenSha, DUAL_SHENSHA_RULES, DUAL_SHENSHA_VERSION, ANNUAL_TWELVE, annualTwelveAt } = jiti(path.join(root, 'lib/dual-chart-iching-shensha.ts'));
const { getBaziTraditionalOutputGate } = jiti(path.join(root, 'lib/bazi-traditional-gate.ts'));

const OUT = path.join(root, 'docs/技能戰鬥檔案/八字/特星神煞公式表.md');
const SAMPLES = 12000;
let seed = 20261130;
const rnd = (n) => { seed = (seed * 1664525 + 1013904223) % 4294967296; return Math.floor((seed / 4294967296) * n); };
const pad = (v) => String(v).padStart(2, '0');

const found = new Map(DUAL_SHENSHA_RULES.map(([id]) => [id, new Set()]));
const meta = new Map();
for (let i = 0; i < SAMPLES; i++) {
  const gender = i % 2 ? 'male' : 'female';
  const core = createBaziCore({ gender, birthDate: `${1924 + rnd(100)}-${pad(1 + rnd(12))}-${pad(1 + rnd(28))}`, birthTimeKnown: true, birthTime: `${pad(rnd(24))}:30`, referenceDate: '2026-11-30' });
  const stars = buildDualChartShenSha(core, getBaziTraditionalOutputGate(core), gender, { passed: true, mismatches: [] });
  for (const item of stars.raw) found.get(item.id)?.add(item.rule);
  for (const [id, rule] of Object.entries(stars.rules)) if (!meta.has(id) && rule.method) meta.set(id, rule);
}

const lines = [
  '# 特星神煞公式表', '',
  `規則版本：\`${DUAL_SHENSHA_VERSION}\`。唯一運算來源：\`lib/dual-chart-iching-shensha.ts\`（四柱只取自 \`lib/bazi/engine.ts\`）。`, '',
  `本表由 \`scripts/build-shensha-formula-table.cjs\` 以固定的 ${SAMPLES} 組生辰實跑後端彙整，不手寫。要改取法請改後端，再重新產生本表。`, '',
  '各家取法不同；本表是本平台指定使用的一套，同一生辰結果固定。標為 `PENDING_POOL` 者未通過原典交叉比對，不得宣稱古籍核定。', '',
  '共同步驟：① 排出四柱 → ② 依各神煞的取主（年干支／月支／日干支）查目標 → ③ 只查該神煞指定的柱位 → ④ 時辰未知不查時柱。', '',
];
DUAL_SHENSHA_RULES.forEach(([id, name], index) => {
  const rule = meta.get(id);
  lines.push(`## ${index + 1}. ${name}（\`${id}\`）`, '');
  if (rule) {
    lines.push(`- 來源狀態：\`${rule.status}\``, `- 取法版本：${rule.method.ruleVersion || rule.method.edition}`, `- 取法摘要：${rule.method.summary}`);
  }
  const formulas = [...found.get(id)].sort();
  if (!formulas.length) lines.push('- 運算式：暫時無法取得（本次實跑沒有命中案例）');
  else lines.push('- 運算式（後端實際輸出）：', ...formulas.map((f) => `  - ${f}`));
  lines.push('');
});
// 流年神煞（十二位）：以流年地支起太歲；一律順排；由後端 annualTwelveAt 實跑列出。
const BR = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
lines.push('# 流年神煞公式表（十二位）', '',
  '唯一運算來源：`lib/dual-chart-iching-shensha.ts` 的 `annualTwelveAt`。流年以立春為界；與上面四柱神煞同一套思路：以流年地支當太歲起算十二位。', '',
  '- 位序名稱：' + ANNUAL_TWELVE.join('、'),
  '- 方向：一律順排（流年支減本命年支），不分出生年陰陽、不分性別。',
  '- 紙本依據：1974 甲年男（2023–2037）、1965 乙年男（2012–2026）、1987 丁年女（2015–2029）皆順排；陽年生女命尚無紙本，仍屬推論。', '',
  '| 出生年支＼流年地支 | ' + BR.join(' | ') + ' |', '|---|' + BR.map(() => '---').join('|') + '|');
for (const natal of BR) lines.push('| ' + natal + ' | ' + BR.map((flow) => (annualTwelveAt(natal, flow) || {}).name || '—').join(' | ') + ' |');
lines.push('');
const text = lines.join('\n');

if (process.argv.includes('--check')) {
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : '';
  if (current !== text) { console.error('FAIL: 特星神煞公式表與後端取法不一致，請重新產生'); process.exit(1); }
  console.log(`PASS shensha formula table: ${DUAL_SHENSHA_RULES.length} 項與後端一致`);
} else {
  fs.writeFileSync(OUT, text);
  console.log(`寫入 ${DUAL_SHENSHA_RULES.length} 項；無命中案例：${DUAL_SHENSHA_RULES.filter(([id]) => !found.get(id).size).map(([, n]) => n).join('、') || '無'}`);
}
