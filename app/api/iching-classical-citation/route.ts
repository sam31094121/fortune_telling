import { NextResponse } from 'next/server';
import { buildClassicalCitationView, parseClassicalCitationIds } from '@/lib/iching-classical-citation';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const ids = parseClassicalCitationIds(url.searchParams.get('ids') ?? '');
  const view = buildClassicalCitationView(ids);
  const status = view.status === 'READY' ? 200 : 503;
  return NextResponse.json(view, { status, headers: { 'Cache-Control': 'no-store' } });
}
