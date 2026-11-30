'use client';
/**
 * 法珠堆（柏青哥式累積）：每格法寶上方一小堆寶珠，數量＝該格法寶件數（伺服端 catalog.count）。
 * 單一 <canvas>、絕對定位、pointer-events:none，不佔版面、不改寶珠盤尺寸。
 * 位置（2026-11-30 #12 修正）：放在隊伍列上方原本就保留的 44px 空帶最上面 20px（卡片正上方、能量珠按鈕上方），
 * 不再蓋住卡圖下緣；沒有空帶的版面（單卡隊伍）才退回卡片上緣外側。
 * 手機搖晃（#13）：整堆依 useShakeSway 位移小幅晃動（上排晃得多、下排少），夾在畫布內，不改件數。
 * - 依格寬算出不重疊的六角排列容量（珠徑 ≥ 9 CSS px、間隙 ≥ 1px）；超過容量只畫滿堆，另標精確「×N」（14px）。
 * - 件數增加時新珠從上方落下並回彈（約 0.5 秒），其餘時間不跑 rAF；分頁隱藏時直接跳到結果；
 *   prefers-reduced-motion：靜態堆＋數字。依 devicePixelRatio 繪製，邊緣清晰。
 * 純畫面：不改任何遊戲數字。
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { useShakeSway } from './useShakeSway';

export const PILE_ORB_PX = 9;
export const PILE_GAP_PX = 1.5;
export const PILE_ROWS = 2;
export const PILE_HEIGHT_PX = 20;
/** 一格放得下幾顆（不重疊）：六角排列，奇數排少一顆。 */
export function pileCapacity(slotWidth: number, orb = PILE_ORB_PX, gap = PILE_GAP_PX, rows = PILE_ROWS): number {
  const usable = Math.max(0, slotWidth * 0.86);
  const perRow = Math.max(1, Math.floor((usable + gap) / (orb + gap)));
  let total = 0; for (let r = 0; r < rows; r++) total += r % 2 ? Math.max(1, perRow - 1) : perRow;
  return total;
}
/** 第 i 顆珠的位置（格內座標、從左下開始排），保證任兩顆中心距 ≥ orb + gap。 */
export function pileSpot(i: number, slotWidth: number, orb = PILE_ORB_PX, gap = PILE_GAP_PX, height = PILE_HEIGHT_PX) {
  const usable = Math.max(0, slotWidth * 0.86), step = orb + gap;
  const perRow = Math.max(1, Math.floor((usable + gap) / step));
  let row = 0, idx = i;
  while (true) { const n = row % 2 ? Math.max(1, perRow - 1) : perRow; if (idx < n) break; idx -= n; row++; }
  const n = row % 2 ? Math.max(1, perRow - 1) : perRow;
  const rowWidth = n * step - gap;
  const x = (slotWidth - rowWidth) / 2 + orb / 2 + idx * step;
  const y = height - orb / 2 - 0.5 - row * step * (Math.sqrt(3) / 2);
  return { x, y };
}
/** 件數顯示：1 萬以下照實（含千分位），以上用萬／億／兆縮寫，最長 5 個字；無上限（安全整數內），讀屏另念精確數字。 */
export const formatTreasureCount = (n: number): string => {
  if (!Number.isSafeInteger(n) || n < 0) return '—';
  if (n < 1e4) return n.toLocaleString('en-US');
  if (n < 1e5) return `${Math.floor(n / 1e3) / 10}萬`;
  if (n < 1e8) return `${Math.floor(n / 1e4)}萬`;
  if (n < 1e9) return `${Math.floor(n / 1e7) / 10}億`;
  if (n < 1e12) return `${Math.floor(n / 1e8)}億`;
  return `${Math.floor(n / 1e12)}兆`;
};
const compact = formatTreasureCount;

export default function ShieldOrbPile({ counts, colors, slots }: { counts: readonly number[]; colors: readonly string[]; slots: RefObject<HTMLDivElement | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef<number[]>([]);
  const anim = useRef<{ start: number; from: number[] } | null>(null);
  const frame = useRef(0);
  const key = counts.join(',') + '|' + colors.join(',');
  const sway = useRef({ x: 0, y: 0 });
  const redraw = useRef<(() => void) | null>(null);
  const [place, setPlace] = useState<{ top: number } | null>(null);
  // 量隊伍列：有上方空帶（padding-top ≥ 40px）就放在空帶最上面；量測只在尺寸改變時做。
  useEffect(() => {
    const el = canvas.current; if (!el) return;
    const inv = el.parentElement, team = inv?.parentElement?.querySelector('[data-testid="match3-ally"]')?.parentElement as HTMLElement | null | undefined;
    if (!inv || !team) return;
    const measure = () => {
      const pad = parseFloat(getComputedStyle(team).paddingTop) || 0;
      if (pad < 40) { setPlace(null); return; }
      const top = team.getBoundingClientRect().top - inv.getBoundingClientRect().top;
      setPlace(p => (p && Math.abs(p.top - top) < 0.5 ? p : { top }));
    };
    measure(); const ro = new ResizeObserver(measure); ro.observe(team); ro.observe(inv);
    return () => ro.disconnect();
  }, []);
  useShakeSway(s => {
    sway.current = { x: s.x, y: s.y };
    const el = canvas.current; if (el) el.dataset.sway = `${s.x.toFixed(2)},${s.y.toFixed(2)}`;
    if (!anim.current) redraw.current?.();
  });
  useEffect(() => {
    const el = canvas.current; if (!el) return;
    const ctx = el.getContext('2d'); if (!ctx) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const prev = shown.current.length === counts.length ? shown.current : counts.map(() => 0);
    const draw = (now: number) => {
      const dpr = Math.min(3, window.devicePixelRatio || 1), w = el.clientWidth, h = PILE_HEIGHT_PX;
      if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) { el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      const base = el.getBoundingClientRect().left;
      const boxes = Array.from(slots.current?.children ?? []).map(c => { const r = (c as HTMLElement).getBoundingClientRect(); return { left: r.left - base, width: r.width }; });
      const a = anim.current, t = a ? Math.min(1, (now - a.start) / 520) : 1;
      let busy = false;
      counts.forEach((count, s) => {
        const box = boxes[s]; if (!box) return;
        const slotW = box.width, cap = pileCapacity(slotW);
        const vis = Math.min(count, cap), before = Math.min(a?.from[s] ?? count, cap), color = colors[s] ?? '#e6c873';
        for (let i = 0; i < vis; i++) {
          const p = pileSpot(i, slotW);
          let y = p.y;
          if (i >= before && t < 1) {
            // 落下＋回彈：每顆錯開 30ms；easeOutBounce 的簡化版（一次回彈，最大回彈 2px）
            const local = Math.max(0, Math.min(1, (t * 520 - (i - before) * 30) / 360));
            if (local < 1) busy = true;
            const fall = local < 0.75 ? (local / 0.75) ** 2 : 1 - Math.sin((local - 0.75) / 0.25 * Math.PI) * 0.12;
            y = -PILE_ORB_PX + (p.y + PILE_ORB_PX) * fall;
            if (local === 0) continue;
          }
          // 搖晃：上排位移 100%、下排 45%，並保證整顆珠留在畫布內。
          const lift = 0.45 + 0.55 * Math.min(1, (PILE_HEIGHT_PX - p.y) / PILE_HEIGHT_PX * 1.6);
          const r = PILE_ORB_PX / 2;
          const x = Math.max(box.left + r, Math.min(box.left + slotW - r, box.left + p.x + sway.current.x * lift));
          y = Math.max(r, Math.min(h - r, y + sway.current.y * lift));
          const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
          g.addColorStop(0, '#fff3d6'); g.addColorStop(0.35, color); g.addColorStop(1, '#2a2233');
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
          ctx.lineWidth = 1; ctx.strokeStyle = '#14101add'; ctx.stroke();
        }
        if (count > cap) {
          const label = '×' + compact(count);
          ctx.font = '800 14px system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
          const tw = ctx.measureText(label).width + 8, cx = box.left + slotW / 2, cy = h - 9;
          ctx.fillStyle = '#120f18e6'; ctx.beginPath(); ctx.roundRect(cx - tw / 2, cy - 8, tw, 16, 6); ctx.fill();
          ctx.fillStyle = '#ffe9b0'; ctx.fillText(label, cx, cy + 0.5);
        }
      });
      if (busy && !document.hidden) frame.current = requestAnimationFrame(draw);
      else { anim.current = null; shown.current = [...counts]; }
    };
    redraw.current = () => { cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(draw); };
    cancelAnimationFrame(frame.current);
    const grew = counts.some((c, i) => c > (prev[i] ?? 0));
    anim.current = grew && !reduce && !document.hidden && shown.current.length ? { start: performance.now(), from: prev } : null;
    frame.current = requestAnimationFrame(draw);
    const onResize = () => { if (!anim.current) frame.current = requestAnimationFrame(draw); };
    window.addEventListener('resize', onResize);
    return () => { cancelAnimationFrame(frame.current); window.removeEventListener('resize', onResize); shown.current = [...counts]; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return <canvas ref={canvas} data-testid="shield-orb-pile" data-counts={counts.join(',')} aria-hidden="true"
    data-place={place ? 'band' : 'edge'}
    style={{ position: 'absolute', left: 0, right: 0, ...(place ? { top: place.top } : { bottom: 'calc(100% + 17px)' }), width: '100%', height: PILE_HEIGHT_PX, pointerEvents: 'none', zIndex: 2 }} />;
}
