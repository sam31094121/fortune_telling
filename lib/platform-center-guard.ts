import { isAuthorizedDevice, validAdminSession } from './admin-auth';

/**
 * 後台管理中心（/platform-center、/platform-control-center 與 /api 同名路徑）的鎖。
 * 重用既有管理員機制（lib/admin-auth.ts）：登入後的 admin_master_key 簽章 Session ＋ 授權裝置（ADMIN_AUTHORIZED_IPS）。
 * 正式環境（NODE_ENV=production，含 Vercel production／preview 與 next start）：
 *   沒有有效管理員 Session、或不是授權裝置、或管理員環境變數沒設定 → 一律擋（頁面 404、API 404）。
 * 本機 dev（NODE_ENV!=production）維持可用。
 * 不放任何密鑰在程式裡；密鑰全部來自環境變數（ADMIN_MASTER_PASSWORD、ADMIN_SESSION_SECRET、ADMIN_AUTHORIZED_IPS）。
 */
export function platformCenterLocked(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function platformCenterAllowed(sessionCookie: string | undefined, headers: Headers): boolean {
  if (!platformCenterLocked()) return true;
  if (!validAdminSession(sessionCookie)) return false;
  return isAuthorizedDevice(new Request('http://localhost/', { headers }));
}