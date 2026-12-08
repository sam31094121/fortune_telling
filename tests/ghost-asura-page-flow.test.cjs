// Exercise the real page handlers with a small hook harness; browser QA covers focus/geometry.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const load = require('./helpers/load-iching-shensha-ui.cjs');
const { dualChartHourStatus } = load('lib/dual-chart-form.ts');
const BirthForm = () => null;
const Card = () => null;
const Conversation = () => null;
let cursor = 0;
const states = [];
const effects = [];
let pendingEffects = [];
let unlocked = true;
const listeners = new Map();
const timers = new Map();
let timerId = 0;
let cardElement = null;
let audioCleanups = 0;
const particleCalls = [];
const particles = {
  createCardEnergyFlow: card => particleCalls.push(['card', card]),
  createImpressionGlow: element => particleCalls.push(['glow', element]),
  createShockwave: () => particleCalls.push(['shockwave']),
  // 開卡時一次批次讀幾何（GhostAsuraPageClient 效能修正）：粒子畫布容器的位置。
  getContainerRect: () => ({ left: 0, top: 0, width: 400, height: 800 }),
};
const router = { refresh() {} };
const hooks = {
  ...React, useMemo: fn => fn(), useCallback: fn => fn,
  useRef(initial) { const index = cursor++; return states[index] ??= { current: initial }; },
  useEffect(fn, deps) {
    const index = cursor++;
    if (!effects[index] || deps.some((x, i) => !Object.is(x, effects[index].deps[i]))) {
      pendingEffects.push(() => { effects[index]?.cleanup?.(); effects[index] = { deps, cleanup: fn() }; });
    }
  },
  useState(initial) {
    const index = cursor++;
    if (!(index in states)) states[index] = initial;
    return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value; }];
  },
};
let send;
let requests = 0;
const target = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/ghost-asura/GhostAsuraPageClient.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText, {
  module: target, exports: target.exports, console: { error() {} }, AbortController,
  window: {
    addEventListener: (key, fn) => listeners.set(key, fn),
    removeEventListener: key => listeners.delete(key),
    setTimeout: (fn, delay) => { fn.delay = delay; timers.set(++timerId, fn); return timerId; },
    clearTimeout: id => timers.delete(id),
    matchMedia: () => ({ matches: true }),
  },
  document: {
    querySelector: () => null,
  },
  fetch: (...args) => { requests++; return send(...args); },
  require(id) {
    if (id === 'react') return hooks;
    if (id === 'next/navigation') return { useRouter: () => router };
    if (id === 'next/link') return () => null;
    if (id.endsWith('.module.css')) return { __esModule: true, default: new Proxy({}, { get: (_, k) => typeof k === 'string' ? k : undefined }) }; // CSS module：class 名稱照原名回傳，讓測試認得卡片揭示容器
    if (id === '@/components/UnifiedBirthForm') return { UnifiedBirthForm: BirthForm, hourBranchToBirthTime: (b) => (b && b !== 'unknown' ? ({ wu: '11:30' })[b] : undefined) };
    if (id === '@/components/IdentitySplitSelector') return { default: () => null };
    if (id === '@/lib/identity-split-client') return {
      getAnalysisIdentityTarget: () => 'self',
      IDENTITY_TARGET_UPDATED_EVENT: 'identity-target-updated',
    };
    if (id === '@/lib/ghost-asura-download') return { downloadAsPDF: () => {}, downloadAsImage: () => {}, generateFilename: () => 'asura' };
    if (id === '@/lib/ghost-asura-animation') return { getCardRevealAnimation: () => ({}), getImpressionGlowAnimation: () => ({}), getScrollFormationAnimation: () => ({}), getTotalAnimationDuration: () => 0 };
    if (id === '@/lib/ghost-asura-audio') return { initializeAudio: async () => {}, cleanupAudio: () => { audioCleanups++; }, playCardRevealSound: () => {}, playImpressionGlowSound: () => {}, playShareSuccessSound: () => {}, playDownloadSuccessSound: () => {} };
    if (id === '@/features/ghost-asura/components/asura-now-sfx') return { ASURA_SOUND_ENABLED: false };
    if (id === '@/lib/ghost-asura-particles') return { initializeParticleSystem: () => {}, getParticleSystem: () => particles, cleanupParticleSystem: () => {} };
    if (id === '@/features/ghost-asura/components/GhostAsuraCard') return { GhostAsuraCard: Card };
    // 2026-11-09 開卡前離屏排版預熱（看不見、不含命盤內容的效能元件）；本測試只驗頁面流程，用空元件代替。
    if (id === '@/features/ghost-asura/components/AsuraLayoutPrewarm') return { AsuraLayoutPrewarm: () => null };
    if (id === './skill/AsuraConversation') return { default: Conversation, __esModule: true };
    if (id === '@/features/ghost-asura/components/AsuraVoiceCard') return load('features/ghost-asura/components/AsuraVoiceCard.tsx');
    if (id === '@/lib/dual-chart-form') return { dualChartHourStatus };
    if (id === '@/lib/share-preview') return { withShareVersion: url => url };
    if (id === '@/components/bazi/customer/ElementTreasureOrb') return { ElementTreasureOrb: () => null };
    if (id === '@/components/bazi/customer/elementOrbPalette') return { ORB_MATERIAL: { 空: { light: '#dfd8ff' }, 風: { light: '#8dffcd' }, 水: { light: '#60edff' }, 火: { light: '#ff9fc5' }, 地: { light: '#ffe198' } } };
    return require(id);
  },
});
function render() {
  cursor = 0;
  const tree = target.exports.default({ unlocked, configured: true });
  const card = find(tree, x => x.type === 'div' && (x.props?.style?.animation?.startsWith('asuraCardReveal') || x.props?.className === 'asuraCardReveal'));
  if (card) card.props.ref.current = cardElement;
  const queued = pendingEffects; pendingEffects = []; queued.forEach(fn => fn());
  return tree;
}
function find(tree, predicate) {
  if (!tree || typeof tree !== 'object') return undefined;
  if (predicate(tree)) return tree;
  for (const child of React.Children.toArray(tree.props?.children)) {
    const hit = find(child, predicate);
    if (hit) return hit;
  }
}
const form = () => find(render(), item => item.type === BirthForm);
const result = () => find(render(), item => item.props?.['data-ghost-asura-result'] === 'ready');
const tick = () => new Promise(resolve => setImmediate(resolve));
const ready = { birthDate: '1990-01-01', gender: 'male', birthHourBranch: 'wu', birthTime: '11:30' };
(async () => {
  form().props.onChange(ready);
  send = async () => ({ ok: true, status: 200, json: async () => ({ data: { contract: 'ghost-asura-display/v1', fixture: 'A' } }) });
  form().props.onSubmit(ready);
  assert.equal(find(render(), item => item.type === 'fieldset').props.disabled, true, 'All choices lock during request');
  await tick();
  assert.ok(result());
  form().props.onChange({ ...ready });
  assert.ok(result(), 'A no-op blur must not erase the chart');
  const changed = { ...ready, birthDate: '1990-02-09' };
  form().props.onChange(changed);
  assert.equal(result(), undefined, 'Changed birth data must remove stale result immediately');
  form().props.onSubmit(changed);
  await tick();
  assert.ok(result());
  const unknown = { ...changed, timeUnknown: true, birthHourBranch: 'unknown' };
  form().props.onChange(unknown);
  const before = requests;
  form().props.onSubmit(unknown);
  await tick();
  assert.equal(requests, before, 'Unknown hour never calls the calculation endpoint');
  assert.equal(result(), undefined);
  assert.match(find(render(), item => item.props?.role === 'alert').props.children, /阿修羅秘卷/);
  form().props.onChange(ready);
  send = async () => { throw new Error('連線失敗，請稍後再試。'); };
  form().props.onSubmit(ready);
  await tick();
  assert.equal(result(), undefined, 'Failed requests never keep or fabricate a result');
  assert.equal(form().props.disabled, false, 'Retry is available after an error');
  assert.match(find(render(), item => item.props?.role === 'alert').props.children, /連線失敗/);
  assert.equal(form().props.value.birthDate, ready.birthDate, 'Failed request does not erase the form');

  const pending = [];
  send = (url, options) => new Promise((resolve, reject) => pending.push({ resolve, reject, options }));
  const succeed = (request, fixture) => request.resolve({ ok: true, status: 200, json: async () => ({ data: { contract: 'ghost-asura-display/v1', fixture } }) });
  const currentFixture = () => find(render(), x => x.type === Card)?.props.display.fixture;
  const submit = form().props.onSubmit;
  const calls = requests;
  submit(ready); submit(ready);
  assert.equal(requests - calls, 1, 'Same-render double click must send exactly one request');
  form().props.onChange(changed);
  assert.equal(pending[0].options.signal.aborted, true, 'Input change aborts transport');
  form().props.onSubmit(changed);
  succeed(pending[1], 'new'); await tick();
  succeed(pending[0], 'old'); await tick(); // even an abort-ignoring transport cannot revive it
  assert.equal(currentFixture(), 'new', 'Late old result cannot replace current result');

  form().props.onSubmit(changed);
  const stale = pending[2];
  form().props.onChange(ready);
  form().props.onSubmit(ready);
  stale.reject(new Error('OLD ERROR')); await tick();
  assert.equal(form().props.disabled, true, 'Old finally cannot unlock a newer request');
  assert.equal(find(render(), x => x.props?.role === 'alert'), undefined, 'Old error cannot pollute current form');
  succeed(pending[3], 'latest'); await tick();
  assert.equal(currentFixture(), 'latest');
  form().props.onSubmit(ready);
  listeners.get('pageshow')();
  succeed(pending[4], 'before-refresh'); await tick();
  assert.equal(result(), undefined, 'Page restoration invalidates in-flight result');
  form().props.onSubmit(ready);
  [...timers.values()][0]();
  succeed(pending[5], 'expired'); await tick();
  assert.equal(result(), undefined, 'Expired session cannot revive result');
  form().props.onSubmit(ready);
  unlocked = false; render();
  succeed(pending[6], 'locked'); await tick();
  unlocked = true; render();
  assert.equal(result(), undefined, 'Relocking then unlocking never revives a previous request');

  // 時辰由有效值改為 unknown：既有請求被中止、舊結果清除、且不發送新 reading 請求
  form().props.onChange(ready);
  form().props.onSubmit(ready);
  const pendingValid = pending[pending.length - 1];
  succeed(pendingValid, 'hour-valid-result'); await tick();
  assert.equal(currentFixture(), 'hour-valid-result', 'Valid hour generates result');

  form().props.onSubmit(ready);
  const inFlightReq = pending[pending.length - 1];
  assert.equal(inFlightReq.options.signal.aborted, false, 'In-flight request is pending and not aborted');
  const reqsBeforeUnknown = requests;

  const changedToUnknown = { ...ready, birthHourBranch: 'unknown', timeUnknown: true };
  form().props.onChange(changedToUnknown);

  assert.equal(inFlightReq.options.signal.aborted, true, 'Changing hour to unknown aborts in-flight request');
  assert.equal(result(), undefined, 'Changing hour to unknown clears existing result immediately');
  assert.equal(requests, reqsBeforeUnknown, 'Changing hour to unknown does not send reading request');

  succeed(inFlightReq, 'late-stale'); await tick();
  assert.equal(result(), undefined, 'Late response from aborted request cannot restore result');

  form().props.onSubmit(changedToUnknown);
  await tick();
  assert.equal(requests, reqsBeforeUnknown, 'Submitting unknown hour never triggers reading API');
  assert.equal(result(), undefined, 'Result stays undefined when hour is unknown');
  assert.match(find(render(), item => item.props?.role === 'alert').props.children, /阿修羅秘卷/);

  form().props.onChange(ready);
  const namedProfile = { ...ready, name: '測試甲', targetDate: '2026-11-03', country: '台灣' };
  form().props.onChange(namedProfile);
  form().props.onSubmit(namedProfile);
  const homeRead = pending.at(-1);
  const homePayload = JSON.parse(homeRead.options.body);
  homeRead.resolve({ ok: true, status: 200, json: async () => ({ data: { contract: 'ghost-asura-display/v1', fixture: 'conversation-ready', audit: { listing: { ok: true } }, hourAssumed: false } }) });
  await tick();
  const homeConversation = () => find(render(), x => x.type === Conversation);
  assert.ok(homeConversation(), 'homepage mounts existing guide after verified known-time result');
  assert.deepEqual(JSON.parse(JSON.stringify(homeConversation().props.birthInput)), homePayload, 'conversation uses exact completed payload incl name, branch, identity and target date');
  const requestsAfterHomeRead = requests;
  render();
  assert.equal(requests, requestsAfterHomeRead, 'mount does not submit conversation automatically');
  listeners.get('identity-target-updated')({ detail: { target: 'guest' } }); render();
  assert.equal(homeConversation(), undefined, 'switching identity removes old conversation');
  form().props.onSubmit(namedProfile);
  const guestRead = pending.at(-1);
  assert.equal(JSON.parse(guestRead.options.body).identityTarget, 'guest');
  listeners.get('identity-target-updated')({ detail: { target: 'self' } }); render();
  guestRead.resolve({ ok: true, status: 200, json: async () => ({ data: { contract: 'ghost-asura-display/v1', audit: { listing: { ok: true } }, hourAssumed: false } }) });
  await tick();
  assert.equal(homeConversation(), undefined, 'late other-identity result cannot restore conversation');
  for (const condition of [
    { hourAssumed: true, audit: { listing: { ok: true } } },
    { hourAssumed: false, audit: { listing: { ok: false } } },
    { hourAssumed: false, audit: { listing: { ok: true } }, ageGate: { status: 'WITHHELD' } },
  ]) {
    form().props.onSubmit(ready);
    pending.at(-1).resolve({ ok: true, status: 200, json: async () => ({ data: { contract: 'ghost-asura-display/v1', ...condition } }) });
    await tick();
    assert.equal(homeConversation(), undefined, 'assumed time, failed audit or withheld result never opens guide');
  }
  form().props.onChange(ready);
  form().props.onSubmit(ready);
  const stalled = pending.at(-1);
  const deadline = [...timers].find(([, callback]) => callback.delay === 30000);
  assert.ok(deadline, 'request deadline is tracked');
  timers.delete(deadline[0]); deadline[1]();
  assert.equal(stalled.options.signal.aborted, true);
  assert.equal(form().props.disabled, false, 'abort-ignoring timeout releases busy');
  assert.match(find(render(), x => x.props?.role === 'alert').props.children, /等太久/);
  form().props.onSubmit(ready);
  const retry = pending.at(-1);
  succeed(stalled, 'too-late'); await tick();
  assert.equal(result(), undefined);
  assert.equal(form().props.disabled, true, 'old timeout finally cannot release retry');
  assert.equal([...timers.values()].filter(fn => fn.delay === 30000).length, 1);
  let finishJson;
  retry.resolve({ ok: true, status: 200, json: () => new Promise(resolve => { finishJson = resolve; }) });
  await tick();
  const jsonDeadline = [...timers].find(([, callback]) => callback.delay === 30000);
  timers.delete(jsonDeadline[0]); jsonDeadline[1]();
  assert.equal(form().props.disabled, false, 'JSON wait shares same timeout');
  finishJson({ data: { contract: 'ghost-asura-display/v1', fixture: 'late-json' } }); await tick();
  assert.equal(result(), undefined);

  const localImpression = { getAttribute: () => 'same-id', getBoundingClientRect: () => ({ left: 10, top: 20, width: 40, height: 40 }) };
  cardElement = { querySelectorAll: selector => { assert.equal(selector, '[data-asura-id]'); return [localImpression]; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 300 }) };
  form().props.onSubmit(ready);
  pending.at(-1).resolve({ ok: true, status: 200, json: async () => ({ data: { contract: 'ghost-asura-display/v1', fixture: 'animated', glowIds: ['same-id'] } }) });
  await tick(); render();
  const animationCallbacks = [...timers.values()].filter(fn => fn.delay <= 1000);
  assert.equal(animationCallbacks.length, 2, 'one glow and one shockwave timer');
  animationCallbacks.find(fn => fn.delay === 200)();
  assert.equal(particleCalls.at(-1)[1], localImpression, 'glow resolves only inside current card');
  const beforeCancel = particleCalls.length;
  const beforeAudioCleanup = audioCleanups;
  form().props.onChange(changed); render();
  assert.equal([...timers.values()].filter(fn => fn.delay <= 1000).length, 0, 'changing result cancels animation timers');
  animationCallbacks.forEach(fn => fn());
  assert.equal(particleCalls.length, beforeCancel, 'callbacks queued before cleanup cannot animate new result');
  assert.ok(audioCleanups > beforeAudioCleanup, 'result cleanup cancels delayed sound');
  cardElement = null;
  form().props.onChange(ready);
  form().props.onSubmit(ready);
  effects.forEach(effect => effect?.cleanup?.());
  assert.equal(timers.size, 0, 'unmount clears tracked expiry, calculation and result timers');
  succeed(pending[pending.length - 1], 'unmounted'); await tick();
  assert.equal(result(), undefined, 'Unmounted request is invalidated');
  console.log('PASS: actual page handlers, no-op input, retry, unknown time, hour abort/clear, double submit, abort-ignoring stale success/error/finally, pageshow, expiry, lock and unmount');
})().catch(error => { console.error(error); process.exitCode = 1; });
