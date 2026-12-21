const assert = require('node:assert/strict');
const fs = require('node:fs');

const numerologyPage = fs.readFileSync('app/numerology/page.tsx', 'utf8');
const numerologyLayout = fs.readFileSync('app/numerology/layout.tsx', 'utf8');
const numberFortunePage = fs.readFileSync('app/number-fortune/page.tsx', 'utf8');
const numberFortuneLayout = fs.readFileSync('app/number-fortune/layout.tsx', 'utf8');
const home = fs.readFileSync('app/page.tsx', 'utf8');
const artwork = fs.readFileSync('components/NumberFortuneHomeArtwork.module.css', 'utf8');
const shell = fs.readFileSync('components/numerology/BirthdayMagicSquareShell.tsx', 'utf8');
const square = fs.readFileSync('components/numerology/BirthdayMagicSquare.tsx', 'utf8');

assert.match(numerologyPage, /export \{ default \} from '@\/components\/iching\/DaishiCard'/, '/numerology 必須繼續掛載易經八卦 DaishiCard');
assert.doesNotMatch(numerologyPage, /export default function NumberFortunePage/);
assert.match(numerologyLayout, /YijingHistoryEntry/);
assert.match(numerologyLayout, /BirthdayMagicSquareShell/);
assert.doesNotMatch(numerologyLayout, /showEntry/);

assert.match(numberFortunePage, /export default function NumberFortunePage/);
assert.match(numberFortunePage, /數字論好壞/);
assert.match(numberFortunePage, /fetch\('\/api\/number-fortune'/);
assert.match(numberFortunePage, /萬用碼/);
assert.match(numberFortunePage, /車牌號碼/);
assert.match(numberFortunePage, /電話號碼/);
assert.match(numberFortunePage, /出生年月日/);
assert.match(numberFortunePage, /返回首頁/);
assert.match(numberFortunePage, /hasCompleteNumberCrossVerdict/);
assert.doesNotMatch(numberFortunePage, /DaishiCard/);

assert.match(numberFortuneLayout, /BirthdayMagicSquareShell/);
assert.match(numberFortuneLayout, /showEntry/);
assert.match(shell, /showEntry = SHOW_BIRTHDAY_SQUARE_ENTRY/);
assert.match(square, /result\.verified && recomputeMagicSquareVerified\(result\)/);

assert.equal((home.match(/href="\/numerology"/g) ?? []).length >= 1, true);
assert.match(home, /href="\/numerology"[\s\S]*易經八卦/);
assert.equal((home.match(/href="\/number-fortune"/g) ?? []).length, 1, '首頁只能有一張數字論好壞卡');
assert.match(home, /HomeTranslatedText text="數字論好壞"/);
assert.match(home, /numberFortuneArtwork\.helper/);
assert.doesNotMatch(home, /<p className=\{`\$\{numberFortuneArtwork\.helper\}/);
assert.match(home, /numberFortuneArtwork\.scenery/);
assert.match(home, /numberFortuneArtwork\.title/);
assert.match(home, /order-\[18\]/);
const idxNumerology = home.indexOf('href="/numerology"\n            prefetch\n            className={`${xuanmoStyles.homeCard}');
const idxGhost = home.indexOf('<GhostAsuraHomeEntryLazy />');
const idxTwentyFive = home.indexOf('href="/twenty-five-grid"');
const idxNumberFortune = home.indexOf('href="/number-fortune"');
assert.ok(idxNumerology > 0 && idxGhost > idxNumerology, '易經八卦卡後面仍接原本的阿修羅入口');
assert.ok(!home.slice(idxNumerology, idxGhost).includes('/number-fortune'), '數字論好壞不可插在易經八卦旁邊');
assert.ok(idxNumberFortune > idxTwentyFive && idxTwentyFive > 0, '數字論好壞要放在功能卡片清單最尾端');
assert.doesNotMatch(home, /href="\/number-fortune"[\s\S]{0,800}\/beast-game\/front\//);
assert.doesNotMatch(home, /href="\/number-fortune"[\s\S]{0,800}number-young-foreground/);

assert.match(artwork, /\.scenery/);
assert.match(artwork, /\.artwork/);
assert.match(artwork, /\.title/);
assert.match(artwork, /\/home-entry\/number-fortune-qilin-scenery-v1\.thumb\.webp/);
assert.ok(fs.existsSync('public/home-entry/number-fortune-qilin-scenery-v1.webp'));
assert.ok(fs.existsSync('public/home-entry/number-fortune-qilin-scenery-v1.thumb.webp'));
assert.doesNotMatch(artwork, /\/beast-game\/front\//);
assert.doesNotMatch(artwork, /number-young-foreground/);
assert.doesNotMatch(artwork, /box-shadow:\s*0 0 \d+px/);
assert.doesNotMatch(home, /href="\/number-fortune"[\s\S]{0,1200}number-fortune-qilin[\s\S]{0,200}\/beast-game\/front\//);

for (const file of ['lib/home-english-copy.ts', 'lib/home-japanese-copy.ts', 'lib/korean-copy/home.ts']) {
  const text = fs.readFileSync(file, 'utf8');
  assert.match(text, /數字論好壞/, `${file} 缺少「數字論好壞」`);
  assert.match(text, /輸入 2 到 10 碼，看這組數字的結構節奏。/, `${file} 缺少引導句`);
}

console.log('PASS: 數字論好壞獨立路由、首頁卡片與 /numerology 零回歸檢查');
