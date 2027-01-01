const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { test } = require('node:test');

function load(file) {
  const mod = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(source, {
    module: mod,
    exports: mod.exports,
    require,
    crypto: globalThis.crypto,
  });
  return mod.exports;
}

const sync = load('lib/home-trust-sync.ts');

test('homepage trust reads wait three minutes and only refresh while the page is visible', () => {
  assert.equal(sync.HOME_TRUST_READ_INTERVAL_MS, 180000);
  assert.equal(sync.shouldRefreshHomeTrust('visible'), true);
  assert.equal(sync.shouldRefreshHomeTrust('hidden'), false);
  assert.equal(sync.shouldRefreshHomeTrust('prerender'), false);
});

test('failed visit writes back off and stop after three retries', () => {
  assert.equal(sync.HOME_TRUST_VIEW_RETRY_MAX, 3);
  assert.equal(sync.nextHomeTrustViewRetryDelay(0), 15000);
  assert.equal(sync.nextHomeTrustViewRetryDelay(1), 30000);
  assert.equal(sync.nextHomeTrustViewRetryDelay(2), 60000);
  assert.equal(sync.nextHomeTrustViewRetryDelay(3), null);
  assert.equal(sync.nextHomeTrustViewRetryDelay(-1), null);
});

test('two homepage counters share one in-flight trust read', async () => {
  let calls = 0;
  const read = sync.createSharedHomeTrustRead(async () => {
    calls += 1;
    await new Promise(resolve => setTimeout(resolve, 30));
    return { ok: true, calls };
  });
  const [first, second, third] = await Promise.all([read(), read(), read()]);
  assert.equal(calls, 1);
  assert.equal(first.calls, 1);
  assert.equal(second.calls, 1);
  assert.equal(third.calls, 1);
  await read();
  assert.equal(calls, 2);
});

test('trust card source keeps shared reading, slow visible refresh, and honest offline copy', () => {
  const hook = fs.readFileSync('components/useHomeTrust.ts', 'utf8');
  const counter = fs.readFileSync('components/FeatureVisitorCounter.tsx', 'utf8');
  const voteCard = fs.readFileSync('components/AiTrustFeedback.tsx', 'utf8');
  const form = fs.readFileSync('app/components/home-trust/FeedbackForm.tsx', 'utf8');
  assert.match(hook, /createSharedHomeTrustRead/);
  assert.match(hook, /readHomeTrustReadyLocalSnapshot/);
  assert.match(hook, /hydrateLocalCacheIfNeeded/);
  assert.match(hook, /HOME_TRUST_READ_INTERVAL_MS/);
  assert.match(hook, /visibilityState/);
  assert.doesNotMatch(hook, /setInterval\([^)]*30000/);
  assert.doesNotMatch(counter, /setInterval\(/);
  assert.match(counter, /sharedVisitConfirmed/);
  assert.match(counter, /nextHomeTrustViewRetryDelay/);
  assert.match(counter, /HOME_TRUST_STATUS_SLOT_STYLE/);
  assert.match(voteCard, /HOME_TRUST_STATUS_SLOT_STYLE/);
  assert.match(counter, /statusNote/);
  assert.match(voteCard, /statusNote/);
  assert.doesNotMatch(counter, /offline &&/);
  assert.doesNotMatch(voteCard, /offline &&/);
  assert.match(form, /SAVED_LOCALLY/);
  assert.doesNotMatch(form, /keepLocally\(\);\s*finishOk/);
  assert.equal(sync.HOME_TRUST_OFFLINE_NOTE, '暫時離線，僅顯示此裝置紀錄');
  assert.equal(sync.HOME_TRUST_CHECKING_NOTE, '確認中・此裝置紀錄');
  assert.equal(sync.HOME_TRUST_FEEDBACK_LOCAL_NOTE, '目前暫時無法送出，已先存在此裝置，恢復後會自動補送');
  assert.equal(sync.homeTrustStatusNote(true, false), '確認中・此裝置紀錄');
  assert.equal(sync.homeTrustStatusNote(false, true), '暫時離線，僅顯示此裝置紀錄');
  assert.equal(sync.HOME_TRUST_STATUS_SLOT_STYLE.fontSize, 14);
  assert.ok(sync.HOME_TRUST_STATUS_SLOT_STYLE.fontWeight >= 600);
  assert.equal(sync.HOME_TRUST_STATUS_SLOT_STYLE.whiteSpace, 'nowrap');
  assert.equal(sync.HOME_TRUST_STATUS_SLOT_STYLE.height, 26);
  assert.equal(sync.HOME_TRUST_STATUS_SLOT_STYLE.height, sync.HOME_TRUST_STATUS_SLOT_STYLE.minHeight);
  assert.equal(sync.HOME_TRUST_STATUS_SLOT_STYLE.minHeight, sync.HOME_TRUST_STATUS_SLOT_STYLE.maxHeight);
  assert.equal(sync.HOME_TRUST_RATE_LIMIT_NOTE, '操作太頻繁，請稍後再試。');
});
