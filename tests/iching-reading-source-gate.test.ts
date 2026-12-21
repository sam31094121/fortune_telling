import assert from 'node:assert/strict';
import { calculateDaishi } from '../lib/iching-daishi';
import { approvedModernReading } from '../lib/iching-modern-reading';
import { readClassicalPassages } from '../lib/iching-classical-reading';
import {
  classicalWikisourceCoverage,
  getClassicalPassageSource,
  requireClassicalPassageSource,
} from '../lib/iching-wikisource-source-gate';

const coverage = classicalWikisourceCoverage();
assert.equal(coverage.expected, 450);
assert.equal(coverage.present, 450);
assert.equal(coverage.ready, true);
assert.deepEqual(coverage.missing, []);

const reading = readClassicalPassages(1, 1, []);
assert.equal(reading.status, 'SOURCED_CLASSICAL_TEXT');
for (const passage of reading.passages) {
  const source = requireClassicalPassageSource(passage.id);
  assert.ok(source.url.includes('wikisource.org'));
  assert.ok(source.經.trim());
  assert.ok(source.疏.trim());
  assert.equal(passage.source.wikisource.url, source.url);
}

const result = calculateDaishi(['333', '223', '223', '223', '223', '223'], '來源閘門測試');
assert.equal(result.status, 'CALCULATED');
assert.ok(result.reading.passages.length >= 1);
assert.equal(result.asuraGuide.modernStatus.includes('暫不提供解說'), true);
assert.equal(result.asuraGuide.passages[0].modern, null, '正式環境不得在未審定時顯示現代解說');

const passage = reading.passages[0];
assert.equal(approvedModernReading(passage, {
  review: '已審定',
  reviewedBy: '測試',
  reviewedVersion: '2026-12-10.1',
  passageSha256: passage.source.passageSha256,
  quote: '不存在的引文',
  copy: '這是不該出現的憑空解說',
}), null);

assert.equal(getClassicalPassageSource('99-0'), null);
console.log('PASS: 卜卦解讀必須先通過450段古籍來源閘門，缺依據不得產出解說');
