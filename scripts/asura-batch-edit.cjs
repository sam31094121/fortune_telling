// Invoked inside the shared writer lock. Candidates contain only the proposed keys.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const ts = require('typescript');
const [registry, candidate, batch, line, sentence] = process.argv.slice(2);
const raw = fs.readFileSync(registry, 'utf8');
const edits = JSON.parse(fs.readFileSync(candidate, 'utf8').replace(/^\uFEFF/, ''));
const source = ts.parseJsonText(registry, raw);
const prop = (object, key) => object.properties.find(p => p.name.text === key)?.initializer;
const entries = prop(source.statements[0].expression, 'entries');
const patches = [];
const newline = raw.includes('\r\n') ? '\r\n' : '\n';
function replace(node, value, indent) {
  const text = JSON.stringify(value, null, 2).replaceAll('\n', newline + ' '.repeat(indent));
  patches.push([node.getStart(source), node.end, text]);
}
if (line) {
  const entry = prop(entries, batch + '-' + line);
  const sample = prop(entry, '試讀樣板');
  const target = sample || prop(entry, '五層話術');
  const allowed = sample ? [sentence] : {當下處境:['破','鎖'],爻意:['斷','立'],今日行動:['行']}[sentence];
  for (const [key,value] of Object.entries(edits)) {
    assert(allowed.includes(key) && typeof value === 'string' && value.trim());
    replace(prop(target,key),value,0);
  }
} else {
  const additions = [];
  for (const [id, entry] of Object.entries(edits)) {
    assert(new RegExp('^'+Number(batch)+'-[1-6]$').test(id));
    assert(id !== '9-6' && entry && typeof entry === 'object' && !Array.isArray(entry));
    const node = prop(entries,id);
    if (node) replace(node,entry,4);
    else additions.push(JSON.stringify(id)+': '+JSON.stringify(entry,null,2).replaceAll('\n',newline+'    '));
  }
  if (additions.length) {
    const end = entries.properties.at(-1).end;
    patches.push([end,end,','+newline+'    '+additions.join(','+newline+'    ')]);
  }
}
assert(!(batch === '9' && line === '6'));
let result = raw;
for (const [start,end,value] of patches.sort((a,b)=>b[0]-a[0])) result=result.slice(0,start)+value+result.slice(end);
assert(result !== raw, '缺少實際修訂');
JSON.parse(result);
const temp = registry + '.' + randomUUID() + '.tmp';
try {
  fs.writeFileSync(temp,result,{flag:'wx'});
  fs.renameSync(temp,registry);
} catch (error) {
  if (fs.existsSync(temp)) fs.unlinkSync(temp);
  throw error;
}
