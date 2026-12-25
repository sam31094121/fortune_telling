import { NextRequest, NextResponse } from 'next/server';

/**
 * 後台管理中心第一道門（只管這四組路徑，不影響其他路由）：
 * 正式環境沒帶管理員 Session cookie → 直接回真正的 404（頁面與 API 都是），不洩漏這些路徑存在。
 * 有帶 cookie 也只是放進去，真正的簽章／授權裝置驗證在頁面與 API 內（lib/platform-center-guard.ts）。
 * 本機 dev 不擋。cookie 名稱要和 lib/admin-auth.ts 的 ADMIN_COOKIE 一致（Edge 不能載入 node:crypto，所以不直接 import；tests/platform-center-lock.test.ts 會比對）。
 */
const ADMIN_COOKIE_NAME = 'admin_master_key';

/**
 * 紫微八字神煞的專屬獨立網址。在這個網址上：
 * 首頁 / 直接顯示 /ziwei-bazi-shensha，桌面捷徑設定改用「整個網址都是它的」那一份（起點與範圍都是 /），
 * 讓安卓 Chrome 把它當成一個全新的獨立 App，就算手機已裝過主站「太極命理」也能跳出一鍵安裝視窗。
 * 其他網址（主站、本機）完全不受影響。
 */
export const ZIWEI_DEDICATED_HOST = 'ziwei-0800.vercel.app';

function hostOf(request: NextRequest) {
  const raw = request.headers.get('host') || request.nextUrl.host || '';
  return raw.split(',')[0].trim().split(':')[0].toLowerCase();
}

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (hostOf(request) === ZIWEI_DEDICATED_HOST) {
    if (path === '/') {
      const url = request.nextUrl.clone();
      url.pathname = '/ziwei-bazi-shensha';
      return NextResponse.rewrite(url);
    }
    if (path === '/manifest-ziwei-bazi-shensha.webmanifest') {
      const url = request.nextUrl.clone();
      url.pathname = '/manifest-ziwei-0800-origin.webmanifest';
      return NextResponse.rewrite(url);
    }
    // 其餘路徑（含後台鎖）照原本規則處理。
  }
  const adminPath = path === '/platform-center' || path.startsWith('/platform-center/')
    || path === '/platform-control-center' || path.startsWith('/platform-control-center/')
    || path.startsWith('/api/platform-center') || path.startsWith('/api/platform-control-center');
  if (!adminPath) return NextResponse.next();
  if (process.env.NODE_ENV !== 'production') return NextResponse.next();
  if (request.cookies.get(ADMIN_COOKIE_NAME)?.value) return NextResponse.next();
  return new NextResponse('Not Found', {
    status: 404,
    headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' },
  });
}

export const config = {
  matcher: [
    '/',
    '/manifest-ziwei-bazi-shensha.webmanifest',
    '/platform-center/:path*',
    '/platform-control-center/:path*',
    '/api/platform-center/:path*',
    '/api/platform-control-center/:path*',
  ],
};
