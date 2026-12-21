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

for (const id of ids) {
  const jing = String(sidecar.entries[id].經 || '');
  const zhu = String(sidecar.entries[id].注 || '');
  assert.doesNotMatch(jing, /象曰|彖曰|文言曰/, `${id} 經欄混入小象或彖傳`);
  assert.doesNotMatch(jing, /也$/, `${id} 經欄疑似黏入王注`);
  assert.equal(skill.classicalCollation['網路直抓'].entries[id].經, jing, `${id} 技能檔經欄與報告不一致`);
  assert.equal(skill.classicalCollation['網路直抓'].entries[id].注 || '', zhu, `${id} 技能檔注欄與報告不一致`);
}

assert.equal(sidecar.entries['12-3'].經, '六三包羞');
assert.equal(sidecar.entries['31-3'].經, '九三咸其股執其隨往吝');
assert.equal(sidecar.entries['34-2'].經, '九二貞吉');
assert.equal(sidecar.entries['22-1'].經, '初九賁其趾車而徒');
assert.match(sidecar.entries['22-1'].字形備註, /舍/);
assert.doesNotMatch(sidecar.entries['22-1'].經, /舍/);
assert.equal(sidecar.entries['52-0'].經, '艮其背不獲其身行其庭不見其人无咎');
assert.match(sidecar.entries['52-0'].注, /^目无患也/);
assert.equal(sidecar.entries['22-4'].經, '六四賁如皤如白馬翰如匪宼婚媾');
assert.match(sidecar.entries['22-4'].注, /^有應在初/);

const missingZhu = ids.filter((id) => !String(sidecar.entries[id].注 || '').trim());
assert.equal(missingZhu.length, 33, `缺王注應固定 33 段，實際 ${missingZhu.length}：${missingZhu.join('、')}`);
assert.equal(ids.filter((id) => !String(sidecar.entries[id].疏 || '').trim()).length, 0);

const intactJudgments = {
  '8-0': '比吉原筮元永貞无咎不寧方來後夫凶',
  '13-0': '同人于野亨利渉大川利君子貞',
  '26-0': '大畜利貞不家食吉利渉大川',
  '42-0': '益利有攸往利渉大川',
  '59-0': '渙亨王假有廟利渉大川利貞',
  '61-0': '中孚豚魚吉利渉大川利貞',
};
for (const [id, jing] of Object.entries(intactJudgments)) {
  assert.equal(sidecar.entries[id].經, jing, `${id} 完整卦辭不可切斷`);
  assert.equal(String(sidecar.entries[id].注 || '').trim(), '', `${id} 原頁無王注，注欄應留空`);
  assert.ok(String(sidecar.entries[id].原因 || '').includes('未見王注'), `${id} 應恢復缺注標記`);
}

console.log('PASS: 450段網路古籍來源齊全，漏抓與暫緩已補，缺注已標原因，手工 VERIFIED 仍在');
