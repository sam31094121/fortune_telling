const assert = require('node:assert/strict');
const fs = require('node:fs');

const layout = fs.readFileSync('app/numerology/layout.tsx', 'utf8');
const citation = fs.readFileSync('components/iching/ClassicalSourceCitation.tsx', 'utf8');
const css = fs.readFileSync('components/iching/ClassicalSourceCitation.module.css', 'utf8');
const helper = fs.readFileSync('lib/iching-classical-citation.ts', 'utf8');
const daishi = fs.readFileSync('components/iching/DaishiCard.tsx', 'utf8');
const api = fs.readFileSync('app/api/iching-classical-citation/route.ts', 'utf8');

assert.match(layout, /ClassicalSourceCitation/);
assert.match(layout, /YijingHistoryEntry/);
assert.doesNotMatch(daishi, /ClassicalSourceCitation|iching-classical-citation/);
assert.match(citation, /\/api\/iching-classical-citation/);
assert.match(citation, /zh-Hant/);
assert.match(citation, /zh-Hans/);
assert.match(citation, /\ben:/);
assert.match(citation, /\bja:/);
assert.match(citation, /\bko:/);
assert.match(citation, /classic-/);
assert.doesNotMatch(citation, /iching-modern-reading|易經現代解卦話術|VERIFIED/);
assert.doesNotMatch(helper, /iching-modern-reading|易經現代解卦話術/);
assert.doesNotMatch(helper, /status:\s*'VERIFIED'|\"VERIFIED\"/);
assert.match(api, /buildClassicalCitationView/);
assert.match(citation, /styles\.wrap/);
assert.match(css, /min-height:\s*44px/);
assert.match(css, /max-width:\s*390px/);
assert.match(css, /rgba\(201, 164, 92/);
assert.doesNotMatch(css, /backdrop-filter|blur\(/);
assert.doesNotMatch(citation, /僅供參考|免責聲明|禁止/);

console.log('PASS: 古籍出典掛在易經頁外層，未改 DaishiCard，五語與手機觸控已備');
