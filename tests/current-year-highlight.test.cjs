// 當年年份標示（台灣時間）跨年單元測試
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const output = fs.mkdtempSync(path.join(os.tmpdir(), 'current-year-highlight-'));
execFileSync(process.execPath, [path.join(root, 'node_modules/typescript/bin/tsc'), 'lib/current-year-highlight.ts', '--outDir', output, '--module', 'commonjs', '--target', 'es2020', '--moduleResolution', 'node', '--skipLibCheck'], { cwd: root, stdio: 'inherit' });
const { getCurrentTaipeiYear, isCurrentTaipeiYear, parseYearValue, currentYearElementOf } = require(path.join(output, 'current-year-highlight.js'));

let passed = 0;
function check(name, fn) { fn(); passed++; console.log('PASS', name); }

check('2026-12-31T23:59:59+08:00 當年為 2026', () => {
  const now = new Date('2026-12-31T23:59:59+08:00');
  assert.equal(getCurrentTaipeiYear(now), 2026);
  assert.equal(isCurrentTaipeiYear(2026, now), true);
  assert.equal(isCurrentTaipeiYear(2027, now), false);
});

check('2027-01-01T00:00:00+08:00 自動切換為 2027', () => {
  const now = new Date('2027-01-01T00:00:00+08:00');
  assert.equal(getCurrentTaipeiYear(now), 2027);
  assert.equal(isCurrentTaipeiYear(2027, now), true);
  assert.equal(isCurrentTaipeiYear(2026, now), false);
});

check('2028-06-15T12:00:00+08:00 自動為 2028', () => {
  const now = new Date('2028-06-15T12:00:00+08:00');
  assert.equal(getCurrentTaipeiYear(now), 2028);
  assert.equal(isCurrentTaipeiYear(2028, now), true);
  assert.equal(isCurrentTaipeiYear(2027, now), false);
});

check('以台灣時間為準，不受主機時區影響（UTC 2026-12-31T16:00Z = 台北 2027-01-01 00:00）', () => {
  assert.equal(getCurrentTaipeiYear(new Date('2026-12-31T15:59:59Z')), 2026);
  assert.equal(getCurrentTaipeiYear(new Date('2026-12-31T16:00:00Z')), 2027);
  // 美西時間 2026-12-31 08:00 = 台北 2027-01-01 00:00
  assert.equal(getCurrentTaipeiYear(new Date('2026-12-31T08:00:00-08:00')), 2027);
});

check('支援數字與字串年份', () => {
  const now = new Date('2026-06-01T12:00:00+08:00');
  assert.equal(isCurrentTaipeiYear('2026', now), true);
  assert.equal(isCurrentTaipeiYear('2026年', now), true);
  assert.equal(isCurrentTaipeiYear('2026 丙午年', now), true);
  assert.equal(isCurrentTaipeiYear('2025年', now), false);
  assert.equal(isCurrentTaipeiYear('abc', now), false);
  assert.equal(isCurrentTaipeiYear(null, now), false);
  assert.equal(parseYearValue('2027'), 2027);
});

check('五行點綴只讀既有資料', () => {
  assert.equal(currentYearElementOf({ ganzhi: '丙午' }), '火');
  assert.equal(currentYearElementOf({ pillar: '丁未' }), '火');
  assert.equal(currentYearElementOf({ element: '水' }), '水');
  assert.equal(currentYearElementOf({ ganzhi: '庚戌' }), '金');
  assert.equal(currentYearElementOf({}), undefined);
});

fs.rmSync(output, { recursive: true, force: true });
console.log('current-year-highlight: ' + passed + ' passed');
