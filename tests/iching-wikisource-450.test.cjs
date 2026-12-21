const assert = require('node:assert/strict');
const fs = require('node:fs');

const sidecar = JSON.parse(fs.readFileSync('reports/iching/網路直抓來源-20261212.json', 'utf8'));
const skill = JSON.parse(fs.readFileSync('data/iching-skill-file.generated.json', 'utf8'));
const manual = JSON.parse(fs.readFileSync('reports/iching/manual-scan-collations.json', 'utf8'));

const ids = [];
for (let king = 1; king <= 64; king += 1) {
  ids.push(`${king}-0`);
  for (let line = 1; line <= 6; line += 1) ids.push(`${king}-${line}`);
}
ids.push('1-7', '2-7');

assert.equal(ids.length, 450);
assert.equal(Object.keys(sidecar.entries).length, 450);
assert.equal(sidecar.統計.直抓成功, 450);
assert.equal(sidecar.統計.未抓到, 0);

for (const id of ids) {
  const entry = sidecar.entries[id];
  assert.ok(entry, `缺段 ${id}`);
  assert.equal(entry.狀態, '網路直抓', id);
  assert.ok(String(entry.經 || '').trim(), `${id} 缺經`);
  assert.ok(String(entry.疏 || '').trim(), `${id} 缺疏`);
  assert.match(entry.url, /wikisource\.org/);
  if (!String(entry.注 || '').trim()) {
    assert.ok(String(entry.原因 || '').includes('未見王注'), `${id} 缺注但未說明原因`);
  }
}

for (const id of ['4-0', '9-6', '28-0', '49-0']) {
  assert.equal(sidecar.entries[id].狀態, '網路直抓', `${id} 漏抓未補`);
}
for (let i = 0; i <= 6; i += 1) {
  assert.equal(sidecar.entries[`14-${i}`].狀態, '網路直抓');
  assert.equal(sidecar.entries[`15-${i}`].狀態, '網路直抓');
}

assert.equal(skill.classicalCollation['網路直抓'].段數, 450);
assert.equal(Object.keys(skill.classicalCollation['網路直抓'].entries).length, 450);
assert.ok(manual.entries.some((entry) => entry.status === 'VERIFIED'), '既有手工影像對讀 VERIFIED 紀錄必須保留');
assert.match(sidecar.entries['49-0'].經, /已日乃孚/);
assert.match(sidecar.entries['49-0'].字形備註, /已日/);

console.log('PASS: 450段網路古籍來源齊全，漏抓與暫緩已補，缺注已標原因，手工 VERIFIED 仍在');
