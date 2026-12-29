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
  vm.runInNewContext(source, { module: mod, exports: mod.exports, require });
  return mod.exports;
}

const limiter = load('lib/home-trust-vote-limiter.ts');

test('normal visitor can vote, refresh, and vote again without being blocked', () => {
  limiter.resetVoteRateLimiter();
  const ip = '203.0.113.10';
  const t0 = 1_700_000_000_000;
  assert.equal(limiter.checkVoteRateLimit(ip, 'event-a', t0), 'allow');
  limiter.markVoteEventApplied('event-a', t0);
  assert.equal(limiter.checkVoteRateLimit(ip, 'event-b', t0 + 200), 'allow');
  limiter.markVoteEventApplied('event-b', t0 + 200);
  assert.equal(limiter.checkVoteRateLimit(ip, 'event-c', t0 + 400), 'allow');
  limiter.markVoteEventApplied('event-c', t0 + 400);
  assert.equal(limiter.checkVoteRateLimit(ip, 'event-d', t0 + 800), 'allow');
});

test('shared IP still allows a few visitors to vote normally', () => {
  limiter.resetVoteRateLimiter();
  const ip = '198.51.100.20';
  const t0 = 1_700_000_000_000;
  for (let i = 0; i < 12; i++) {
    assert.equal(limiter.checkVoteRateLimit(ip, 'shared-' + i, t0 + i * 300), 'allow');
  }
});

test('real flooding from one IP is still blocked', () => {
  limiter.resetVoteRateLimiter();
  const ip = '192.0.2.8';
  const t0 = 1_700_000_000_000;
  for (let i = 0; i < limiter.VOTE_WINDOW_MAX; i++) {
    assert.equal(limiter.checkVoteRateLimit(ip, 'flood-' + i, t0 + i), 'allow');
  }
  assert.equal(limiter.checkVoteRateLimit(ip, 'flood-over', t0 + limiter.VOTE_WINDOW_MAX), 'limited');
});

test('same event retry is not treated as flooding', () => {
  limiter.resetVoteRateLimiter();
  const ip = '192.0.2.9';
  const t0 = 1_700_000_000_000;
  assert.equal(limiter.checkVoteRateLimit(ip, 'same-event', t0), 'allow');
  assert.equal(limiter.checkVoteRateLimit(ip, 'same-event', t0 + 10), 'inflight');
  limiter.markVoteEventApplied('same-event', t0 + 20);
  assert.equal(limiter.checkVoteRateLimit(ip, 'same-event', t0 + 30), 'duplicate');
});
