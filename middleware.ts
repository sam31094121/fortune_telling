import { NextRequest, NextResponse } from 'next/server';

/**
 * 後台管理中心第一道門（只管這四組路徑，不影響其他路由）：
 * 正式環境沒帶管理員 Session cookie → 直接回真正的 404（頁面與 API 都是），不洩漏這些路徑存在。
 * 有帶 cookie 也只是放進去，真正的簽章／授權裝置驗證在頁面與 API 內（lib/platform-center-guard.ts）。
 * 本機 dev 不擋。cookie 名稱要和 lib/admin-auth.ts 的 ADMIN_COOKIE 一致（Edge 不能載入 node:crypto，所以不直接 import；tests/platform-center-lock.test.ts 會比對）。
 */
const ADMIN_COOKIE_NAME = 'admin_master_key';

export function middleware(request: NextRequest) {
  if (process.env.NODE_ENV !== 'production') return NextResponse.next();
  if (request.cookies.get(ADMIN_COOKIE_NAME)?.value) return NextResponse.next();
  return new NextResponse('Not Found', {
    status: 404,
    headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' },
  });
}

export const config = {
  matcher: [
    '/platform-center/:path*',
    '/platform-control-center/:path*',
    '/api/platform-center/:path*',
    '/api/platform-control-center/:path*',
  ],
};