import { NextResponse } from 'next/server';
import { calculateDaishi, daishiForm } from '@/lib/iching-daishi';
export const dynamic = 'force-dynamic';
export async function GET() {
  return NextResponse.json(daishiForm(), { headers: { 'Cache-Control': 'no-store' } });
}
export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: '輸入格式無法讀取，請重新記錄六次結果。' }, { status: 400 });
  }
  try {
    const throws = body && typeof body === 'object' && 'throws' in body ? body.throws : undefined;
    const question = body && typeof body === 'object' && 'question' in body ? body.question : '';
    const localPreview = process.env.NODE_ENV === 'development' &&
      /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(request.headers.get('host') ?? '');
    return NextResponse.json(calculateDaishi(throws, question, localPreview), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : '暫時無法取得卦象。' }, { status: 400 });
  }
}
