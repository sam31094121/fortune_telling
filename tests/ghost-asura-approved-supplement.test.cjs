// 守門：八字四柱命中的神煞，阿修羅四欄一個不缺；補齊話術不含術數用語。
const assert = require('node:assert/strict');
const { load } = require('./fixtures/ghost-asura-nature/load.cjs');
const { calculateDualChart } = load('lib/dual-chart.ts');
const { computeGhostAsuraDisplay } = load('lib/server/ghost-asura-display.ts');
const { ASURA_FORBIDDEN_TERMS } = load('lib/asura-display-alias.ts');
const approved = require('../docs/技能戰鬥檔案/鬼魅阿修羅/業主核准-補充印記.json');

assert.equal(Object.keys(approved.seals).length, 12);
for (const s of Object.values(approved.seals)) {
  const text = [s.name, s.declaration, s.action].join('');
  assert.deepEqual(ASURA_FORBIDDEN_TERMS.filter((t) => text.includes(t)), [], s.name);
}
for (const [birthDate, gender] of [['1972-06-24', 'female'], ['1974-06-28', 'male']]) {
  const input = { birthDate, birthTime: '18:00', gender, calendarType: 'solar', timezone: 'Asia/Taipei' };
  const byPillar = calculateDualChart(input).specialStars.byPillar;
  const view = computeGhostAsuraDisplay(input);
  for (const column of view.columns) {
    const shown = new Set(column.seals.map((seal) => seal.id));
    assert.deepEqual((byPillar[column.key] ?? []).filter((hit) => !shown.has(hit.id)).map((hit) => hit.id), [], `${birthDate} ${column.key}`);
    assert.equal(column.countText, `共 ${column.seals.length} 枚印記`);
  }
  const kinds = new Set(view.columns.flatMap((c) => c.seals.map((s) => s.id)));
  assert.equal(Number(view.stats.find((s) => s.tone === 'awakened').value), kinds.size);
}
console.log('PASS asura four columns complete');
