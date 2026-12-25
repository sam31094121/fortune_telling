const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');

// 載入 components/InstallDesktopShortcut.tsx 的純判斷函式（不需要瀏覽器）。
function load() {
  const mod = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync('components/InstallDesktopShortcut.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const shield = ts.transpileModule(fs.readFileSync('lib/install-shield.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(code, {
    module: mod, exports: mod.exports, URL, URLSearchParams,
    require(name) {
      if (name === 'react') return { useState: () => [], useRef: () => ({}), useEffect: () => {} };
      if (name === 'react/jsx-runtime') return { jsx: () => null, jsxs: () => null };
      if (name.endsWith('.css')) return { default: {} };
      if (name === '../lib/install-prompt-capture') return {};
      if (name === '../lib/install-shield') {
        const m = { exports: {} };
        vm.runInNewContext(shield, { module: m, exports: m.exports, URL, URLSearchParams, require: () => ({}) });
        return m.exports;
      }
      return require(name);
    },
  });
  return mod.exports;
}
const M = load();
const UA = {
  androidChrome: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  ios: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  line: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 Line/14.0.0',
  fb: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/450.0]',
  desktop: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

test('browser detection: Samsung Internet is separate from Android Chrome', () => {
  assert.equal(M.detectGuideFrom(UA.androidChrome), 'android');
  assert.equal(M.detectGuideFrom(UA.samsung), 'samsung');
  assert.equal(M.detectGuideFrom(UA.ios), 'ios');
  assert.equal(M.detectGuideFrom(UA.line), 'line');
  assert.equal(M.detectGuideFrom(UA.fb), 'inapp');
  assert.equal(M.detectGuideFrom(UA.desktop), 'desktop');
  assert.equal(M.detectGuideFrom('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15', 'MacIntel', 5), 'ios');
});

test('new user: native install prompt available -> one-click path', () => {
  for (const g of ['android', 'samsung', 'desktop']) {
    const v = M.chooseInstallView(g, true, true, true);
    assert.equal(v.path, 'native', g);
    assert.equal(v.button, '一鍵裝上 0800 盾牌');
    assert.equal(v.line, '點一下，把 0800 盾牌放上桌面');
  }
});

test('Android Chrome without prompt (main site already installed) -> dual-icon shortcut guide', () => {
  const waiting = M.chooseInstallView('android', false, false, true);
  assert.equal(waiting.path, 'wait');
  assert.equal(waiting.dual, false);
  const v = M.chooseInstallView('android', false, true, true);
  assert.equal(v.path, 'manual');
  assert.equal(v.dual, true);
  assert.equal(v.button, '按這裡多放一個 0800 盾牌');
  assert.equal(v.line, '主站裝過了也能裝，兩個圖示都能留');
  const steps = M.GUIDES.android.steps.map(s => s.text);
  assert.equal(steps.join("|"), ['點右上角「⋮」', '點「加到主畫面」', '選「建立捷徑」'].join("|"));
  assert.match(M.GUIDES.android.steps[2].hint, /不選安裝/);
});

test('Samsung Internet guide has its own three short steps', () => {
  const v = M.chooseInstallView('samsung', false, true, true);
  assert.equal(v.path, 'manual');
  assert.equal(v.dual, false);
  assert.equal(M.GUIDES.samsung.steps.map(s => s.text).join("|"), ['點「≡」選單', '點「將頁面新增至主螢幕」', '點「新增」'].join("|"));
});

test('iOS Safari and LINE in-app keep short guides', () => {
  assert.equal(M.chooseInstallView('ios', false, true, true).path, 'manual');
  assert.equal(M.chooseInstallView('line', false, true, true).path, 'manual');
  assert.equal(M.chooseInstallView('line', true, true, true).path, 'manual');
  assert.ok(M.GUIDES.ios.steps.length <= 3);
  assert.ok(M.GUIDES.line.steps.length <= 3);
});

test('standalone secondary guide: open in Chrome, then shortcut', () => {
  assert.equal(M.STANDALONE_EXTRA_STEPS.length, 2);
  assert.match(M.STANDALONE_EXTRA_STEPS[0].text, /在 Chrome 中開啟/);
  assert.match(M.STANDALONE_EXTRA_STEPS[1].text, /建立捷徑/);
  const src = fs.readFileSync('components/InstallDesktopShortcut.tsx', 'utf8');
  assert.match(src, /想再多放一個 0800 盾牌？/);
  assert.match(src, /data-install-extra-toggle/);
});

test('elder-friendly: every visible guide line is short and has no technical words', () => {
  const all = [...Object.values(M.GUIDES).flatMap(g => [g.title, ...g.steps.flatMap(s => [s.text, s.hint || ''])]), ...M.STANDALONE_EXTRA_STEPS.map(s => s.text)];
  for (const s of all) {
    assert.ok(s.length <= 22, s);
    assert.doesNotMatch(s, /PWA|WebAPK|manifest|scope|beforeinstallprompt|API/i, s);
  }
  const src = fs.readFileSync('components/InstallDesktopShortcut.tsx', 'utf8');
  assert.doesNotMatch(src, /PWA|Service Worker|Manifest/);
  for (const s of ['重新嘗試一鍵安裝', '一鍵複製網址', '複製本頁網址', '已複製！', '已安裝在桌面']) assert.ok(src.includes(s), s);
});
