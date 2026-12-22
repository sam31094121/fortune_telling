import { cookies } from 'next/headers';
import { DUAL_COOKIE, gateConfigured, validSession } from '@/lib/dual-chart-auth';
import DualChart from './DualChart';
import { DUAL_CHART_PASSWORD_REQUIRED } from '@/lib/dual-chart-password-toggle';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export default async function DualChartPage({ searchParams }: { searchParams: Promise<{ for?: string | string[] }> }) {
  const query = await searchParams;
  const rawFor = Array.isArray(query.for) ? query.for[0] : query.for;
  // 由伺服器讀網址參數，畫面一開始就是對的模式，不會先閃另一個模式（避免畫面跳動）。
  const initialFor: 'self' | 'family' = rawFor === 'family' ? 'family' : 'self';
  const jar = await cookies();
  // 密碼暫時關閉（DUAL_CHART_PASSWORD_REQUIRED=false）時直接視為已解鎖；改回 true 即恢復密碼畫面。
  const unlocked = !DUAL_CHART_PASSWORD_REQUIRED || validSession(jar.get(DUAL_COOKIE)?.value);
  return <DualChart unlocked={unlocked} configured={gateConfigured()} passwordRequired={DUAL_CHART_PASSWORD_REQUIRED} initialFor={initialFor} />;
}
