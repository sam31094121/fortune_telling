const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function setup(standalone=false,pathname='/') {
 const state=[],effects=[],events=new Map();let cursor=0,mount=true;
 const react={useState(initial){const i=cursor++;if(!(i in state))state[i]=initial;return [state[i],v=>{state[i]=typeof v==='function'?v(state[i]):v}]},useRef(v){const i=cursor++;return state[i]??(state[i]={current:v})},useCallback:f=>f,useEffect(f){if(mount)effects.push(f)}};
 const window={navigator:{userAgent:'Mozilla/5.0 Windows Chrome/131.0',maxTouchPoints:0},location:{search:'',href:'http://localhost/',origin:'http://localhost'},innerWidth:1200,localStorage:{getItem:()=>null,removeItem(){}},matchMedia:()=>({matches:standalone}),addEventListener:(k,f)=>events.set(k,f),removeEventListener(){},requestAnimationFrame:()=>1,setInterval:()=>1,clearInterval(){},cancelAnimationFrame(){}};
 const document={querySelector:()=>null,addEventListener(){},removeEventListener(){},visibilityState:'visible'};
 const mod={exports:{}};
 const code=ts.transpileModule(fs.readFileSync('components/InstallShield080.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 vm.runInNewContext(code,{window,document,URLSearchParams,module:mod,exports:mod.exports,require(name){if(name==='react')return react;if(name==='react-dom')return {createPortal:x=>x};if(name==='next/navigation')return {usePathname:()=>pathname};if(name.startsWith('@/'))return require('../.install-shield-test-build/install-shield.js');return require(name)}});
 const render=()=>{cursor=0;let tree=mod.exports.default();if(typeof tree?.type==='function')tree=tree.type(tree.props);if(mount){mount=false;effects.forEach(f=>f());return render()}return tree};
 return {render,events};
}
function nodes(tree) {if(!tree||typeof tree!=='object')return [];if(Array.isArray(tree))return tree.flatMap(nodes);return [tree,...nodes(tree.props?.children)]}
function text(tree){if(typeof tree==='string')return tree;if(!tree||typeof tree!=='object')return '';if(Array.isArray(tree))return tree.map(text).join('');return text(tree.props?.children)}
test('every card route excludes install UI and its event listeners',()=>{
 const routes=fs.readdirSync('app',{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>'/'+x.name);
 for(const pathname of [...routes,'/beast-game/match3','/star-beasts/detail']){
  const r=setup(false,pathname);assert.equal(r.render(),null,pathname);assert.equal(r.events.size,0,pathname);
 }
});
test('standalone launch confirms the saved entry',()=>{const r=setup(true);assert.match(text(r.render()),/已安裝在桌面/);assert.match(text(r.render()),/歡迎回來/)});
test('acceptance waits for appinstalled; completion remains visible',async()=>{const r=setup();r.render();r.events.get('beforeinstallprompt')({preventDefault(){},prompt:async()=>{},userChoice:Promise.resolve({outcome:'accepted'})});let tree=r.render();await nodes(tree).find(n=>n.props?.['aria-label']==='儲存本站到主畫面').props.onClick();tree=r.render();assert.match(text(tree),/已送出安裝要求/);assert.doesNotMatch(text(tree),/✓ 已安裝在桌面/);r.events.get('appinstalled')();assert.match(text(r.render()),/✓ 已安裝在桌面/)});
test('dismissal provides retry instructions without claiming success',async()=>{const r=setup();r.render();r.events.get('beforeinstallprompt')({preventDefault(){},prompt:async()=>{},userChoice:Promise.resolve({outcome:'dismissed'})});await nodes(r.render()).find(n=>n.props?.['aria-label']==='儲存本站到主畫面').props.onClick();assert.match(text(r.render()),/這次還沒有儲存/);assert.doesNotMatch(text(r.render()),/✓ 已安裝在桌面/)});

// /ziwei-bazi-shensha 獨立頁：桌面捷徑設定只能有一份，而且範圍只限這一頁。
const ZBS_MANIFEST = '/manifest-ziwei-bazi-shensha.webmanifest';
test('ziwei-bazi-shensha manifest is scoped to its own page', () => {
  const m = JSON.parse(fs.readFileSync('public/manifest-ziwei-bazi-shensha.webmanifest', 'utf8'));
  assert.equal(m.scope, '/ziwei-bazi-shensha');
  assert.equal(m.start_url, '/ziwei-bazi-shensha');
  assert.equal(m.id, '/ziwei-bazi-shensha');
  assert.equal(m.display, 'standalone');
  const sizes = m.icons.map(i => i.sizes + ':' + (i.purpose || 'any'));
  assert.ok(sizes.includes('192x192:any'));
  assert.ok(sizes.includes('512x512:any'));
  assert.ok(sizes.includes('512x512:maskable'));
  for (const icon of m.icons) assert.ok(fs.existsSync('public' + icon.src), icon.src);
});
test('ziwei-bazi-shensha declares its manifest once, from the page metadata', () => {
  const layout = fs.readFileSync('app/ziwei-bazi-shensha/layout.tsx', 'utf8');
  const page = fs.readFileSync('app/ziwei-bazi-shensha/page.tsx', 'utf8');
  assert.doesNotMatch(layout, /<link[^>]*rel=["']manifest["']/);
  assert.match(page, /manifest:\s*['"]\/manifest-ziwei-bazi-shensha\.webmanifest['"]/);
  // 全站 manifest 仍由 app/manifest.ts 提供給首頁
  assert.ok(fs.existsSync('app/manifest.ts'));
});
test('built HTML has exactly one manifest link on /ziwei-bazi-shensha and keeps /manifest.webmanifest on /', () => {
  const dist = process.env.NEXT_DIST_DIR || '.next';
  const zbs = dist + '/server/app/ziwei-bazi-shensha.html';
  const home = dist + '/server/app/index.html';
  if (!fs.existsSync(zbs) || !fs.existsSync(home)) return;
  const links = html => [...html.matchAll(/<link[^>]*rel="manifest"[^>]*>/g)].map(x => (x[0].match(/href="([^"]+)"/) || [])[1]);
  assert.deepEqual(links(fs.readFileSync(zbs, 'utf8')), [ZBS_MANIFEST]);
  assert.deepEqual(links(fs.readFileSync(home, 'utf8')), ['/manifest.webmanifest']);
});
test('ziwei-bazi-shensha install button prefers the native prompt and offers friendly guides', () => {
  const src = fs.readFileSync('components/InstallDesktopShortcut.tsx', 'utf8');
  assert.match(src, /pending\.prompt\(\)/);
  assert.match(src, /重新嘗試一鍵安裝/);
  assert.match(src, /一鍵複製網址/);
  assert.match(src, /已複製！/);
  assert.match(src, /已安裝在桌面/);
  assert.doesNotMatch(src, /PWA|Service Worker|Manifest/);
  for (const g of ['line', 'inapp', 'ios', 'samsung', 'android', 'desktop']) assert.match(src, new RegExp('data-install-guide|\\b' + g + '\\b'));
});
