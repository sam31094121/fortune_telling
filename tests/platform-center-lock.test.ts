// 後台管理中心加鎖測試：正式環境沒有管理員 Session 一律擋，本機 dev 可用；並檢查頁面／API 都有接上守門。
// 執行：npx tsx tests/platform-center-lock.test.ts（不需 dev server）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createAdminSession, ADMIN_COOKIE } from '../lib/admin-auth';
import { platformCenterAllowed } from '../lib/platform-center-guard';

const env = process.env as Record<string, string | undefined>;
const saved = { ...env };
const restore = () => { for (const k of ['NODE_ENV', 'ADMIN_MASTER_PASSWORD', 'ADMIN_SESSION_SECRET', 'ADMIN_AUTHORIZED_IPS']) { if (saved[k] === undefined) delete env[k]; else env[k] = saved[k]; } };
const hdr = (ip?: string) => new Headers(ip ? { 'x-forwarded-for': ip } : {});

// 1) 本機 dev：不擋
env.NODE_ENV = 'development'; delete env.ADMIN_MASTER_PASSWORD; delete env.ADMIN_SESSION_SECRET; delete env.ADMIN_AUTHORIZED_IPS;
assert.equal(platformCenterAllowed(undefined, hdr()), true, '本機 dev 要能用');

// 2) 正式環境、管理員環境變數沒設定：一律擋
env.NODE_ENV = 'production';
assert.equal(platformCenterAllowed(undefined, hdr('1.2.3.4')), false, '沒帶 Session 要擋');
assert.equal(platformCenterAllowed('x'.repeat(100), hdr('1.2.3.4')), false, '亂填 Session 要擋');

// 3) 正式環境、有設定：沒 Session、假 Session、非授權 IP 都擋；Session＋授權 IP 才過
env.ADMIN_MASTER_PASSWORD = 'test-only-password';
env.ADMIN_SESSION_SECRET = 'test-only-session-secret-0123456789abcdef';
env.ADMIN_AUTHORIZED_IPS = '9.9.9.9';
const good = createAdminSession();
assert.equal(platformCenterAllowed(undefined, hdr('9.9.9.9')), false, '有授權 IP 但沒 Session 要擋');
assert.equal(platformCenterAllowed(good.slice(0, -2) + '00', hdr('9.9.9.9')), false, '簽章不對要擋');
assert.equal(platformCenterAllowed(good, hdr('8.8.8.8')), false, '有 Session 但不是授權裝置要擋');
assert.equal(platformCenterAllowed(good, hdr()), false, '拿不到 IP 要擋');
assert.equal(platformCenterAllowed(good, hdr('9.9.9.9')), true, 'Session＋授權裝置要放行');
env.ADMIN_AUTHORIZED_IPS = '';
assert.equal(platformCenterAllowed(good, hdr('9.9.9.9')), false, '沒設授權 IP 白名單要擋');
restore();

// 4) 接線檢查：兩個頁面資料夾的 layout 與 API 都用守門
const root = path.resolve(__dirname, '..');
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');
for (const f of ['app/platform-center/layout.tsx', 'app/platform-control-center/layout.tsx']) {
  const s = read(f);
  assert.ok(s.includes('platformCenterAllowed') && s.includes('notFound()') && s.includes('ADMIN_COOKIE'), `${f} 要有守門`);
}
assert.ok(read('app/api/platform-control-center/route.ts').includes('platformCenterAllowed'), 'API 要有守門');
assert.match(read('app/api/platform-center/route.ts'), /from '..\/platform-control-center\/route'/, '/api/platform-center 要沿用同一支');
const pg = read('app/platform-control-center/page.tsx');
assert.ok(pg.includes('platformCenterAllowed') && pg.includes('notFound()'), '頁面本身也要守門（layout 擋不住 RSC 串流內容）');
assert.match(read('app/platform-center/page.tsx'), /platform-control-center\/page/, '/platform-center 要沿用同一頁');
const mw = read('middleware.ts');
assert.ok(mw.includes("'" + ADMIN_COOKIE + "'"), 'middleware 的 cookie 名稱要和 ADMIN_COOKIE 一致');
for (const m of ['/platform-center/:path*', '/platform-control-center/:path*', '/api/platform-center/:path*', '/api/platform-control-center/:path*']) assert.ok(mw.includes(m), 'middleware matcher 缺 ' + m);
console.log('platform-center-lock: 全部通過');