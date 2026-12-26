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
assert.match(orbit, /ORBIT_POSITIONS/, 'fieldRegistry 需要 ORBIT_POSITIONS');
assert.match(orbit, /tenGodLabels/, '十神標籤仍須顯示後端結果');
assert.match(orbit, /data-print-keep/, '列印時五行圈與十神銘牌須保留可見');
assert.doesNotMatch(orbit, /backdrop-filter|backdrop-blur|blur\(/, '禁止重度模糊');
assert.doesNotMatch(css, /backdrop-filter|blur\(|animation:\s*[^;]*infinite/, '模組 CSS 禁止重度模糊與無限循環動畫');
assert.match(css, /@media print/, '必須有列印規則');
assert.match(css, /#1c1812/, '列印須白底深墨');
assert.match(css, /data-wuxing='木'/, '木圈須保留綠色本色');
assert.match(css, /data-wuxing='火'/, '火圈須保留紅色本色');
assert.match(css, /data-wuxing='土'/, '土圈須保留黃色本色');
assert.match(css, /data-wuxing='金'/, '金圈須保留金色本色');
assert.match(css, /data-wuxing='水'/, '水圈須保留藍色本色');
assert.match(css, /--el-print:/, '列印仍須保留五行本色');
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
const homepageWithout0800Entry = currentHome
  .replace("import HomeShensha0800Entry from '@/components/HomeShensha0800Entry';\n", '')
  .replace('        <HomeShensha0800Entry />\n', '');
assert.equal(homepageWithout0800Entry, mainHome, '首頁除了 0800 盾牌入口外，必須與 origin/main 相同');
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
}, [20, 18, 22, 25, 15]);
assert.equal(sample.sources.length >= 3, true, '須列出八字頁既有三部古籍');
assert.equal(sample.sources.every((source) => source.url.startsWith('https://zh.wikisource.org/')), true);

console.log('bazi-five-elements-luxury: 全部通過');
