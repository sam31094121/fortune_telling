// 易經八卦（/numerology）請求生命週期：載入真實 DaishiCard 元件與真實 calculateDaishi，
// 只替換 hooks、fetch 與瀏覽器生命週期。舊數字評分頁已停用（業主 2026-12-08 交接），
// 原本針對舊評分頁的同名測試改為驗證現行六次代筮卡。
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const load = require('./helpers/load-iching-shensha-ui.cjs');
const { calculateDaishi, daishiForm } = load('lib/iching-daishi.ts');
const page = fs.readFileSync('app/numerology/page.tsx', 'utf8');
assert.match(page, /export \{ default \} from '@\/components\/iching\/DaishiCard'/, '/numerology 必須掛載六次代筮卡，不掛舊評分頁');
const source = ts.transpileModule(fs.readFileSync('components/iching/DaishiCard.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText;
const tick = () => new Promise(resolve => setImmediate(resolve));
const THROWS = [['字','字','字'],['背','背','背'],['字','背','背'],['字','字','背'],['背','背','背'],['字','背','字']];
function mount() {
  let waiting = false;
  let cursor = 0, dirty = true;
  const hooks = [], queue = [], requests = [];
  const jsx = (type, props) => ({ type, props: props || {} });
  const react = {
    useState(initial) { const i = cursor++; if (!hooks[i]) hooks[i] = { value: typeof initial === 'function' ? initial() : initial }; return [hooks[i].value, next => {
      const value = typeof next === 'function' ? next(hooks[i].value) : next;
      if (!Object.is(value, hooks[i].value)) { hooks[i].value = value; dirty = true; }
    }]; },
    useRef(initial) { const i = cursor++; return hooks[i] ??= { current: initial }; },
    useEffect(fn, deps) { const i = cursor++, old = hooks[i]; if (!old || !deps || deps.some((d,j) => !Object.is(d, old.deps[j]))) {
      hooks[i] = { deps, cleanup: old?.cleanup }; queue.push(() => { hooks[i].cleanup?.(); hooks[i].cleanup = fn(); });
    } },
  };
  const cjsModule = { exports: {} };
  vm.runInNewContext(source, { module: cjsModule, exports: cjsModule.exports, AbortController, Error, TypeError, JSON, Array, console,
    fetch(url, options = {}) { return new Promise((resolve, reject) => {
      const entry = { url, options, resolve, reject, body: options.body ? JSON.parse(options.body) : undefined };
      options.signal?.addEventListener('abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; reject(e); });
      requests.push(entry);
    }); },
    require(id) {
      if (id === '@/components/useCardWait') return { useCardWait(value) { waiting = value; } };
      if (id === 'react') return react;
      if (id === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'fragment' };
      if (id === 'next/link') return () => null;
      if (id.endsWith('.module.css')) return {};
      if (id === './DaishiCastVisual' || id.endsWith('/DaishiCastVisual')) {
        const passthrough = ({ children }) => children ?? null;
        return { DaishiCoinSpin: passthrough, DaishiHexagramProgress: () => null, DaishiTaijiReveal: passthrough };
      }
      throw new Error('unexpected import ' + id);
    },
  });
  function render() {
    for (let n = 0; n < 30; n++) {
      dirty = false; cursor = 0; const tree = cjsModule.exports.default();
      while (queue.length) queue.shift()();
      if (!dirty) return tree;
    }
    throw new Error('Render did not settle');
  }
  function all(node, predicate, out = []) {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { for (const child of node) all(child, predicate, out); return out; }
    if (predicate(node)) out.push(node);
    all(node.props?.children, predicate, out);
    return out;
  }
  const find = (predicate) => all(render(), predicate)[0];
  const text = node => node == null || typeof node === 'boolean' ? '' : typeof node !== 'object' ? String(node) : Array.isArray(node) ? node.map(text).join('') : text(node.props?.children);
  const byLabel = label => find(n => n.props?.['aria-label'] === label);
  const byText = value => find(n => n.type === 'button' && text(n) === value);
  const api = {
    waiting() { render(); return waiting; },
    requests,
    loadForm() { render(); const r = requests.find(x => !x.options.method); r.resolve({ ok: true, json: async () => daishiForm() }); return tick().then(render); },
    async record(throws = THROWS) {
      for (let s = 0; s < 6; s++) {
        for (let c = 0; c < 3; c++) { byLabel(`第 ${c + 1} 枚${throws[s][c]}面`).props.onClick(); render(); }
        const ordinal = ['一','二','三','四','五','六'][s];
        const confirm = byText(`確認第${ordinal}次${s === 5 ? '・完成紀錄' : ''}`);
        assert.ok(confirm, `第${ordinal}次確認鈕存在`); assert.equal(confirm.props.disabled, false);
        confirm.props.onClick(); render();
      }
    },
    question(value) { find(n => n.type === 'textarea').props.onChange({ target: { value } }); render(); },
    submitButton() { return find(n => n.type === 'button' && n.props.type === undefined); },
    submit() { const form = find(n => n.type === 'form'); return form.props.onSubmit({ preventDefault() {} }); },
    posts() { return requests.filter(x => x.options.method === 'POST'); },
    succeed(post, override) { const data = override ?? calculateDaishi(post.body.throws, post.body.question); post.resolve({ ok: true, json: async () => data }); },
    fail(post) { post.reject(new Error('synthetic connection failure')); },
    resultSection() { return byLabel('六爻卦象結果'); },
    alert() { const a = find(n => n.props?.role === 'alert'); return a ? text(a) : undefined; },
    allText() { return text(render()); },
    unmount() { hooks.forEach(h => h?.cleanup?.()); },
    clickCoinOption(label) { byLabel(label).props.onClick(); render(); },
  };
  return api;
}
async function settle(promise) { await promise; await tick(); }
test('六次全部確認前不能送出；確認後送出六次紀錄並顯示本卦、變卦與經注來源', async () => {
  const p = mount(); await p.loadForm();
  p.question('測試：本週工作安排');
  assert.equal(p.submitButton().props.disabled, true, '未確認六次前送出鈕停用');
  await p.record();
  assert.equal(p.submitButton().props.disabled, false);
  const run = p.submit(); const [post] = p.posts();
  assert.deepEqual(post.body.throws, THROWS);
  p.succeed(post); await settle(run);
  const section = p.resultSection(); assert.ok(section, '顯示卦象結果');
  const all = p.allText();
  assert.match(all, /本卦/); assert.match(all, /變卦/); assert.match(all, /固定版本/);
  assert.doesNotMatch(all.replace(/不產生現代事件斷語或評分|不提供吉凶評分|不使用時辰或舊評分/g, ''), /評分|分數|\d+\s*分|score/i, '除停用聲明外不得出現舊評分或分數');
});
test('改動已確認的銅錢會取消進行中的請求，舊回應不得覆蓋', async () => {
  const p = mount(); await p.loadForm(); p.question('測試'); await p.record();
  const run = p.submit(); const [post] = p.posts();
  assert.equal(p.waiting(), true);
  p.clickCoinOption('第 1 枚背面');
  assert.equal(p.waiting(), false);
  assert.ok(post.options.signal.aborted, '舊請求已取消');
  p.succeed(post); await settle(run).catch(() => {});
  assert.equal(p.resultSection(), undefined); assert.equal(p.alert(), undefined);
});
test('連線失敗保留六次紀錄並可重試', async () => {
  const p = mount(); await p.loadForm(); p.question('測試'); await p.record();
  const a = p.submit(); p.fail(p.posts()[0]); await settle(a);
  assert.match(p.alert(), /稍後重試/); assert.equal(p.submitButton().props.disabled, false);
  const b = p.submit(); const retry = p.posts()[1];
  assert.deepEqual(retry.body.throws, THROWS);
  p.succeed(retry); await settle(b); assert.ok(p.resultSection());
});
test('規則版本或經注來源不一致的回應不顯示', async () => {
  const p = mount(); await p.loadForm(); p.question('測試'); await p.record();
  const run = p.submit(); const [post] = p.posts();
  const good = calculateDaishi(post.body.throws, post.body.question);
  p.succeed(post, { ...good, ruleVersion: 'tampered' }); await settle(run);
  assert.equal(p.resultSection(), undefined); assert.match(p.alert(), /一致/);
});
test('卸載時取消載入規則與排卦請求', async () => {
  const p = mount(); p.allText();
  const formReq = p.requests[0]; p.unmount(); assert.ok(formReq.options.signal.aborted);
  const q = mount(); await q.loadForm(); q.question('測試'); await q.record();
  const run = q.submit(); const [post] = q.posts(); q.unmount();
  assert.ok(post.options.signal.aborted); await settle(run).catch(() => {});
});