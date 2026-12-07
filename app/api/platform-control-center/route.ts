import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE } from '@/lib/admin-auth';
import { createRequestId } from '@/lib/api-stability';
import { platformCenterAllowed } from '@/lib/platform-center-guard';
import { buildPlatformControlCenter } from '@/lib/platform-control-center';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: NextRequest) {
  // 後台管理中心：正式環境沒有管理員 Session 一律 404（/api/platform-center 同樣經由這支）。
  if (!platformCenterAllowed(request.cookies.get(ADMIN_COOKIE)?.value, request.headers)) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  const requestId = createRequestId();
  const result = buildPlatformControlCenter();

  return NextResponse.json(
    { ...result, requestId },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  );
}