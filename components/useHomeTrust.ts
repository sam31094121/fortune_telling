'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { HOME_TRUST_EPOCH, isHomeTrustSnapshot, type HomeTrustKind, type HomeTrustSnapshot } from '@/lib/home-trust-contract';
import {
  applyHomeTrustLocalIncrement,
  cacheHomeTrustCloudSnapshot,
  readHomeTrustFallbackSnapshot,
  readHomeTrustLastVote,
  type HomeTrustVoteChoice,
} from '@/lib/home-trust-local-fallback';

const UPDATE_EVENT = 'home-trust-v2-confirmed';

type HomeTrustUpdateDetail = HomeTrustSnapshot & { force?: boolean };

function browserStorage() {
  try { return window.localStorage; } catch { return null; }
}

async function readJson(response: Response) {
  try { return await response.json(); } catch { return null; }
}

export function newHomeTrustEventId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}

export function useHomeTrust() {
  const [counts, setCounts] = useState<HomeTrustSnapshot | null>(null);
  const [message, setMessage] = useState('');
  const [lastVote, setLastVote] = useState<HomeTrustVoteChoice | null>(null);
  const cloudLive = useRef(false);

  const acceptCloud = useCallback((value: HomeTrustSnapshot) => {
    const recovering = !cloudLive.current;
    cacheHomeTrustCloudSnapshot(browserStorage(), value);
    cloudLive.current = true;
    setCounts(previous => !previous || recovering || value.revision >= previous.revision ? value : previous);
    setLastVote(readHomeTrustLastVote(browserStorage()));
    setMessage('');
    return recovering;
  }, []);

  const acceptFallback = useCallback((value: HomeTrustSnapshot) => {
    cloudLive.current = false;
    setCounts(value);
    setLastVote(readHomeTrustLastVote(browserStorage()));
    setMessage('');
  }, []);

  const read = useCallback(async () => {
    try {
      const response = await fetch('/api/home-trust', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      const data = await readJson(response);
      if (!response.ok || !data?.ok || !isHomeTrustSnapshot(data)) throw new Error('unavailable');
      const recovering = acceptCloud(data);
      if (recovering) window.dispatchEvent(new CustomEvent(UPDATE_EVENT, { detail: { ...data, force: true } }));
    } catch {
      acceptFallback(readHomeTrustFallbackSnapshot(browserStorage()));
    }
  }, [acceptCloud, acceptFallback]);

  useEffect(() => {
    setLastVote(readHomeTrustLastVote(browserStorage()));
    void read();
    const updated = (event: Event) => {
      const detail = (event as CustomEvent<HomeTrustUpdateDetail>).detail;
      if (!isHomeTrustSnapshot(detail)) return;
      setCounts(previous => !previous || detail.force || detail.revision >= previous.revision ? detail : previous);
      setLastVote(readHomeTrustLastVote(browserStorage()));
      setMessage('');
    };
    const visible = () => { if (!document.hidden) void read(); };
    const timer = window.setInterval(visible, 30000);
    window.addEventListener(UPDATE_EVENT, updated);
    window.addEventListener('online', visible);
    document.addEventListener('visibilitychange', visible);
    return () => { clearInterval(timer); window.removeEventListener(UPDATE_EVENT, updated); window.removeEventListener('online', visible); document.removeEventListener('visibilitychange', visible); };
  }, [read]);

  const submit = useCallback(async (kind: HomeTrustKind, eventId: string) => {
    try {
      const response = await fetch(`/api/home-trust/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ epoch: HOME_TRUST_EPOCH, eventId }), signal: AbortSignal.timeout(8000) });
      const data = await readJson(response);
      if (!response.ok || !data?.ok || !isHomeTrustSnapshot(data)) throw new Error('unavailable');
      const recovering = acceptCloud(data);
      window.dispatchEvent(new CustomEvent(UPDATE_EVENT, { detail: recovering ? { ...data, force: true } : data }));
      return true;
    } catch {
      const snapshot = applyHomeTrustLocalIncrement(browserStorage(), kind, eventId);
      acceptFallback(snapshot);
      window.dispatchEvent(new CustomEvent(UPDATE_EVENT, { detail: snapshot }));
      return true;
    }
  }, [acceptCloud, acceptFallback]);

  return { counts, message, submit, lastVote };
}

export function useHomeVote() {
  const state = useHomeTrust();
  const pending = useRef<Partial<Record<'agree' | 'disagree', string>>>({});
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const vote = async (kind: 'agree' | 'disagree') => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try {
      const id = pending.current[kind] ??= newHomeTrustEventId();
      if (await state.submit(kind, id)) delete pending.current[kind];
    } finally { lock.current = false; setBusy(false); }
  };
  return { ...state, busy, vote };
}
