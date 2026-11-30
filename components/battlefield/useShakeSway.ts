'use client';
/**
 * 手機搖晃 → 法珠晃動的共用來源（業主 #13）。純畫面：不改任何計數、不影響伺服器落點。
 * - Android／一般瀏覽器：有 DeviceMotionEvent 就直接聽，不跳權限詢問。
 * - iOS（DeviceMotionEvent.requestPermission 存在）：只在第一次點戰場時「順手」請求一次，拒絕或失敗就當沒有，不擋遊戲。
 * - 桌機沒有搖晃事件 → 永遠不動；prefers-reduced-motion → 完全關閉。
 * - 只在有晃動時跑 rAF（每畫格最多一次計算），靜止即停。
 */
import { useEffect } from 'react';
import { SWAY_IDLE, swayImpulse, swayResting, swayStep, type SwayState } from '@/lib/beast-game/match3/shake-sway';

type Listener = (s: SwayState) => void;
const listeners = new Set<Listener>();
let state: SwayState = SWAY_IDLE, raf = 0, last = 0, attached = false, asked = false;
let lastG: { x: number; y: number } | null = null;
const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const tick = (now: number) => {
  const dt = last ? (now - last) / 1000 : 1 / 60; last = now;
  state = swayStep(state, dt);
  if (swayResting(state)) { state = SWAY_IDLE; raf = 0; last = 0; listeners.forEach(fn => fn(state)); return; }
  listeners.forEach(fn => fn(state));
  raf = requestAnimationFrame(tick);
};
function onMotion(e: DeviceMotionEvent) {
  if (document.hidden || reduced()) return;
  let ax = e.acceleration?.x ?? null, ay = e.acceleration?.y ?? null;
  if (ax === null || ay === null) {
    // 沒有去重力的值：用含重力值做低通估計重力，再取高通部分。
    const g = e.accelerationIncludingGravity; if (!g || g.x === null || g.y === null) return;
    lastG = lastG ? { x: lastG.x * 0.85 + g.x * 0.15, y: lastG.y * 0.85 + g.y * 0.15 } : { x: g.x, y: g.y };
    ax = g.x - lastG.x; ay = g.y - lastG.y;
  }
  if (Math.abs(ax) + Math.abs(ay) < 1.2) return; // 手持微抖不算搖晃
  state = swayImpulse(state, ax, ay);
  if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
}
function attach() {
  if (attached || typeof window === 'undefined' || reduced() || typeof DeviceMotionEvent === 'undefined') return;
  const needsAsk = typeof (DeviceMotionEvent as unknown as { requestPermission?: unknown }).requestPermission === 'function';
  if (needsAsk && !asked) return; // iOS：等第一次點戰場
  attached = true; window.addEventListener('devicemotion', onMotion);
}
/** 第一次點戰場時呼叫：iOS 會跳一次系統詢問（不等待結果，不擋遊戲）；其他平台直接開始聽。 */
export function requestShakeSway() {
  if (asked || typeof window === 'undefined' || reduced() || typeof DeviceMotionEvent === 'undefined') return;
  asked = true;
  const ask = (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
  if (typeof ask !== 'function') { attach(); return; }
  try { ask.call(DeviceMotionEvent).then(r => { if (r === 'granted') attach(); }).catch(() => {}); } catch { /* 不擋遊戲 */ }
}
/** 訂閱晃動位移（px）；回呼直接改 DOM／canvas，不觸發 React 重新渲染。 */
export function useShakeSway(fn: Listener) {
  useEffect(() => {
    listeners.add(fn); attach();
    return () => { listeners.delete(fn); if (!listeners.size && attached) { window.removeEventListener('devicemotion', onMotion); attached = false; cancelAnimationFrame(raf); raf = 0; state = SWAY_IDLE; } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
