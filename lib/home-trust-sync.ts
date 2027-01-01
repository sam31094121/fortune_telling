export const HOME_TRUST_READ_INTERVAL_MS = 180_000;
export const HOME_TRUST_VISIBLE_COOLDOWN_MS = 8_000;
export const HOME_TRUST_VIEW_RETRY_DELAYS_MS = [15_000, 30_000, 60_000] as const;
export const HOME_TRUST_VIEW_RETRY_MAX = 3;
export const HOME_TRUST_OFFLINE_NOTE = '暫時離線，僅顯示此裝置紀錄';
export const HOME_TRUST_CHECKING_NOTE = '確認中・此裝置紀錄';
export const HOME_TRUST_FEEDBACK_LOCAL_NOTE = '目前暫時無法送出，已先存在此裝置，恢復後會自動補送';
export const HOME_TRUST_RATE_LIMIT_NOTE = '操作太頻繁，請稍後再試。';
export const HOME_TRUST_STATUS_SLOT_STYLE = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxSizing: 'border-box',
  width: '100%',
  maxWidth: '100%',
  alignSelf: 'stretch',
  height: 26,
  minHeight: 26,
  maxHeight: 26,
  marginTop: 6,
  overflow: 'visible',
  whiteSpace: 'nowrap',
  textOverflow: 'clip',
  fontSize: 14,
  fontWeight: 700,
  lineHeight: '26px',
  letterSpacing: 0,
  textAlign: 'center',
  color: 'var(--text-sub)',
} as const;

export function homeTrustStatusNote(checking: boolean, offline: boolean) {
  if (checking) return HOME_TRUST_CHECKING_NOTE;
  if (offline) return HOME_TRUST_OFFLINE_NOTE;
  return '\u00a0';
}

export function shouldRefreshHomeTrust(visibilityState: string | undefined) {
  return visibilityState === 'visible';
}

export function nextHomeTrustViewRetryDelay(retryIndex: number) {
  if (!Number.isInteger(retryIndex) || retryIndex < 0 || retryIndex >= HOME_TRUST_VIEW_RETRY_MAX) return null;
  return HOME_TRUST_VIEW_RETRY_DELAYS_MS[retryIndex] ?? null;
}

export function newHomeTrustEventId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createSharedHomeTrustRead<T>(loader: () => Promise<T>) {
  let inflight: Promise<T> | null = null;
  return function readShared() {
    if (inflight) return inflight;
    inflight = loader().finally(() => {
      inflight = null;
    });
    return inflight;
  };
}
