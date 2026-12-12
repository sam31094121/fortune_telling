'use client';
/**
 * 太極過渡佔位（最小版）：只用 CSS／SVG 程式繪製，沒有圖片、WebGL 或外部素材。
 * 規則：切換後 250 ms 內已首繪就不顯示；顯示後至少停留 400 ms；只用 opacity 淡出（約 350 ms）；
 * 8 秒保底淡出；prefers-reduced-motion 時太極不轉（淡入淡出只剩 opacity）。
 * 只用在 /numerology 外框（進入頁面）與生日數字方陣頁的切換，不改路由行為。
 */
import { useEffect, useRef, useState } from 'react';
import x from './xuanmo.module.css';

export const VEIL_DELAY_MS = 250;
export const VEIL_MIN_SHOW_MS = 400;
export const VEIL_FADE_MS = 350;
export const VEIL_MAX_MS = 8000;

type Phase = 'idle' | 'wait' | 'shown' | 'fading';

/** pending 為 true 表示內容還沒首繪；回傳是否要掛上佔位、以及目前是否可見（透明度）。 */
export function useTaijiVeil(pending: boolean) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [visible, setVisible] = useState(false);
  const shownAt = useRef(0);
  const phaseRef = useRef<Phase>('idle');
  const set = (next: Phase) => { phaseRef.current = next; setPhase(next); };

  useEffect(() => {
    if (!pending) return;
    set('wait');
    const delay = window.setTimeout(() => {
      if (phaseRef.current !== 'wait') return;
      shownAt.current = performance.now();
      set('shown');
    }, VEIL_DELAY_MS);
    const cap = window.setTimeout(() => {
      if (phaseRef.current === 'shown') set('fading');
    }, VEIL_MAX_MS);
    return () => { window.clearTimeout(delay); window.clearTimeout(cap); };
  }, [pending]);

  useEffect(() => {
    if (pending) return;
    if (phaseRef.current === 'wait') { set('idle'); return; }
    if (phaseRef.current !== 'shown') return;
    const rest = Math.max(0, VEIL_MIN_SHOW_MS - (performance.now() - shownAt.current));
    const t = window.setTimeout(() => set('fading'), rest);
    return () => window.clearTimeout(t);
  }, [pending]);

  useEffect(() => {
    if (phase === 'shown') {
      const id = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(id);
    }
    if (phase === 'fading') {
      setVisible(false);
      const t = window.setTimeout(() => set('idle'), VEIL_FADE_MS + 30);
      return () => window.clearTimeout(t);
    }
    if (phase === 'idle') setVisible(false);
  }, [phase]);

  return { mounted: phase === 'shown' || phase === 'fading', visible };
}

export default function TaijiVeil({ pending }: { pending: boolean }) {
  const { mounted, visible } = useTaijiVeil(pending);
  if (!mounted) return null;
  return (
    <div className={`${x.veil} ${visible ? x.veilOn : ''}`} data-testid="taiji-veil" aria-hidden="true">
      <svg className={x.veilMark} viewBox="0 0 100 100" focusable="false">
        <circle cx="50" cy="50" r="46" fill="none" stroke="#c9a45c" strokeOpacity="0.5" strokeWidth="0.8" />
        <path d="M50 4 A46 46 0 0 1 50 96 A23 23 0 0 1 50 50 A23 23 0 0 0 50 4 Z" fill="#c9a45c" fillOpacity="0.78" />
        <path d="M50 96 A46 46 0 0 1 50 4 A23 23 0 0 1 50 50 A23 23 0 0 0 50 96 Z" fill="#171b30" />
        <circle cx="50" cy="27" r="5" fill="#171b30" />
        <circle cx="50" cy="73" r="5" fill="#c9a45c" fillOpacity="0.78" />
      </svg>
    </div>
  );
}
