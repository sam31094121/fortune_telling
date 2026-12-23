const assert = require('node:assert/strict');
const fs = require('node:fs');

const layout = fs.readFileSync('app/numerology/layout.tsx', 'utf8');
const css = fs.readFileSync('app/numerology/numerology-cls.module.css', 'utf8');
const daishi = fs.readFileSync('components/iching/DaishiCard.tsx', 'utf8');
const citationCss = fs.readFileSync('components/iching/ClassicalSourceCitation.module.css', 'utf8');

assert.match(layout, /numerology-cls\.module\.css/);
assert.match(layout, /ClassicalSourceCitation/);
assert.match(layout, /YijingHistoryEntry/);
assert.match(css, /margin-top:\s*60px/);
assert.match(css, /margin-top:\s*52px/);
assert.match(css, /margin-top:\s*570px/);
assert.match(css, /margin-top:\s*452px/);
assert.match(css, /:not\(:has\(> div\)\)/);
assert.match(css, /:not\(:has\(> details\)\)/);
assert.doesNotMatch(css, /display:\s*flex/);
assert.doesNotMatch(daishi, /numerology-cls/);
assert.match(citationCss, /min-height:\s*48px/);
assert.match(layout, /numerology-visual\.module\.css/);
assert.match(layout, /NumerologyHomeNav/);

console.log('PASS: /numerology 以預留高度穩定代筮表單與出典卡，未改 DaishiCard');
