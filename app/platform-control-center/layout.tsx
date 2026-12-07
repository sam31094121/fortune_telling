import type { ReactNode } from 'react';
import { cookies, headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { ADMIN_COOKIE } from '@/lib/admin-auth';
import { platformCenterAllowed } from '@/lib/platform-center-guard';

export const dynamic = 'force-dynamic';

/** 後台管理中心：正式環境沒有管理員 Session 就 404（含底下所有子路徑），規則見 lib/platform-center-guard.ts。 */
export default async function PlatformCenterLockLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const h = await headers();
  if (!platformCenterAllowed(jar.get(ADMIN_COOKIE)?.value, h)) notFound();
  return <>{children}</>;
}