const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const files = [
  'app/ziwei-bazi-shensha/ZiweiBaziShenshaCard.tsx',
  'app/ziwei-bazi-shensha/page.tsx',
  'app/ziwei-bazi-shensha/layout.tsx',
  'components/InstallDesktopShortcut.tsx',
  'components/ZiweiBaziShenshaShare.tsx',
  'components/HomeGuestbook.tsx',
];

const banned = /\bPWA\b|WebAPK|\bManifest\b|\bStandalone\b|\bOrigin\b|\bURL\b/;

function visibleChunks(src) {
  const chunks = [];
  for (const m of src.matchAll(/(['"`])((?:\\.|(?!\1).)*)\1/g)) chunks.push(m[2]);
  for (const m of src.matchAll(/>([^<>{}]+)</g)) chunks.push(m[1]);
  return chunks;
}

for (const file of files) {
  const src = fs.readFileSync(path.join(root, file), 'utf8');
  for (const chunk of visibleChunks(src)) {
    if (!/[\u4e00-\u9fff]/.test(chunk) && !banned.test(chunk)) continue;
    assert.equal(banned.test(chunk), false, `${file} 給客人看的文字含技術名詞：${chunk}`);
  }
}

console.log('PASS: 紫微八字神煞頁與安裝引導皆為白話，無技術名詞');
