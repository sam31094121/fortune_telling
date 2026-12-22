import { cookies } from 'next/headers';
import { DUAL_COOKIE, gateConfigured, validSession } from '@/lib/dual-chart-auth';
import DualChart from './DualChart';
import { DUAL_CHART_PASSWORD_REQUIRED } from '@/lib/dual-chart-password-toggle';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export default async function DualChartPage() {
  const jar = await cookies();
  // 密碼暫時關閉（DUAL_CHART_PASSWORD_REQUIRED=false）時直接視為已解鎖；改回 true 即恢復密碼畫面。
  const unlocked = !DUAL_CHART_PASSWORD_REQUIRED || validSession(jar.get(DUAL_COOKIE)?.value);
  return <DualChart unlocked={unlocked} configured={gateConfigured()} passwordRequired={DUAL_CHART_PASSWORD_REQUIRED} />;
}
