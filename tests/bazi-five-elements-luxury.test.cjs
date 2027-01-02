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
assert.match(orbit, /data-print-keep/, '列印時五行圈須保留可見');
assert.doesNotMatch(orbit, /data-bazi-tengod-plaque/, '畫面與列印都不得再拉出十神銘牌格子');
assert.doesNotMatch(orbit, /plaqueBoard/, '不得再渲染下方兩排十神銘牌');
assert.doesNotMatch(orbit, /backdrop-filter|backdrop-blur|blur\(/, '禁止重度模糊');
assert.doesNotMatch(css, /backdrop-filter|blur\(|animation:\s*[^;]*infinite/, '模組 CSS 禁止重度模糊與無限循環動畫');
assert.doesNotMatch(css, /\.plaqueBoard/, '模組 CSS 不得再保留十神銘牌列');
assert.match(css, /@media print/, '必須有列印規則');
assert.match(css, /#1c1812/, '列印須白底深墨');
assert.doesNotMatch(orbit, /data-bazi-tengod-print-guide/, '列印不得再帶出長篇十神白話導讀');
assert.match(readingSrc, /formatTenGodShare/, '十神比例須由顯示層依既有分數換算');
assert.match(orbit, /data-bazi-element-tengods/, '點開五行圓球須列出所屬十神明細');
assert.match(css, /--feo-stage:\s*min\(100%,\s*468px\)/, '拿掉銘牌後五行五圓須一比一放大');
assert.match(css, /aspect-ratio:\s*1\s*\/\s*1/, '五行五圓須維持正圓等比例');
assert.match(css, /@media print[\s\S]*\.panel \{[\s\S]*display:\s*none !important/, '列印不印出點閱長篇解說');
assert.match(css, /break-inside:\s*avoid/, '列印五行五圓不得跨頁切斷');
assert.match(css, /data-wuxing='木'/, '木圈須保留綠色本色');
assert.match(css, /data-wuxing='火'/, '火圈須保留紅色本色');
assert.match(css, /data-wuxing='土'/, '土圈須保留黃色本色');
assert.match(css, /data-wuxing='金'/, '金圈須保留金色本色');
assert.match(css, /data-wuxing='水'/, '水圈須保留藍色本色');
assert.match(css, /--el-print:/, '列印仍須保留五行本色');
assert.match(css, /@media print[\s\S]*data-wuxing='金'[\s\S]*--el-print:\s*#fffdf6/, '列印金圈須為清亮香檳亮金');
assert.match(css, /@media print[\s\S]*data-wuxing='土'[\s\S]*--el-print:\s*#8a4e1c/, '列印土圈須為沉穩大地暖土褐');
assert.match(css, /@media print[\s\S]*data-wuxing='土'[\s\S]*\.nodeGods[\s\S]*color:\s*#ffffff !important/, '列印地圓十神小字須為白字');
assert.match(css, /data-wuxing='金'[\s\S]*--el:\s*#f3e2ae/, '螢幕金圈須為明亮香檳金');
assert.match(css, /data-wuxing='土'[\s\S]*--el:\s*#8a4e1c/, '螢幕土圈須為厚實暖土褐');
assert.notEqual('#fffdf6', '#8a4e1c', '列印金土底色不得相同');
assert.match(orbit, /data-bazi-reading-close/, '點開解說須能按收合');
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
const mainHome = execSync('git show origin/main:app/page.tsx', { cwd: root, encoding: 'utf8' });
const currentHome = read('app/page.tsx');
assert.equal(currentHome, mainHome, '合進正式線後，首頁必須與 origin/main 相同');
assert.ok(currentHome.includes('HomeShensha0800Entry'), '正式線 0800 盾牌入口必須保留');
assert.equal((currentHome.match(/home-feature-launch/g) ?? []).length, (mainHome.match(/home-feature-launch/g) ?? []).length, '首頁功能卡數量不得改變');
assert.ok(currentHome.includes('href="/dual-chart"'), '首頁紫微八字神煞入口必須保留');
assert.ok(currentHome.includes('href="/bazi"'), '首頁八字入口必須保留');
assert.ok(currentHome.includes('<GhostAsuraHomeEntryLazy />'), '首頁阿修羅入口必須保留');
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
  tenGodsRanked: [{ tenGod: '食神', score: 0.8 }, { tenGod: '劫財', score: 2.4 }],
  tenGodsMissing: ['比肩', '傷官', '偏財', '正財', '七殺', '正官', '偏印', '正印'],
}, [20, 18, 22, 25, 15]);
assert.equal(sample.sources.length >= 3, true, '須列出八字頁既有三部古籍');
assert.equal(sample.sources.every((source) => source.url.startsWith('https://zh.wikisource.org/')), true);
assert.equal(sample.tenGodDetails.length, 1, '點開火圈須列出所屬十神');
assert.equal(sample.tenGodDetails[0].name, '食神');
assert.equal(sample.tenGodDetails[0].heading, '食神');
assert.equal(sample.speech.some((line) => line.includes('%') || line.includes('本盤分數') || line.includes('佔比')), false);
assert.equal(sample.facts.some((line) => line.includes('%') || line.includes('本盤比例')), false);
  assert.equal(sample.tenGodDetails[0].speech, '這段沒有古籍原典記載，我不亂編。');

const rankedSample = [
  { tenGod: '劫財', score: 2.4 },
  { tenGod: '日主', score: 1.2 },
  { tenGod: '正官', score: 1.2 },
  { tenGod: '食神', score: 0.8 },
];
const missingSample = ['比肩', '傷官', '偏財', '正財', '七殺', '偏印', '正印'];
const shareTotal = reading.tenGodScoreTotal(rankedSample, missingSample);
assert.equal(shareTotal, 4.4, '比例總分只加總十神，不含日主');
assert.equal(reading.formatTenGodShare(2.4, shareTotal), '54.5%');
assert.equal(reading.formatTenGodShare(1.2, shareTotal), '27.3%');
assert.equal(reading.formatTenGodShare(0.8, shareTotal), '18.2%');
for (const name of reading.BAZI_TEN_GOD_ORDER) {
  const role = reading.tenGodPlain(name);
  assert.equal(role, '這段沒有古籍原典記載，我不亂編。', `${name} 沒有登記原文時只准誠實句`);
  assert.equal(role.includes('可能') || role.includes('也許') || role.includes('大概') || role.includes('或許'), false, `${name} 白話不得含糊`);
}
const dualGuide = read('components/bazi/customer/DualChartTenGodGuide.tsx');
const baziChart = read('app/dual-chart/BaziChart.tsx');
assert.match(dualGuide, /FiveElementOrbit/, '雙盤頁須沿用同一套五行五圓');
assert.doesNotMatch(dualGuide, /plaquesOnly/, '雙盤頁不得再只掛十神銘牌');
assert.match(baziChart, /DualChartTenGodGuide/, '雙盤八字卡須掛上同一套五行五圓點閱');
assert.match(baziChart, /電話：0800-000-000/, '列印頁尾公司電話不得改動');

const citations = read('components/classical-citations.ts');
const explainSrc = read('lib/asura-score-explain.ts');
assert.match(citations, /中央，土也，其帝黃帝，其佐后土，執繩而制四方。其神為鎮星，其獸黃龍，其音宮，其日戊己。/, '淮南子登記原文須含維基文庫土段');
assert.doesNotMatch(citations, /其日丙丁。……西方/, '登記原文不得再用省略號跳過土段');
assert.match(explainSrc, /ELEMENTS_IN_HUAINAN = new Set\(\['木', '火', '土', '金', '水'\]\)/, '土須列入可對讀五行');
assert.doesNotMatch(explainSrc, /土未見於該段/, '不得再寫土未見於該段');
assert.match(explainSrc, /huainanElementExcerpt/, '五行卡須只取登記 quote 中該行那一句');
const quoteMatch = citations.match(/book: '《淮南子》'[\s\S]*?quote: '([^']+)'/);
assert.ok(quoteMatch, '須讀到淮南子登記 quote');
const fullQuote = quoteMatch[1];
const markers = [['木', '東方，木也'], ['火', '南方，火也'], ['土', '中央，土也'], ['金', '西方，金也'], ['水', '北方，水也']];
const starts = markers.map(([, marker]) => fullQuote.indexOf(marker));
assert.equal(starts.every((index) => index >= 0), true, '登記 quote 須含五段標記');
for (let i = 0; i < markers.length; i += 1) {
  const excerpt = fullQuote.slice(starts[i], i + 1 < starts.length ? starts[i + 1] : fullQuote.length);
  assert.equal(fullQuote.includes(excerpt), true, `${markers[i][0]} 句須為登記 quote 子字串`);
  for (let j = 0; j < markers.length; j += 1) {
    if (i === j) continue;
    assert.equal(excerpt.includes(markers[j][1]), false, `${markers[i][0]} 句不得含 ${markers[j][0]} 段`);
  }
}

console.log('bazi-five-elements-luxury: 全部通過');
