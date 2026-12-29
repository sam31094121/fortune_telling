'use client';
import { useEffect, useRef } from 'react';
import { newHomeTrustEventId, useHomeTrust } from './useHomeTrust';
import { HOME_TRUST_STATUS_SLOT_STYLE, HOME_TRUST_VIEW_RETRY_MAX, nextHomeTrustViewRetryDelay, shouldRefreshHomeTrust } from '@/lib/home-trust-sync';

let sharedVisitId: string | null = null;
let sharedVisitConfirmed = false;
let sharedVisitInFlight = false;

export default function FeatureVisitorCounter({ className = '', compact = false }: {
  featureKey: 'home'; className?: string; compact?: boolean; deferMs?: number; permanent?: boolean;
}) {
  const { counts, message, submit, statusNote } = useHomeTrust();
  const visitId = useRef<string | null>(null);
  useEffect(() => {
    sharedVisitId ??= newHomeTrustEventId();
    visitId.current = sharedVisitId;
    const id = visitId.current;
    let confirmed = sharedVisitConfirmed;
    let retries = 0;
    let stopped = false;
    let timer: number | null = null;

    const clearTimer = () => {
      if (timer != null) window.clearTimeout(timer);
      timer = null;
    };

    const scheduleRetry = () => {
      const delay = nextHomeTrustViewRetryDelay(retries);
      if (delay == null) return;
      retries += 1;
      clearTimer();
      timer = window.setTimeout(() => { void record(); }, delay);
    };

    const record = async () => {
      if (stopped || confirmed || sharedVisitConfirmed || sharedVisitInFlight) return;
      if (!shouldRefreshHomeTrust(document.visibilityState)) return;
      sharedVisitInFlight = true;
      try {
        confirmed = await submit('view', id);
        if (confirmed) sharedVisitConfirmed = true;
        if (!confirmed) scheduleRetry();
      } finally {
        sharedVisitInFlight = false;
      }
    };

    const onVisible = () => {
      if (!confirmed && retries < HOME_TRUST_VIEW_RETRY_MAX && shouldRefreshHomeTrust(document.visibilityState)) void record();
    };

    void record();
    window.addEventListener('online', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearTimer();
      window.removeEventListener('online', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [submit]);
  return (
    <aside data-visitor-counter="home" className={`inline-flex w-fit flex-col border border-amber-300/30 bg-white/[0.08] text-[color:var(--text-main)] shadow-[0_8px_30px_rgba(0,0,0,0.18)] backdrop-blur-xl ${compact ? 'items-center justify-center rounded-xl px-2.5 py-2 text-center' : 'rounded-2xl px-[18px] py-[14px]'} ${className}`} aria-label="累計瀏覽次數">
      <div className={`visitor-counter-label ${compact ? 'text-[13px] leading-tight sm:text-[14px]' : 'text-[14px]'} font-bold text-[color:var(--text-main)] opacity-90`}>累計瀏覽次數</div>
      <div data-visitor-counter-count className="top-feedback-count visitor-counter-count mt-1 text-sm font-bold leading-tight text-amber-300" style={{ minHeight: '1.25em', width: '100%', textAlign: 'center' }}>{counts ? counts.viewCount : message ? '暫時無法取得' : '載入中'}</div>
      <p data-home-trust-status data-home-trust-offline={statusNote.trim() ? 'yes' : 'no'} style={HOME_TRUST_STATUS_SLOT_STYLE}>{statusNote}</p>
      {counts && message && <p role="status" className="mt-1 text-xs">等待更新</p>}
    </aside>
  );
}
