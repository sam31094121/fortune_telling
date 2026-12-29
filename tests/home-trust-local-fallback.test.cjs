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
    require(id) {
      if (id === '@/lib/home-trust-contract') return load('lib/home-trust-contract.ts');
      return require(id);
    },
  });
  return mod.exports;
}

function memoryStorage(seed) {
  const data = { ...(seed || {}) };
  return {
    getItem: key => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value); },
    dump: () => data,
  };
}

const fallback = load('lib/home-trust-local-fallback.ts');
const epoch = 'home-20261108-v2';

test('clean local start stays honest: views begin at zero until this visit is counted', () => {
  fallback.resetHomeTrustFallbackMemoryForTests();
  const storage = memoryStorage();
  assert.equal(JSON.stringify(fallback.readHomeTrustFallbackSnapshot(storage)), JSON.stringify({
    epoch, agreeCount: 0, disagreeCount: 0, viewCount: 0, revision: 0,
  }));
  const afterView = fallback.applyHomeTrustLocalIncrement(storage, 'view', 'visit-1');
  assert.equal(afterView.viewCount, 1);
  assert.equal(afterView.agreeCount, 0);
  assert.equal(afterView.disagreeCount, 0);
});

test('cached real totals become the baseline and local votes add on top', () => {
  fallback.resetHomeTrustFallbackMemoryForTests();
  const storage = memoryStorage();
  fallback.cacheHomeTrustCloudSnapshot(storage, {
    epoch, agreeCount: 12, disagreeCount: 3, viewCount: 40, revision: 55,
  });
  fallback.applyHomeTrustLocalIncrement(storage, 'agree', 'agree-1');
  fallback.applyHomeTrustLocalIncrement(storage, 'disagree', 'disagree-1');
  fallback.applyHomeTrustLocalIncrement(storage, 'view', 'visit-2');
  assert.equal(JSON.stringify(fallback.readHomeTrustFallbackSnapshot(storage)), JSON.stringify({
    epoch, agreeCount: 13, disagreeCount: 4, viewCount: 41, revision: 58,
  }));
  assert.equal(fallback.readHomeTrustLastVote(storage), 'disagree');
});

test('the same event id is not counted twice, and reload keeps the local record', () => {
  fallback.resetHomeTrustFallbackMemoryForTests();
  const storage = memoryStorage();
  fallback.applyHomeTrustLocalIncrement(storage, 'agree', 'same-agree');
  fallback.applyHomeTrustLocalIncrement(storage, 'agree', 'same-agree');
  fallback.resetHomeTrustFallbackMemoryForTests();
  const reloaded = fallback.readHomeTrustFallbackSnapshot(storage);
  assert.equal(reloaded.agreeCount, 1);
  fallback.applyHomeTrustLocalIncrement(storage, 'agree', 'same-agree');
  assert.equal(fallback.readHomeTrustFallbackSnapshot(storage).agreeCount, 1);
});

test('a later cloud snapshot replaces local increments and becomes the new cache', () => {
  fallback.resetHomeTrustFallbackMemoryForTests();
  const storage = memoryStorage();
  fallback.cacheHomeTrustCloudSnapshot(storage, {
    epoch, agreeCount: 8, disagreeCount: 1, viewCount: 20, revision: 29,
  });
  fallback.applyHomeTrustLocalIncrement(storage, 'agree', 'offline-agree');
  fallback.cacheHomeTrustCloudSnapshot(storage, {
    epoch, agreeCount: 9, disagreeCount: 1, viewCount: 21, revision: 31,
  });
  assert.equal(JSON.stringify(fallback.readHomeTrustFallbackSnapshot(storage)), JSON.stringify({
    epoch, agreeCount: 9, disagreeCount: 1, viewCount: 21, revision: 31,
  }));
});

test('feedback is stored locally without inventing public totals', () => {
  fallback.resetHomeTrustFallbackMemoryForTests();
  const storage = memoryStorage();
  fallback.saveHomeTrustLocalFeedback(storage, {
    clientId: 'feedback-1',
    vote: 'DISAGREE',
    message: '希望手機更好按',
    category: '操作不好用',
    savedAt: '2026-12-28T00:00:00.000Z',
  });
  fallback.saveHomeTrustLocalFeedback(storage, {
    clientId: 'feedback-1',
    vote: 'DISAGREE',
    message: '希望手機更好按',
    category: '操作不好用',
    savedAt: '2026-12-28T00:00:00.000Z',
  });
  assert.equal(fallback.readHomeTrustLocalFeedback(storage).length, 1);
  assert.equal(fallback.readHomeTrustLocalFeedback(storage)[0].message, '希望手機更好按');
  assert.equal(fallback.readHomeTrustLocalFeedback(storage)[0].clientId, 'feedback-1');
  fallback.removeHomeTrustLocalFeedback(storage, 'feedback-1');
  assert.equal(fallback.readHomeTrustLocalFeedback(storage).length, 0);
  assert.equal(fallback.readHomeTrustFallbackSnapshot(storage).agreeCount, 0);
});

test('failed votes keep the same pending event id until the cloud confirms them', () => {
  fallback.resetHomeTrustFallbackMemoryForTests();
  const storage = memoryStorage();
  fallback.applyHomeTrustLocalIncrement(storage, 'disagree', 'vote-keep');
  fallback.applyHomeTrustLocalIncrement(storage, 'disagree', 'vote-keep');
  assert.equal(JSON.stringify(fallback.readHomeTrustPendingVotes(storage)), JSON.stringify([
    { kind: 'disagree', eventId: 'vote-keep' },
  ]));
  fallback.cacheHomeTrustCloudSnapshot(storage, {
    epoch, agreeCount: 2, disagreeCount: 4, viewCount: 9, revision: 15,
  });
  assert.equal(fallback.readHomeTrustPendingVotes(storage)[0].eventId, 'vote-keep');
  fallback.clearHomeTrustPendingVote(storage, 'vote-keep');
  assert.equal(fallback.readHomeTrustPendingVotes(storage).length, 0);
});

test('ready local snapshot stays empty until a real cache or local action exists', () => {
  fallback.resetHomeTrustFallbackMemoryForTests();
  const storage = memoryStorage();
  assert.equal(fallback.readHomeTrustReadyLocalSnapshot(storage), null);
  fallback.cacheHomeTrustCloudSnapshot(storage, {
    epoch, agreeCount: 6, disagreeCount: 2, viewCount: 11, revision: 19,
  });
  assert.equal(JSON.stringify(fallback.readHomeTrustReadyLocalSnapshot(storage)), JSON.stringify({
    epoch, agreeCount: 6, disagreeCount: 2, viewCount: 11, revision: 19,
  }));
});

test('blocked storage still keeps a session fallback instead of crashing', () => {
  fallback.resetHomeTrustFallbackMemoryForTests();
  const blocked = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); },
  };
  const snapshot = fallback.applyHomeTrustLocalIncrement(blocked, 'view', 'visit-blocked');
  assert.equal(snapshot.viewCount, 1);
});
