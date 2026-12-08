const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const text = fs.readFileSync('docs/技能戰鬥檔案/易經/易經技能檔.md', 'utf8');
const archive = text.slice(text.indexOf('## 十六、周易正義六十四卦錄文保存庫'));
const sections = [...archive.matchAll(/<summary>(\d+)．([^<]+)｜來源錄文<\/summary>\s*\n\n來源：([\s\S]*?)SHA256：`([A-Fa-f0-9]+)`。\s*\n\n```text\n([\s\S]*?)\n```/g)];
assert.equal(sections.length, 64, '必須保存64篇完整錄文，不是只有標題');
let lineCount = 0;
for (const [index, section] of sections.entries()) {
  assert.equal(Number(section[1]), index + 1);
  assert.match(section[3], /oldid=\d+/, '每篇需要固定版本來源');
  assert.equal(crypto.createHash('sha256').update(section[5]).digest('hex'), section[4], '保存內容不得無紀錄改寫');
  const labels = new Set([...section[5].matchAll(/(?:^|\n)\s*(初[九六]|[九六][二三四五]|上[九六]|用[九六])[：:，]/g)].map(m => m[1]));
  for (const [position, expression] of [/^初[九六]$/, /^[九六]二$/, /^[九六]三$/, /^[九六]四$/, /^[九六]五$/, /^上[九六]$/].entries()) {
    assert.equal([...labels].filter(label => expression.test(label)).length, 1, `${section[2]}第${position+1}爻標記`);
  }
  assert.equal(labels.size, index < 2 ? 7 : 6);
  if (index === 0) assert.ok(labels.has('用九'));
  if (index === 1) assert.ok(labels.has('用六'));
  lineCount += labels.size;
}
assert.equal(lineCount, 386);
console.log('PASS: 64篇固定來源及原文指紋、384爻標記與乾坤二用；僅結構查核，非影像校勘或解卦核定');
