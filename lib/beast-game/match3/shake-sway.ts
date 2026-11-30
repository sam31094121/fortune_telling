/**
 * 手機搖晃 → 法珠晃動（業主 #13）：純畫面彈簧，不碰任何計數或落點。
 * - 輸入：DeviceMotionEvent 的加速度（扣掉重力的高通部分，m/s²）。
 * - 輸出：位移（CSS px），永遠夾在 ±SWAY_MAX_X／±SWAY_MAX_Y 內，沒有新輸入時以阻尼彈簧回到 0。
 * - 前後端無關；這裡只放純函式，方便 node 測試。
 */
export const SWAY_MAX_X = 6;
export const SWAY_MAX_Y = 4;
/** 彈簧常數（1/s²）與阻尼（1/s）：約 0.35 秒內回到 1% 以內。 */
export const SWAY_K = 260;
export const SWAY_DAMP = 22;
/** 每 m/s² 的加速度推多少 px/s 的速度。 */
export const SWAY_GAIN = 9;
/** 低於這個能量就視為靜止（停 rAF）。 */
export const SWAY_REST = 0.02;
export interface SwayState { x: number; y: number; vx: number; vy: number }
export const SWAY_IDLE: SwayState = { x: 0, y: 0, vx: 0, vy: 0 };
const clamp = (v: number, m: number) => (Number.isFinite(v) ? Math.max(-m, Math.min(m, v)) : 0);
/** 把一次搖晃加速度（x：左右、y：上下）變成速度衝量；NaN／Infinity 一律忽略。 */
export function swayImpulse(s: SwayState, ax: number, ay: number): SwayState {
  const gx = Number.isFinite(ax) ? Math.max(-40, Math.min(40, ax)) : 0, gy = Number.isFinite(ay) ? Math.max(-40, Math.min(40, ay)) : 0;
  return { ...s, vx: clamp(s.vx - gx * SWAY_GAIN, 400), vy: clamp(s.vy + gy * SWAY_GAIN, 400) };
}
/** 前進 dt 秒（內部再切成 ≤1/120 秒小步，穩定不爆）；位移夾在範圍內、撞到邊界速度反向衰減。 */
export function swayStep(s: SwayState, dt: number): SwayState {
  let { x, y, vx, vy } = s; const total = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0;
  for (let t = 0; t < total - 1e-9; ) {
    const h = Math.min(1 / 120, total - t); t += h;
    vx += (-SWAY_K * x - SWAY_DAMP * vx) * h; vy += (-SWAY_K * y - SWAY_DAMP * vy) * h;
    x += vx * h; y += vy * h;
    if (Math.abs(x) > SWAY_MAX_X) { x = Math.sign(x) * SWAY_MAX_X; vx *= -0.4; }
    if (Math.abs(y) > SWAY_MAX_Y) { y = Math.sign(y) * SWAY_MAX_Y; vy *= -0.4; }
  }
  return { x: clamp(x, SWAY_MAX_X), y: clamp(y, SWAY_MAX_Y), vx: clamp(vx, 400), vy: clamp(vy, 400) };
}
export const swayResting = (s: SwayState) => Math.abs(s.x) + Math.abs(s.y) + (Math.abs(s.vx) + Math.abs(s.vy)) / 60 < SWAY_REST;
