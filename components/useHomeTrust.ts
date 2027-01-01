'use client';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { HOME_TRUST_EPOCH, isHomeTrustSnapshot, type HomeTrustKind, type HomeTrustSnapshot } from '@/lib/home-trust-contract';
import {
  applyHomeTrustLocalIncrement,
  cacheHomeTrustCloudSnapshot,
  clearHomeTrustPendingVote,
  readHomeTrustFallbackSnapshot,
  readHomeTrustLastVote,
  readHomeTrustReadyLocalSnapshot,
  readHomeTrustLocalFeedback,
  readHomeTrustPendingVotes,
  removeHomeTrustLocalFeedback,
  type HomeTrustVoteChoice,
} from '@/lib/home-trust-local-fallback';
import {
  HOME_TRUST_READ_INTERVAL_MS,
  HOME_TRUST_VISIBLE_COOLDOWN_MS,
  createSharedHomeTrustRead,
  HOME_TRUST_RATE_LIMIT_NOTE,
  homeTrustStatusNote,
  newHomeTrustEventId,
  shouldRefreshHomeTrust,
} from '@/lib/home-trust-sync';

export { newHomeTrustEventId };

const UPDATE_EVENT = 'home-trust-v2-confirmed';

type HomeTrustUpdateDetail = HomeTrustSnapshot & { force?: boolean };

type SharedHomeTrustState = {
  counts: HomeTrustSnapshot | null;
  lastVote: HomeTrustVoteChoice | null;
  offline: boolean;
  checking: boolean;
  message: string;
};

const SERVER_STATE: SharedHomeTrustState = { counts: null, lastVote: null, offline: false, checking: false, message: '' };

let sharedState: SharedHomeTrustState = { ...SERVER_STATE };
let cloudLive = false;
let lastReadAt = 0;
let subscriberCount = 0;
let pollTimer: number | null = null;
let flushInFlight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function browserStorage() {
  try { return window.localStorage; } catch { return null; }
}

async function readJson(response: Response) {
  try { return await response.json(); } catch { return null; }
}

function emit() {
  listeners.forEach(listener => listener());
}

function setSharedState(next: SharedHomeTrustState) {
  sharedState = next;
  emit();
}

function keepHigherCounts(previous: HomeTrustSnapshot | null, next: HomeTrustSnapshot) {
  if (!previous) return next;
  return {
    epoch: next.epoch,
    agreeCount: Math.max(previous.agreeCount, next.agreeCount),
    disagreeCount: Math.max(previous.disagreeCount, next.disagreeCount),
    viewCount: Math.max(previous.viewCount, next.viewCount),
    revision: Math.max(previous.revision, next.revision),
  };
}

function acceptCloud(value: HomeTrustSnapshot) {
  const recovering = !cloudLive;
  cacheHomeTrustCloudSnapshot(browserStorage(), value);
  cloudLive = true;
  const counts = recovering || !sharedState.counts || value.revision >= sharedState.counts.revision
    ? value
    : keepHigherCounts(sharedState.counts, value);
  setSharedState({
    counts,
    lastVote: readHomeTrustLastVote(browserStorage()),
    offline: false,
    checking: false,
    message: '',
  });
  return recovering;
}

function acceptFallback(value: HomeTrustSnapshot) {
  cloudLive = false;
  setSharedState({
    counts: keepHigherCounts(sharedState.counts, value),
    lastVote: readHomeTrustLastVote(browserStorage()),
    offline: true,
    checking: false,
    message: '',
  });
}

class HomeTrustRateLimitError extends Error {
  readonly rateLimited = true;
  readonly userMessage: string;
  constructor(message: string) {
    super('rate-limited');
    this.userMessage = message;
  }
}

function isHomeTrustRateLimitError(error: unknown): error is HomeTrustRateLimitError {
  return Boolean(error && typeof error === 'object' && (error as HomeTrustRateLimitError).rateLimited);
}

async function postHomeTrustKind(kind: HomeTrustKind, eventId: string) {
  const response = await fetch(`/api/home-trust/${kind}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ epoch: HOME_TRUST_EPOCH, eventId }),
    signal: AbortSignal.timeout(8000),
  });
  const data = await readJson(response);
  if (response.status === 429) {
    const message = typeof data?.message === 'string' && data.message.trim()
      ? data.message.trim()
      : HOME_TRUST_RATE_LIMIT_NOTE;
    throw new HomeTrustRateLimitError(message);
  }
  if (!response.ok || !data?.ok || !isHomeTrustSnapshot(data)) throw new Error('unavailable');
  return data as HomeTrustSnapshot;
}

async function flushPendingHomeTrust() {
  if (flushInFlight) return flushInFlight;
  flushInFlight = (async () => {
    const storage = browserStorage();
    for (const pending of readHomeTrustPendingVotes(storage)) {
      try {
        const data = await postHomeTrustKind(pending.kind, pending.eventId);
        clearHomeTrustPendingVote(storage, pending.eventId);
        acceptCloud(data);
        window.dispatchEvent(new CustomEvent(UPDATE_EVENT, { detail: { ...data, force: true } }));
      } catch (error) {
        if (isHomeTrustRateLimitError(error)) {
          setSharedState({
            ...sharedState,
            message: error.userMessage,
          });
        }
        return;
      }
    }
    for (const item of readHomeTrustLocalFeedback(storage)) {
      try {
        const response = await fetch('/api/home-trust/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            vote: item.vote,
            message: item.message,
            category: item.category,
            clientId: item.clientId,
          }),
          signal: AbortSignal.timeout(8000),
        });
        let data: { success?: boolean } | null = null;
        try { data = await response.json(); } catch { data = null; }
        if (!response.ok || !data?.success) return;
        removeHomeTrustLocalFeedback(storage, item.clientId);
      } catch {
        return;
      }
    }
  })().finally(() => {
    flushInFlight = null;
  });
  return flushInFlight;
}

async function loadHomeTrustSnapshot() {
  lastReadAt = Date.now();
  try {
    const response = await fetch('/api/home-trust', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    const data = await readJson(response);
    if (!response.ok || !data?.ok || !isHomeTrustSnapshot(data)) throw new Error('unavailable');
    const recovering = acceptCloud(data);
    if (recovering) window.dispatchEvent(new CustomEvent(UPDATE_EVENT, { detail: { ...data, force: true } }));
    await flushPendingHomeTrust();
  } catch {
    acceptFallback(readHomeTrustFallbackSnapshot(browserStorage()));
  }
}

const readHomeTrustShared = createSharedHomeTrustRead(loadHomeTrustSnapshot);

function refreshIfVisible(force = false) {
  if (typeof document === 'undefined') return;
  if (!shouldRefreshHomeTrust(document.visibilityState)) return;
  if (!force && Date.now() - lastReadAt < HOME_TRUST_VISIBLE_COOLDOWN_MS) return;
  void readHomeTrustShared();
}

function onVisibleChange() {
  if (shouldRefreshHomeTrust(document.visibilityState)) refreshIfVisible(false);
}

function onOnline() {
  refreshIfVisible(true);
}

function startHomeTrustSync() {
  if (!(sharedState.counts && Date.now() - lastReadAt < HOME_TRUST_VISIBLE_COOLDOWN_MS)) {
    void readHomeTrustShared();
  }
  pollTimer = window.setInterval(() => refreshIfVisible(true), HOME_TRUST_READ_INTERVAL_MS);
  window.addEventListener('online', onOnline);
  document.addEventListener('visibilitychange', onVisibleChange);
}

function stopHomeTrustSync() {
  if (pollTimer != null) window.clearInterval(pollTimer);
  pollTimer = null;
  window.removeEventListener('online', onOnline);
  document.removeEventListener('visibilitychange', onVisibleChange);
}

function subscribeHomeTrust(listener: () => void) {
  listeners.add(listener);
  subscriberCount += 1;
  if (subscriberCount === 1) startHomeTrustSync();
  return () => {
    listeners.delete(listener);
    subscriberCount = Math.max(0, subscriberCount - 1);
    if (subscriberCount === 0) stopHomeTrustSync();
  };
}

function hydrateLocalCacheIfNeeded() {
  if (typeof window === 'undefined' || sharedState.counts) return;
  const ready = readHomeTrustReadyLocalSnapshot(browserStorage());
  if (!ready) return;
  sharedState = {
    counts: ready,
    lastVote: readHomeTrustLastVote(browserStorage()),
    offline: false,
    checking: true,
    message: '',
  };
}

function getHomeTrustSnapshot() {
  hydrateLocalCacheIfNeeded();
  return sharedState;
}

function getHomeTrustServerSnapshot() {
  return SERVER_STATE;
}

export function useHomeTrust() {
  const state = useSyncExternalStore(subscribeHomeTrust, getHomeTrustSnapshot, getHomeTrustServerSnapshot);
  const [, setTick] = useState(0);

  useEffect(() => {
    const updated = (event: Event) => {
      const detail = (event as CustomEvent<HomeTrustUpdateDetail>).detail;
      if (!isHomeTrustSnapshot(detail)) return;
      if (!sharedState.counts || detail.force || detail.revision >= sharedState.counts.revision) {
        setSharedState({
          ...sharedState,
          counts: detail.force ? detail : keepHigherCounts(sharedState.counts, detail),
          lastVote: readHomeTrustLastVote(browserStorage()),
          checking: detail.force ? false : sharedState.checking,
          offline: detail.force ? false : sharedState.offline,
        });
      }
      setTick(value => value + 1);
    };
    window.addEventListener(UPDATE_EVENT, updated);
    return () => window.removeEventListener(UPDATE_EVENT, updated);
  }, []);

  const submit = useCallback(async (kind: HomeTrustKind, eventId: string) => {
    try {
      const data = await postHomeTrustKind(kind, eventId);
      clearHomeTrustPendingVote(browserStorage(), eventId);
      const recovering = acceptCloud(data);
      window.dispatchEvent(new CustomEvent(UPDATE_EVENT, { detail: recovering ? { ...data, force: true } : data }));
      if (recovering) await flushPendingHomeTrust();
      return true;
    } catch (error) {
      if (isHomeTrustRateLimitError(error)) {
        setSharedState({
          ...sharedState,
          message: error.userMessage,
        });
        return false;
      }
      const snapshot = applyHomeTrustLocalIncrement(browserStorage(), kind, eventId);
      acceptFallback(snapshot);
      window.dispatchEvent(new CustomEvent(UPDATE_EVENT, { detail: snapshot }));
      return false;
    }
  }, []);

  return {
    counts: state.counts,
    message: state.message,
    submit,
    lastVote: state.lastVote,
    offline: state.offline,
    checking: state.checking,
    statusNote: state.message.trim() ? state.message : homeTrustStatusNote(state.checking, state.offline),
  };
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
