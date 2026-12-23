const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const citations = read('lib/classical-page-citations.ts');
const component = read('components/common/ClassicalPageCitation.tsx');
const css = read('components/common/ClassicalPageCitation.module.css');
const nameologySwitch = read('components/common/NameologyClassicalCitation.tsx');
const gridDisplay = read('lib/twenty-five-grid-citation-display.ts');

const PAGE_IDS = [
  'insight',
  'twenty-five-grid',
  'match',
  'red-luan-heartbeat',
  'nameology',
  'nameology-bazi',
  'number-fortune',
  'zodiac',
  'tarot',
  'music',
];

const REQUIRED_BOOKS = {
  insight: ['紫微斗數全書', '周易注疏'],
  'twenty-five-grid': ['春秋繁露', '周易注疏'],
  match: ['三命通會', '星學大成', '紫微斗數全書', '周易注疏'],
  'red-luan-heartbeat': ['星學大成', '三命通會', '紫微斗數全書'],
  nameology: ['周易注疏', '繫辭', '說卦'],
  'nameology-bazi': ['淵海子平', '三命通會', '滴天髓'],
  'number-fortune': ['梅花易數', '周易注疏', '繫辭'],
  zodiac: ['Tetrabiblos', '周易注疏'],
  tarot: ['Pictorial Key to the Tarot', 'Tarot de Marseille'],
  music: ['禮記', '樂記', '黃帝內經', '金匱真言論', '陰陽應象大論', '漢書', '律曆志'],
};

const FORBIDDEN = ['頁碼待查核', '出處待補', 'TODO', 'VERIFIED'];

const MOUNTS = [
  ['app/insight/layout.tsx', 'pageId="insight"'],
  ['app/twenty-five-grid/layout.tsx', 'pageId="twenty-five-grid"'],
  ['app/match/layout.tsx', 'pageId="match"'],
  ['app/red-luan-heartbeat/layout.tsx', 'pageId="red-luan-heartbeat"'],
  ['app/nameology/layout.tsx', 'NameologyClassicalCitation'],
  ['app/number-fortune/layout.tsx', 'pageId="number-fortune"'],
  ['app/zodiac/layout.tsx', 'pageId="zodiac"'],
  ['app/tarot/layout.tsx', 'pageId="tarot"'],
  ['app/music/layout.tsx', 'pageId="music"'],
];

const PROTECTED = [
  'app/globals.css',
  'components/GhostAsuraHomeEntry.tsx',
  'docs/技能戰鬥檔案/鬼魅阿修羅/SKILL_LOCK.md',
  'docs/技能戰鬥檔案/鬼魅阿修羅/技能清單.md',
  'app/dual-chart/ZiweiChart.tsx',
  'components/battlefield/BeastCardTile.tsx',
  'components/model-lab/ModelLab.tsx',
  'components/iching/DaishiCard.tsx',
  'lib/twenty-five-grid/engine.ts',
  'lib/twenty-five-grid/verifier.ts',
  'lib/twenty-five-grid/full-lines.ts',
  'lib/iching-modern-reading.ts',
];

for (const id of PAGE_IDS) {
  assert.match(citations, new RegExp(`pageId: '${id}'`), `${id} 必須有來源資料`);
  for (const book of REQUIRED_BOOKS[id]) {
    assert.ok(citations.includes(book), `${id} 缺少書名／篇名：${book}`);
  }
}

assert.match(citations, /edition:/);
assert.match(citations, /chapter:/);
assert.match(citations, /eraAuthor:/);
assert.match(citations, /五格剖象法為二十世紀初熊崎健翁所創現代體系，不是古代原典/);
assert.match(citations, /任鐵樵/);
assert.match(citations, /四庫全書本/);
assert.match(citations, /維基文庫/);

for (const word of FORBIDDEN) {
  assert.equal(citations.includes(word), false, `來源表不得出現 ${word}`);
  assert.equal(component.includes(word), false, `出處元件不得出現 ${word}`);
}

assert.match(component, /古籍來源/);
assert.match(component, /zh-Hant/);
assert.match(component, /zh-Hans/);
assert.match(component, /\ben:/);
assert.match(component, /\bja:/);
assert.match(component, /\bko:/);
assert.doesNotMatch(component, /backdrop-filter|blur\(/);
assert.doesNotMatch(css, /backdrop-filter|filter:\s*blur/);
assert.match(css, /min-height:\s*44px/);
assert.match(css, /max-width:\s*390px/);
assert.match(nameologySwitch, /get\('mode'\)/);
assert.match(nameologySwitch, /resolveNameologyCitationId/);
assert.match(citations, /nameology-bazi/);

for (const [file, needle] of MOUNTS) {
  const src = read(file);
  assert.ok(src.includes('ClassicalPageCitation') || src.includes('NameologyClassicalCitation'), `${file} 必須掛上古籍來源`);
  assert.ok(src.includes(needle), `${file} 缺少 ${needle}`);
}

const life = read('app/twenty-five-grid/LifeCodesSection.tsx');
const gridPage = read('app/twenty-five-grid/page.tsx');
assert.equal(life.includes('出處待補'), false, '生命三密碼顯示層不得再寫出處待補');
assert.equal(gridPage.includes('出處待補'), false);
assert.equal(gridPage.includes('頁碼待查核'), false);
assert.match(gridPage, /displayTwentyFiveGridSourceText/);
assert.match(gridDisplay, /春秋繁露/);
assert.doesNotMatch(gridDisplay, /VERIFIED/);

assert.doesNotMatch(citations, /iching-modern-reading/);
assert.doesNotMatch(component, /iching-modern-reading/);

const changed = execSync('git diff --name-only HEAD', { cwd: root, encoding: 'utf8' })
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean);
const untracked = execSync('git ls-files --others --exclude-standard', { cwd: root, encoding: 'utf8' })
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean);
const touched = new Set([...changed, ...untracked]);
for (const file of PROTECTED) {
  assert.equal(touched.has(file), false, `受保護檔案被改動：${file}`);
}

for (const file of [
  'app/ghost-asura/page.tsx',
  'app/star-beasts/page.tsx',
  'app/3D/page.tsx',
]) {
  if (fs.existsSync(path.join(root, file))) {
    assert.equal(touched.has(file), false, `本輪不得改 ${file}`);
  }
}

console.log('PASS: 十頁古籍來源資料完整，受保護檔案未改，無待補／偽造標記');
