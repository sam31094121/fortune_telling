// 阿修羅因果輪迴論（AsuraKarmicCycleEngine）：三數不變、每句有依據、核心話術標平台白話、出處不捏造。
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const output = path.join(root, '.tmp/asura-karmic-cycle-build');
execFileSync(process.execPath, [path.join(root, 'node_modules/typescript/bin/tsc'), 'lib/western-life-code/engine.ts', 'lib/asura-karmic-cycle.ts', '--outDir', output, '--module', 'commonjs', '--target', 'es2022', '--moduleResolution', 'node', '--resolveJsonModule', '--esModuleInterop', '--skipLibCheck'], { cwd: root, stdio: 'inherit' });
const { calculateLifeCode } = require(path.join(output, 'lib/western-life-code/engine.js'));
const K = require(path.join(output, 'lib/asura-karmic-cycle.js'));
let checks = 0;
const ok = (v, m) => { assert(v, m); checks++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };

// 1. 三數算法與改動前一致（基準：origin/main a7a324a 的引擎輸出，查詢日 2026-10-28）
const GOLDEN = {"1974-06-28":{"lifePath":1,"periods":[6,1,3],"challenges":[5,2,3,3],"pinnacles":[7,4,11,9],"year":8,"birthday":28,"attitude":7},"1993-07-24":{"lifePath":8,"periods":[7,6,22],"challenges":[1,2,1,3],"pinnacles":[4,1,5,11],"year":5,"birthday":24,"attitude":4},"1998-10-15":{"lifePath":7,"periods":[1,6,9],"challenges":[5,3,2,8],"pinnacles":[7,6,4,1],"year":8,"birthday":15,"attitude":7},"1983-11-22":{"lifePath":9,"periods":[11,22,3],"challenges":[2,1,1,1],"pinnacles":[33,7,4,5],"year":7,"birthday":22,"attitude":6},"2000-01-01":{"lifePath":4,"periods":[1,1,2],"challenges":[0,1,1,1],"pinnacles":[2,3,5,3],"year":3,"birthday":1,"attitude":2},"1990-01-09":{"lifePath":11,"periods":[1,9,1],"challenges":[8,8,0,0],"pinnacles":[1,1,2,2],"year":2,"birthday":9,"attitude":1},"1980-09-04":{"lifePath":22,"periods":[9,4,9],"challenges":[5,5,0,0],"pinnacles":[4,4,8,9],"year":5,"birthday":4,"attitude":4},"2009-11-11":{"lifePath":33,"periods":[11,11,11],"challenges":[0,0,0,0],"pinnacles":[22,22,8,22],"year":5,"birthday":11,"attitude":4},"1977-10-28":{"lifePath":8,"periods":[1,1,6],"challenges":[0,5,5,5],"pinnacles":[2,7,9,7],"year":3,"birthday":28,"attitude":2},"2001-06-26":{"lifePath":8,"periods":[6,8,3],"challenges":[2,5,3,3],"pinnacles":[5,11,7,9],"year":6,"birthday":26,"attitude":5},"1988-02-29":{"lifePath":3,"periods":[2,11,8],"challenges":[0,6,6,6],"pinnacles":[4,1,5,1],"year":5,"birthday":29,"attitude":4},"1966-12-31":{"lifePath":11,"periods":[3,4,22],"challenges":[1,0,1,1],"pinnacles":[7,8,6,7],"year":8,"birthday":31,"attitude":7}};
for (const [date, expected] of Object.entries(GOLDEN)) {
  const r = calculateLifeCode({ birthDate: date, targetDate: '2026-10-28' });
  for (const [id, value] of Object.entries(expected)) eq(r.cards.find(c => c.id === id).final_value, value, date + ' ' + id);
  const content = r.exploration.answer.primaryReading.content;
  if (!content) continue;
  const kc = content.karmicCycle;
  ok(kc, date + ' 有 karmicCycle');
  eq([kc.numbers.past, kc.numbers.present, kc.numbers.future], expected.periods, date + ' 三數直接取 periods');
  // 2. 每句都有 basis
  const lines = [kc.past, kc.present, kc.future.unchanged, kc.future.changed, ...kc.cross, ...kc.scenes, ...kc.cycle.map(s => s.line)];
  for (const l of lines) {
    ok(typeof l.text === 'string' && l.text.length > 0, '句子不可空');
    ok(l.basis && l.basis.rule.length > 0 && l.basis.reading.length > 0, '缺 basis：' + l.text);
    if (l.basis.sourceId) ok(kc.sources.some(s => s.id === l.basis.sourceId), '未登記的來源 ' + l.basis.sourceId);
  }
  eq(kc.cycle.map(s => s.name), ['過去的因', '遇到的緣', '現在的果', '現在的新因', '未來可能的果', '再形成新的因']);
  ok(kc.future.unchanged.text.startsWith('不改') && kc.future.changed.text.startsWith('改變選擇'), '未來兩個方向');
  ok(kc.cross.length >= 2, '三數交叉句');
  // 大師數不借單位數解說
  for (const [i, n] of expected.periods.entries()) if ([11, 22, 33].includes(n)) ok([kc.past, kc.present, kc.future.unchanged][i].text.includes('大師數'), '大師數只陳述數字');
}

// 3. 核心話術標為平台白話、原文一字不改
const spec = '因不改，果容易重演。果不是終點，而是下一個因的起點。你今天面對的問題，未必全由過去決定；但你今天如何選擇，會影響明天走向何處。真正的輪迴，可以從反覆出現的行為與選擇看見。看清自己的因，才有機會改變後面的果。';
eq(K.KARMIC_CORE_SCRIPT.join(''), spec);
const sample = K.AsuraKarmicCycleEngine({ periods: [6, 1, 3], challenges: [5, 2, 3, 3], personalYear: 8 });
eq(sample.core.short, ['因不改，果容易重演。', '果不是終點，而是下一個因的起點。']);
ok(sample.core.label.includes('平台白話') && sample.core.label.includes('非古籍原文'), '核心話術標平台白話');
ok(!/古籍原文：|出自《/.test(sample.core.label), '不得標成古籍');

// 4. 出處不捏造：語料引文必須在 repo 檔中逐字存在；待補不得有引文；全輸出不得出現 VERIFIED
for (const s of K.KARMIC_SOURCES) {
  ok(['IN_REPO_CORPUS', 'PENDING'].includes(s.status), '狀態只能是語料或待補');
  if (s.status === 'PENDING') { eq([s.quote, s.repoFile, s.statusLabel], [null, null, '待補']); continue; }
  const file = fs.readFileSync(path.join(root, s.repoFile), 'utf8');
  ok(file.includes(s.quote), s.id + ' 引文在 ' + s.repoFile + ' 查不到');
  ok(!s.statusLabel.includes('核定通過') && s.statusLabel.includes('未經人工核定'), '不得自標核定');
}
ok(K.KARMIC_SOURCES.some(s => s.status === 'PENDING'), '待補項目要明確列出');
ok(!JSON.stringify(sample).includes('VERIFIED'), '不得出現 VERIFIED');

// 不足三數就停：不自行補算
eq(K.AsuraKarmicCycleEngine({ periods: null, challenges: null, personalYear: null }).status, 'UNAVAILABLE');
eq(K.AsuraKarmicCycleEngine({ periods: [6, 1], challenges: null, personalYear: null }).status, 'UNAVAILABLE');

// 前端零計算：元件只匯入型別，不呼叫引擎
const ui = fs.readFileSync(path.join(root, 'components/nine-grid/KarmicCycle.tsx'), 'utf8');
ok(ui.includes("import type { AsuraKarmicCycle") && !ui.includes('AsuraKarmicCycleEngine('), '前端只吃伺服器結果');
const css = fs.readFileSync(path.join(root, 'components/nine-grid/KarmicCycle.module.css'), 'utf8');
ok(!/#fff(fff)?\b|(?<![-\w])white(?![-\w])/i.test(css), '不用純白');
ok(css.includes('prefers-reduced-motion'), '減少動態時停止動畫');
const client = fs.readFileSync(path.join(root, 'components/nine-grid/WesternLifeCode.tsx'), 'utf8');
ok(client.includes('<KarmicCycle data={primary.content.karmicCycle} />'), '融入既有阿修羅段落');
console.log('asura-karmic-cycle: ' + checks + ' checks passed');
