const assert = require('node:assert/strict');
const fs = require('node:fs');

const story = JSON.parse(fs.readFileSync('docs/knowledge/yijing-history-story-v1.1.json', 'utf8'));
const page = fs.readFileSync('app/yijing-history/page.tsx', 'utf8');
const reader = fs.readFileSync('components/yijing-history/YijingHistoryReader.tsx', 'utf8');
const layout = fs.readFileSync('app/numerology/layout.tsx', 'utf8');
const daishi = fs.readFileSync('components/iching/DaishiCard.tsx', 'utf8');

assert.equal(story.meta.version, 'V1.1');
assert.equal(story.volumes.length, 8);
assert.equal(story.sources.length, 28);
assert.match(page, /yijing-history-story-v1\.1\.json/);
assert.match(reader, /返回易經八卦/);
assert.match(reader, /story\.meta\.summary/);
assert.match(layout, /YijingHistoryEntry/);
assert.match(layout, /\/yijing-history|YijingHistoryEntry/);
assert.match(layout, /ClassicalSourceCitation/);
assert.doesNotMatch(daishi, /yijing-history/);
assert.doesNotMatch(reader, /openai|generateText|Math\.random/);
const css = fs.readFileSync('components/yijing-history/YijingHistoryReader.module.css', 'utf8');
assert.match(reader, /回到章節選單/);
assert.match(reader, /history-toc/);
assert.match(css, /\.floatToc/);
assert.match(css, /min-height:\s*44px/);
assert.match(css, /font-size:\s*14px/);
console.log('PASS: 歷史故事頁只讀 V1.1 JSON，入口在易經頁外層，未改 DaishiCard');
