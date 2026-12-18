'use client';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import BeastRigStage, { type BeastRigGeometry } from './BeastRigStage';
import { rigFor, RIG_CARD_HIDDEN, RIG_IMPACT_MS, RIG_STRIKE_MS, type BeastRig } from '@/lib/beast-game/beast-rig';
import { ART_RETRY_DELAYS_MS, MAX_ART_RETRIES, artOnError, artOnLoad, artRetry, initialArtState } from '@/lib/beast-game/match3/art-retry';

// Share the frame budget across all attack sprites on this battlefield.
const pendingFrames = new Set<() => void>();
let frameRequest: number | null = null;
function prepareNextFrame() {
  frameRequest = null;
  const next = pendingFrames.values().next().value;
  if (next) {
    pendingFrames.delete(next);
    next();
  }
  if (pendingFrames.size) frameRequest = requestAnimationFrame(prepareNextFrame);
}
function scheduleFrame(work: () => void) {
  pendingFrames.add(work);
  if (frameRequest === null) frameRequest = requestAnimationFrame(prepareNextFrame);
  return () => {
    pendingFrames.delete(work);
    if (!pendingFrames.size && frameRequest !== null) {
      cancelAnimationFrame(frameRequest);
      frameRequest = null;
    }
  };
}

export interface Match3Strike { key: number; targetId: string; attackerIds: string[]; summon?: { guardianId: string; sourceId: string } | null }
/** Presentation only: consume recorded HP changes; never decide damage or eligibility. */
export function match3RigAttackers(hits: readonly { attackerId?: string | null; amount: number }[], beforeHp: number, afterHp: number, actualDamage?: number): string[] {
  if (!Number.isFinite(beforeHp) || !Number.isFinite(afterHp) || beforeHp <= 0) return [];
  if (actualDamage === undefined ? afterHp >= beforeHp : !Number.isFinite(actualDamage) || actualDamage <= 0) return [];
  return [...new Set(hits.filter(h => Number.isFinite(h.amount) && h.amount > 0 && h.attackerId && rigFor(h.attackerId)).map(h => h.attackerId!))];
}
export function useBattleArtUrl(src: string, fallback?: string): string {
  const [current, setCurrent] = useState(src);
  const usedFallback = useRef(false);
  useEffect(() => {
    setCurrent(src);
    usedFallback.current = false;
    if (!fallback || fallback === src) return;
    let cancelled = false;
    const im = new Image();
    im.onerror = () => {
      if (cancelled || usedFallback.current) return;
      usedFallback.current = true;
      setCurrent(fallback);
    };
    im.src = src;
    return () => { cancelled = true; };
  }, [src, fallback]);
  return current;
}

export function Match3TargetArt({ src, fallback }: { src: string; fallback?: string }) {
  // Real target pixels are shared with the reversible bite/tear renderer.
  // 原圖與備援都失敗時不留破圖示：標記 data-art-failed（CSS 隱藏、外框顯示屬性色底），連線恢復／回前景／定時重試原圖。
  const [art, setArt] = useState(() => initialArtState(src));
  const fallbackRef = useRef(fallback); fallbackRef.current = fallback;
  useEffect(() => { setArt(initialArtState(src)); }, [src]);
  const onFail = useCallback(() => setArt(s => artOnError(s, fallbackRef.current)), []);
  // 穩定的 ref：只在 <img> 掛載（含 key 換新重載）時檢查一次「已載入但壞圖」。原本每次渲染都是新函式，
  // 壞圖時每次重繪都再排一次 onFail → 重繪 → 再排…，拖曳時整頁主執行緒卡死（圖檔 404 時重現）。
  const probeRef = useCallback((el: HTMLImageElement | null) => { if (el && el.complete && el.naturalWidth === 0 && el.currentSrc) queueMicrotask(onFail); }, [onFail]);
  useEffect(() => {
    if (!art.failed || art.retries >= MAX_ART_RETRIES) return;
    const retry = () => setArt(artRetry);
    const onVisible = () => { if (document.visibilityState === 'visible') retry(); };
    const timer = window.setTimeout(retry, ART_RETRY_DELAYS_MS[Math.min(art.retries, ART_RETRY_DELAYS_MS.length - 1)]);
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearTimeout(timer); window.removeEventListener('online', retry); document.removeEventListener('visibilitychange', onVisible); };
  }, [art.failed, art.retries]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img key={art.attempt} src={art.current} alt="" draggable={false} decoding="async" data-art-failed={art.failed ? 'true' : undefined} onLoad={() => setArt(artOnLoad)} onError={onFail} ref={probeRef} />;
}
function Strike({ rig, root, strike, tear, onImpact }: { rig: BeastRig; root: RefObject<HTMLElement | null>; strike: Match3Strike | null; tear: boolean; onImpact: (key: number) => void }) {
  const impactCallback = useRef(onImpact); impactCallback.current = onImpact;
  const audioEvent = useRef<{ key: number; primary: boolean; animated: boolean; fired: boolean } | null>(null);
  const [ready, setReady] = useState(false);
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    update(); query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const card = useRef<HTMLElement | null>(null);
  const measure = useCallback((): BeastRigGeometry | null => {
    const sourceId = strike?.summon?.guardianId === rig.cardId ? strike.summon.sourceId : rig.cardId;
    const from = root.current?.querySelector<HTMLElement>('[data-testid="match3-ally"][data-id="' + sourceId + '"] [data-rig-source]');
    const to = root.current?.querySelector<HTMLElement>('[data-testid="match3-enemy"][data-id="' + strike?.targetId + '"] [data-rig-target]');
    if (!from || !to) return null;
    card.current = from;
    const rect = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return { cx:r.left + r.width / 2, top:r.top, width:r.width, height:r.height }; };
    return { from: rect(from), to: rect(to), arenaWidth: Math.min(root.current!.getBoundingClientRect().width,460), targetArt: tear ? to.querySelector('img') : null };
  }, [root, rig.cardId, strike?.targetId, strike?.summon?.sourceId, tear]);
  const restore = useCallback(() => { if (card.current) { card.current.style.opacity = ''; card.current.closest('[data-testid="match3-ally"]')?.removeAttribute('data-rig-active'); } }, []);
  const frame = useCallback((t: number) => {
    const event = audioEvent.current;
    if (event?.primary && event.animated && !event.fired && t >= RIG_IMPACT_MS / RIG_STRIKE_MS && t < 1) {
      event.fired = true; impactCallback.current(event.key);
    }
    if (!card.current) return;
    // 出擊中原卡留淡淡的殘影（不留空框）；神獸本體在上層畫布。只改 opacity，不觸發重排。
    card.current.style.opacity = t >= RIG_CARD_HIDDEN[0] && t < RIG_CARD_HIDDEN[1] ? '0.3' : '';
    const holder = card.current.closest('[data-testid="match3-ally"]');
    if (t < 1) holder?.setAttribute('data-rig-active', 'true'); else restore();
  }, [restore]);
  useEffect(() => restore, [restore, strike?.key]);
  // Readiness is sampled once per event: loading late must not replay an old hit.
  const seen = useRef<number | null>(null);
  const [accepted, setAccepted] = useState<number | null>(null);
  useEffect(() => {
    const key = strike?.key ?? null;
    if (seen.current !== key) {
      seen.current = key;
      setAccepted(ready && !reduced ? key : null);
      const primary = tear && !!strike?.attackerIds.includes(rig.cardId);
      audioEvent.current = key === null ? null : { key, primary, animated: ready && !reduced, fired: false };
      if (key !== null && primary && (!ready || reduced)) {
        audioEvent.current!.fired = true;
        impactCallback.current(key);
      }
    } else if (!ready || reduced) setAccepted(null);
    if (!ready || reduced || key === null) restore();
  }, [strike?.key, ready, reduced, restore, tear, rig.cardId]);
  const camera = useCallback(() => null, []);
  return <BeastRigStage rig={rig} playKey={ready && !reduced && accepted === strike?.key && strike?.attackerIds.includes(rig.cardId) ? strike.key : null} onReady={setReady} measureGeometry={measure} cameraElement={camera} onFrame={frame} layerZIndex={51} stableMotion scheduleFrame={scheduleFrame} />;
}
export default function Match3RigAttack({ ids, root, strike, onImpact }: { ids: readonly string[]; root: RefObject<HTMLElement | null>; strike: Match3Strike | null; onImpact?: () => void }) {
  const lastImpact = useRef<number | null>(null);
  const latest = useRef({ strike, onImpact }); latest.current = { strike, onImpact };
  const impact = useCallback((key: number) => {
    if (latest.current.strike?.key !== key || lastImpact.current === key) return;
    lastImpact.current = key; latest.current.onImpact?.();
  }, []);
  const renderedIds = [...new Set([...ids, ...(strike?.summon ? [strike.summon.guardianId] : [])])];
  return <>{renderedIds.map(id => { const rig = rigFor(id); return rig ? <Strike key={id} rig={rig} root={root} strike={strike} tear={strike?.attackerIds[0] === id} onImpact={impact} /> : null; })}</>;
}
