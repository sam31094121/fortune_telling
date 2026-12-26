const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const load = require('./helpers/load-iching-shensha-ui.cjs');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const orbit = read('components/bazi/customer/FiveElementOrbit.tsx');
const css = read('components/bazi/customer/FiveElementOrbit.module.css');
const readingSrc = read('lib/bazi-five-element-asura-reading.ts');
const skill = read('.codex/skills/home-beast-entry-blending/SKILL.md');

assert.match(orbit, /font-serif text-2xl font-black leading-none/, '五行圈內原字體 class 必須保留');
assert.match(css, /\.nodeGlyph \{[\s\S]*Ma Shan Zheng/, '五行圈內須改用圓厚毛筆字 Ma Shan Zheng');
assert.match(css, /-webkit-text-stroke:\s*0\.[4-8]px/, '毛筆字須加圓厚描邊，避免細瘦');
assert.match(orbit, /ORBIT_POSITIONS/, 'fieldRegistry 需要 ORBIT_POSITIONS');
assert.match(orbit, /tenGodLabels/, '十神標籤仍須顯示後端結果');
assert.match(orbit, /data-print-keep/, '列印時五行圈與十神銘牌須保留可見');
assert.doesNotMatch(orbit, /backdrop-filter|backdrop-blur|blur\(/, '禁止重度模糊');
assert.doesNotMatch(css, /backdrop-filter|blur\(|animation:\s*[^;]*infinite/, '模組 CSS 禁止重度模糊與無限循環動畫');
assert.match(css, /@media print/, '必須有列印規則');
assert.match(css, /#1c1812/, '列印須白底深墨');
assert.match(orbit, /data-bazi-tengod-print-guide/, '列印須帶出十神白話導讀');
assert.match(orbit, /buildTenGodPrintGuide/, '列印導讀句子須由後端組句模組產出');
assert.match(css, /\.printGuide \{\s*display:\s*none;/, '螢幕平常不得顯示列印導讀');
assert.match(css, /@media print[\s\S]*\.printGuide \{[\s\S]*display:\s*block !important/, '列印模式才顯示十神白話導讀');
assert.match(css, /break-inside:\s*avoid/, '列印十神格不得跨頁切斷');
assert.match(css, /\.printGuideTitle \{[\s\S]*font-size:\s*14px/, '列印導讀標題須清晰');
assert.match(css, /\.printGuideRole \{[\s\S]*font-size:\s*11\.5px/, '列印導讀內文須清晰');
assert.match(css, /data-wuxing='木'/, '木圈須保留綠色本色');
assert.match(css, /data-wuxing='火'/, '火圈須保留紅色本色');
assert.match(css, /data-wuxing='土'/, '土圈須保留黃色本色');
assert.match(css, /data-wuxing='金'/, '金圈須保留金色本色');
assert.match(css, /data-wuxing='水'/, '水圈須保留藍色本色');
assert.match(css, /--el-print:/, '列印仍須保留五行本色');
assert.match(css, /@media print[\s\S]*data-wuxing='金'[\s\S]*--el-print:\s*#fff8e4/, '列印金圈須為清亮香檳亮金');
assert.match(css, /@media print[\s\S]*data-wuxing='土'[\s\S]*--el-print:\s*#b07a3c/, '列印土圈須為沉穩大地暖土褐');
assert.notEqual('#fff8e4', '#b07a3c', '列印金土底色不得相同');
assert.doesNotMatch(css, /#8d86a3/, '金圈不得再使用非金色的灰紫');
assert.match(orbit, /data-wuxing=\{item\.sourceLabel\}/, '五行圈須標示正統五行本色');
assert.doesNotMatch(orbit, /data-bazi-link-label="ke"/, '五芒星內側不得再放剋字');
assert.match(css, /\.centerSeal[\s\S]*z-index:\s*4/, '日主圓須疊在連線之上');
assert.match(css, /--el-ink:\s*#f6e7c2/, '地圈深色模式文字須為淺象牙金');
const elementRing = read('app/dual-chart/ElementRing.tsx');
assert.match(elementRing, /seasonBrush/, '紫微八字神煞五行圈毛筆字 class 必須保留');
assert.match(elementRing, /#d4b36a/, '紫微八字神煞金圈須為金色本色');
assert.doesNotMatch(elementRing, /#84718f/, '紫微八字神煞金圈不得使用灰紫');

const protectedFiles = [
  'app/page.tsx',
  'app/globals.css',
  'app/dual-chart/ZiweiChart.tsx',
  'components/battlefield/BeastCardTile.tsx',
  'docs/技能戰鬥檔案/鬼魅阿修羅/SKILL_LOCK.md',
  'docs/技能戰鬥檔案/鬼魅阿修羅/技能清單.md',
  'docs/skills/asura-audio-bgm.md',
  'lib/twenty-five-grid/engine.ts',
  'lib/twenty-five-grid/verifier.ts',
  'lib/twenty-five-grid/full-lines.ts',
  'lib/classical-music-library.ts',
  'lib/bazi/engine.ts',
  'lib/bazi-engine.ts',
  'lib/bazi-professional-result-v5.ts',
  'lib/iching-modern-reading.ts',
];

const changed = execSync('git diff --name-only origin/main...HEAD; git diff --name-only; git diff --name-only --cached', {
  cwd: root,
  encoding: 'utf8',
}).split('\n').map((line) => line.trim()).filter(Boolean);

for (const file of protectedFiles) {
  assert.equal(changed.includes(file), false, `受保護檔被改動：${file}`);
}
assert.equal(changed.some((file) => file.startsWith('public/audio/classical/')), false, '古典音樂檔不得改動');
assert.equal(changed.some((file) => file.startsWith('components/audio/')), false, '音樂元件不得改動');
assert.equal(changed.some((file) => file.startsWith('.codex/skills/music-frequency-soundtrack/')), false, '音樂技能檔不得改動');
assert.equal(changed.some((file) => file.startsWith('components/GhostAsuraHomeEntry')), false, '首頁阿修羅入口不得改動');
assert.equal(changed.some((file) => /DaishiCard\.tsx$/.test(file)), false, 'DaishiCard 不得改動');
assert.equal(changed.some((file) => /taiji|ModelLab/.test(file)), false, '太極／ModelLab 不得改動');

const formulaFiles = [
  'lib/bazi/engine.ts',
  'lib/ziwei/engine.ts',
  'lib/iching-engine.ts',
  'lib/dual-chart.ts',
];
for (const file of formulaFiles) {
  assert.equal(changed.includes(file), false, `公式檔被改動：${file}`);
}

const reading = load('lib/bazi-five-element-asura-reading.ts');
const texts = reading.collectBaziFiveElementReadingTexts();
const hedges = ['可能', '也許', '大概', '或許'];
for (const text of texts) {
  for (const word of hedges) {
    assert.equal(text.includes(word), false, `話術含含糊字眼「${word}」：${text}`);
  }
  assert.equal(/第\s*\d+\s*頁/.test(text), false, `不得偽造頁碼：${text}`);
  assert.equal(text.includes('VERIFIED'), false, `不得手標 VERIFIED：${text}`);
}

assert.equal(readingSrc.includes('iching-modern-reading'), false, '不得引用已停用易經話術');
assert.equal(orbit.includes('iching-modern-reading'), false, '前端不得引用已停用易經話術');
assert.match(readingSrc, /asura-classical-knowledge/, '必須對齊站內阿修羅古籍模組');
assert.match(skill, /影印與列印輸出質感/, '修圖技能檔須補列印質感條款');

const sample = reading.buildFiveElementClickReading({
  sourceLabel: '火',
  displayLabel: '火',
  percent: 18,
  tenGodLabels: ['食神'],
  stems: 1,
  branches: 0,
  hiddenStems: 1,
  generatesMe: '風',
  iGenerate: '地',
  controlsMe: '水',
  dayMasterLabel: '甲木',
}, [20, 18, 22, 25, 15]);
assert.equal(sample.sources.length >= 3, true, '須列出八字頁既有三部古籍');
assert.equal(sample.sources.every((source) => source.url.startsWith('https://zh.wikisource.org/')), true);

const printGuide = reading.buildTenGodPrintGuide({
  dayMasterLabel: '庚金',
  tenGodsRanked: [
    { tenGod: '劫財', score: 2.4 },
    { tenGod: '日主', score: 1.2 },
    { tenGod: '正官', score: 1.2 },
    { tenGod: '食神', score: 0.8 },
  ],
  tenGodsMissing: ['比肩', '傷官', '偏財', '正財', '七殺', '偏印', '正印'],
  elementByTenGod: { 劫財: '金', 正官: '火', 食神: '水' },
});
assert.equal(printGuide.title, '十神白話導讀');
assert.match(printGuide.lead, /本盤日主：庚金/);
assert.equal(printGuide.items.map((item) => item.tenGod).join('、'), '劫財、正官、食神');
assert.equal(printGuide.items.some((item) => item.tenGod === '日主'), false, '列印導讀只列十神，不把日主算成十神');
assert.equal(printGuide.items[0].heading, '劫財 ｜ 2.4 分 ｜ 屬金');
assert.equal(printGuide.items.every((item) => item.role.length > 8), true, '每個本盤十神都要有白話解說');
assert.match(printGuide.missingLine, /本盤未列十神：比肩、傷官、偏財、正財、七殺、偏印、正印/);
assert.match(printGuide.sourceLine, /《三命通會》《淵海子平》《滴天髓》/);
assert.equal(/第\s*\d+\s*頁/.test(printGuide.sourceLine), false, '列印導讀不得偽造頁碼');
for (const name of reading.BAZI_TEN_GOD_ORDER) {
  const role = reading.tenGodPlain(name);
  assert.equal(role, reading.tenGodPrintPlain(name), `${name} 點閱與列印須共用同一句白話`);
  assert.equal(role, reading.TEN_GOD_PLAIN[name], `${name} 須讀同一份白話定義`);
  assert.equal(role.includes('可能') || role.includes('也許') || role.includes('大概') || role.includes('或許'), false, `${name} 白話不得含糊`);
  assert.equal(role.includes('我不亂編'), false, `${name} 須有既有角色白話`);
  const click = reading.buildTenGodClickReading({
    tenGod: name,
    score: 1.2,
    present: true,
    relatedElements: ['金'],
    dayMasterLabel: '庚金',
  });
  assert.equal(click.speech.includes(role), true, `${name} 螢幕點閱須印出同一句白話`);
}
const dualGuide = read('components/bazi/customer/DualChartTenGodGuide.tsx');
const baziChart = read('app/dual-chart/BaziChart.tsx');
assert.match(dualGuide, /FiveElementOrbit/, '雙盤頁須沿用同一套十神銘牌');
assert.match(dualGuide, /plaquesOnly/, '雙盤頁只加十神銘牌，不另造五行公式');
assert.match(baziChart, /DualChartTenGodGuide/, '雙盤八字卡須掛上十神點閱與列印導讀');
assert.match(baziChart, /電話：0800-000-000/, '列印頁尾公司電話不得改動');

console.log('bazi-five-elements-luxury: 全部通過');
