import assert from 'node:assert/strict';
import { calculateDaishi } from '../lib/iching-daishi';
import {
  CLASSICAL_CITATION_HISTORY_HREF,
  CLASSICAL_CITATION_TITLE,
  buildClassicalCitationCatalog,
  buildClassicalCitationView,
  parseClassicalCitationIds,
  volumeFromClassicalUrl,
} from '../lib/iching-classical-citation';
import { getClassicalPassageSource } from '../lib/iching-wikisource-source-gate';

const catalog = buildClassicalCitationCatalog();
assert.equal(catalog.status, 'READY');
assert.equal(catalog.title, CLASSICAL_CITATION_TITLE);
assert.ok(catalog.edition.includes('四庫全書'));
assert.equal(catalog.expected, 450);
assert.equal(catalog.present, 450);
assert.equal(catalog.missingZhuCount, 33);
assert.equal(catalog.historyHref, CLASSICAL_CITATION_HISTORY_HREF);
assert.equal(catalog.unavailable, null);
assert.equal(JSON.stringify(catalog).includes('VERIFIED'), false);

assert.equal(volumeFromClassicalUrl(getClassicalPassageSource('1-0')!.url), '卷01');
assert.equal(volumeFromClassicalUrl(getClassicalPassageSource('64-0')!.url), '卷10');
assert.equal(volumeFromClassicalUrl('https://example.invalid/no-volume'), null);

assert.deepEqual(parseClassicalCitationIds('1-0,99-0,1-0,1-1'), ['1-0', '1-1']);

const qian = buildClassicalCitationView(['1-0', '1-1']);
assert.equal(qian.status, 'READY');
assert.equal(qian.passages.length, 2);
assert.equal(qian.passages[0].經, getClassicalPassageSource('1-0')!.經);
assert.equal(qian.passages[0].注, null);
assert.ok(qian.passages[0].缺欄.includes('注'));
assert.ok(String(qian.passages[0].原因).includes('未見王注'));
assert.equal(qian.passages[0].url, getClassicalPassageSource('1-0')!.url);
assert.equal(qian.passages[1].注, getClassicalPassageSource('1-1')!.注);
assert.equal(qian.passages[1].疏, getClassicalPassageSource('1-1')!.疏);

const missing = buildClassicalCitationView(['8-0']);
assert.equal(missing.passages[0].注, null);
assert.ok(String(missing.passages[0].原因).includes('未見王注'));

const daishi = calculateDaishi(['333', '223', '223', '223', '223', '223'], '出典測試');
const ids = daishi.reading.passages.map((passage) => passage.id);
const resultView = buildClassicalCitationView(ids);
assert.equal(resultView.status, 'READY');
assert.deepEqual(resultView.passages.map((passage) => passage.id), ids);
for (const passage of resultView.passages) {
  const source = getClassicalPassageSource(passage.id);
  assert.ok(source);
  assert.equal(passage.經, source!.經);
  assert.equal(passage.url, source!.url);
}

console.log('PASS: 古籍出典只讀閘門欄位，缺注照實留空，不自標 VERIFIED');
