import { HOME_TRUST_EPOCH, isHomeTrustSnapshot, type HomeTrustKind, type HomeTrustSnapshot } from '@/lib/home-trust-contract';

export const HOME_TRUST_FALLBACK_KEY = 'home-trust-fallback-v1';

export type HomeTrustVoteChoice = 'agree' | 'disagree';

export type HomeTrustLocalFeedback = {
  vote: 'AGREE' | 'DISAGREE';
  message: string;
  category: string | null;
  savedAt: string;
};

type FallbackState = {
  cachedServer: HomeTrustSnapshot | null;
  localAgree: number;
  localDisagree: number;
  localView: number;
  lastVote: HomeTrustVoteChoice | null;
  appliedEventIds: string[];
  pendingFeedback: HomeTrustLocalFeedback[];
};

type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

const EMPTY_STATE: FallbackState = {
  cachedServer: null,
  localAgree: 0,
  localDisagree: 0,
  localView: 0,
  lastVote: null,
  appliedEventIds: [],
  pendingFeedback: [],
};

let memoryState: FallbackState = { ...EMPTY_STATE, appliedEventIds: [], pendingFeedback: [] };

function cloneState(state: FallbackState): FallbackState {
  return {
    cachedServer: state.cachedServer ? { ...state.cachedServer } : null,
    localAgree: state.localAgree,
    localDisagree: state.localDisagree,
    localView: state.localView,
    lastVote: state.lastVote,
    appliedEventIds: [...state.appliedEventIds],
    pendingFeedback: state.pendingFeedback.map(item => ({ ...item })),
  };
}

function isCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

function parseState(raw: string | null): FallbackState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<FallbackState>;
    if (!value || typeof value !== 'object') return null;
    const cached = value.cachedServer == null ? null : isHomeTrustSnapshot(value.cachedServer) ? value.cachedServer : null;
    if (value.cachedServer != null && !cached) return null;
    if (!isCount(value.localAgree) || !isCount(value.localDisagree) || !isCount(value.localView)) return null;
    const lastVote = value.lastVote === 'agree' || value.lastVote === 'disagree' ? value.lastVote : null;
    const appliedEventIds = Array.isArray(value.appliedEventIds)
      ? value.appliedEventIds.filter((id): id is string => typeof id === 'string').slice(-80)
      : [];
    const pendingFeedback = Array.isArray(value.pendingFeedback)
      ? value.pendingFeedback.filter((item): item is HomeTrustLocalFeedback => {
        if (!item || typeof item !== 'object') return false;
        const row = item as HomeTrustLocalFeedback;
        return (row.vote === 'AGREE' || row.vote === 'DISAGREE') && typeof row.message === 'string' && typeof row.savedAt === 'string';
      }).slice(-40)
      : [];
    return {
      cachedServer: cached,
      localAgree: value.localAgree,
      localDisagree: value.localDisagree,
      localView: value.localView,
      lastVote,
      appliedEventIds,
      pendingFeedback,
    };
  } catch {
    return null;
  }
}

function readState(storage: StorageLike | null | undefined): FallbackState {
  if (storage) {
    try {
      const parsed = parseState(storage.getItem(HOME_TRUST_FALLBACK_KEY));
      if (parsed) {
        memoryState = cloneState(parsed);
        return cloneState(parsed);
      }
    } catch {
      // Keep the in-memory copy when the browser blocks storage.
    }
  }
  return cloneState(memoryState);
}

function writeState(storage: StorageLike | null | undefined, state: FallbackState) {
  memoryState = cloneState(state);
  if (!storage) return;
  try {
    storage.setItem(HOME_TRUST_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // Session memory still keeps the card usable.
  }
}

export function snapshotFromFallbackState(state: FallbackState): HomeTrustSnapshot {
  const base = state.cachedServer ?? {
    epoch: HOME_TRUST_EPOCH,
    agreeCount: 0,
    disagreeCount: 0,
    viewCount: 0,
    revision: 0,
  };
  const localTotal = state.localAgree + state.localDisagree + state.localView;
  return {
    epoch: HOME_TRUST_EPOCH,
    agreeCount: base.agreeCount + state.localAgree,
    disagreeCount: base.disagreeCount + state.localDisagree,
    viewCount: base.viewCount + state.localView,
    revision: base.revision + localTotal,
  };
}

export function readHomeTrustFallbackSnapshot(storage: StorageLike | null | undefined): HomeTrustSnapshot {
  return snapshotFromFallbackState(readState(storage));
}

export function readHomeTrustLastVote(storage: StorageLike | null | undefined): HomeTrustVoteChoice | null {
  return readState(storage).lastVote;
}

export function cacheHomeTrustCloudSnapshot(storage: StorageLike | null | undefined, snapshot: HomeTrustSnapshot) {
  if (!isHomeTrustSnapshot(snapshot)) return;
  const previous = readState(storage);
  writeState(storage, {
    ...previous,
    cachedServer: { ...snapshot },
    localAgree: 0,
    localDisagree: 0,
    localView: 0,
    appliedEventIds: [],
  });
}

export function applyHomeTrustLocalIncrement(
  storage: StorageLike | null | undefined,
  kind: HomeTrustKind,
  eventId: string,
): HomeTrustSnapshot {
  const state = readState(storage);
  if (typeof eventId === 'string' && eventId && state.appliedEventIds.includes(eventId)) {
    return snapshotFromFallbackState(state);
  }
  if (kind === 'agree') {
    state.localAgree += 1;
    state.lastVote = 'agree';
  } else if (kind === 'disagree') {
    state.localDisagree += 1;
    state.lastVote = 'disagree';
  } else if (kind === 'view') {
    state.localView += 1;
  }
  if (typeof eventId === 'string' && eventId) {
    state.appliedEventIds = [...state.appliedEventIds, eventId].slice(-80);
  }
  writeState(storage, state);
  return snapshotFromFallbackState(state);
}

export function saveHomeTrustLocalFeedback(
  storage: StorageLike | null | undefined,
  feedback: Omit<HomeTrustLocalFeedback, 'savedAt'> & { savedAt?: string },
) {
  const state = readState(storage);
  state.pendingFeedback = [
    ...state.pendingFeedback,
    {
      vote: feedback.vote,
      message: feedback.message,
      category: feedback.category ?? null,
      savedAt: feedback.savedAt ?? new Date().toISOString(),
    },
  ].slice(-40);
  writeState(storage, state);
}

export function readHomeTrustLocalFeedback(storage: StorageLike | null | undefined): HomeTrustLocalFeedback[] {
  return readState(storage).pendingFeedback;
}

export function resetHomeTrustFallbackMemoryForTests() {
  memoryState = { ...EMPTY_STATE, appliedEventIds: [], pendingFeedback: [] };
}
