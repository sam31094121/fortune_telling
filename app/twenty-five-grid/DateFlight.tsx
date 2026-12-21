'use client';

import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { LifeCodes } from '@/lib/twenty-five-grid/life-codes';
import s from './grid25.module.css';

// Project the measured date fragment to every verified destination in the batch.
export default function DateFlight({ codes, index, paused, board }: {
  codes: LifeCodes; index: number; paused: boolean; board: RefObject<HTMLDivElement | null>;
}) {
  const date = useRef<HTMLSpanElement>(null);
  const running = useRef<Animation[]>([]);
  // 入格動畫期間，飛入的數字複本若壓到已落位的格子數字或日期欄數字，先把底下那一層藏起來，避免兩層數字疊在一起。
  const masked = useRef<HTMLElement[]>([]);
  useLayoutEffect(() => {
    if (!date.current || !board.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const targets = Array.from(board.current.querySelectorAll<HTMLElement>('[data-entry="current"] [data-landing]'));
    // The computed fifth value originates at cell five, never at a date digit.
    const source = index > 4 ? targets[0] : date.current.querySelector<HTMLElement>('[data-part="' + index + '"]');
    if (!source?.animate || targets.length !== 5) return;
    const a = source.getBoundingClientRect();
    const origin = date.current.getBoundingClientRect();
    const copies: HTMLElement[] = [];
    const duration = 780;
    if (index <= 4) running.current.push(source.animate([
      { color: '#211a11', backgroundColor: '#ffdc8e', offset: 0 },
      { color: '#211a11', backgroundColor: '#ffdc8e', offset: .68 },
      { color: '#ffdc8e', backgroundColor: 'transparent' },
    ], 310));
    for (const target of targets) {
      const anchor = index > 4 && target === source;
      const b = target.getBoundingClientRect();
      const copy = document.createElement('span');
      copy.textContent = target.textContent;
      Object.assign(copy.style, {
        position: 'absolute', left: a.left - origin.left + 'px', top: a.top - origin.top + 'px',
        width: a.width + 'px', lineHeight: a.height + 'px', textAlign: 'center',
        fontSize: getComputedStyle(source).fontSize, color: '#ffda81',
      });
      date.current.appendChild(copy);
      copies.push(copy);
      const dx = b.left + b.width / 2 - a.left - a.width / 2;
      const dy = b.top + b.height / 2 - a.top - a.height / 2;
      const landing = 'translate(' + dx + 'px,' + dy + 'px) scale(' + b.height / a.height + ')';
      running.current.push(copy.animate([
        { opacity: anchor ? 1 : 0, transform: 'none' },
        { opacity: anchor ? 1 : 0, transform: 'none', offset: .22, easing: 'ease-out' },
        { opacity: 1, offset: .43 },
        { opacity: 1, transform: landing, color: getComputedStyle(target).color },
      ], { duration, fill: 'forwards' }), target.animate([{opacity:0},{opacity:0}], duration));
    }
    let frame = 0;
    let scale: HTMLElement | null = null;
    const unmask = () => { for (const el of masked.current) el.style.visibility = ''; masked.current = []; if (scale) scale.style.visibility = ''; scale = null; };
    const shown = (el: HTMLElement) => { const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05; };
    const hits = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const guard = () => {
      unmask();
      for (const copy of copies) copy.style.visibility = '';
      // 動畫取樣比這裡的檢查晚一步，飛入的數字下一格畫面可能已經往前移動；把範圍往外放寬一點，底下的數字才不會慢一格才被藏起來。
      const flying = copies.filter(shown).map(c => { const r = c.getBoundingClientRect(); return new DOMRect(r.left - 16, r.top - 16, r.width + 32, r.height + 32); });
      scale = board.current?.closest<HTMLElement>('[data-testid="grid25-result"]')?.querySelector<HTMLElement>('[class*=scaleWrap]') ?? null;
      const under: HTMLElement[] = [];
      for (const cell of Array.from(board.current?.querySelectorAll<HTMLElement>('[data-testid^="grid25-cell-"]') ?? [])) {
        if (!shown(cell)) continue;
        const cr = cell.getBoundingClientRect();
        if (!flying.some(c => hits(c, cr))) continue;
        for (const child of Array.from(cell.querySelectorAll<HTMLElement>(':scope > span'))) {
          if (getComputedStyle(child).visibility === 'hidden') continue;
          child.style.visibility = 'hidden'; masked.current.push(child);
        }
      }
      for (const li of Array.from(board.current?.closest<HTMLElement>('[data-testid="grid25-result"]')?.querySelectorAll<HTMLElement>('[data-testid^="grid25-origin-"]') ?? [])) under.push(li);
      for (const part of Array.from(date.current?.querySelectorAll<HTMLElement>('[data-part]') ?? [])) under.push(part);
      for (const el of under) {
        if (!shown(el)) continue;
        const r = el.getBoundingClientRect();
        if (flying.some(c => hits(c, r))) { el.style.visibility = 'hidden'; masked.current.push(el); }
      }
      const scaleBox = scale;
      if (scaleBox && flying.some(c => hits(c, scaleBox.getBoundingClientRect()))) scaleBox.style.visibility = 'hidden';
      // 同一批複本從同一點出發、彼此還沒分開時只留一個，避免同一來源疊出好幾層數字。
      const seen: DOMRect[] = [];
      for (const copy of copies) {
        if (!shown(copy)) continue;
        const r = copy.getBoundingClientRect();
        if (seen.some(o => hits(o, r))) copy.style.visibility = 'hidden'; else seen.push(r);
      }
      frame = requestAnimationFrame(guard);
    };
    frame = requestAnimationFrame(guard);
    const cancel = () => {
      cancelAnimationFrame(frame);
      unmask();
      for (const copy of copies) copy.style.visibility = '';
      for (const animation of running.current) animation.cancel();
      for (const copy of copies) copy.remove();
      running.current = [];
    };
    running.current[running.current.length - 1].onfinish = cancel;
    window.addEventListener('resize', cancel);
    return () => { window.removeEventListener('resize', cancel); cancel(); };
  }, [board, index]);
  useLayoutEffect(() => {
    for (const animation of running.current) {
      if (animation.playState === 'finished') continue;
      if (paused) animation.pause();
      else if (animation.playState === 'paused') animation.play();
    }
  }, [paused, index]);

  const [a, b, month, day] = codes.birthCode;
  return <span ref={date} className={s.dateParts} aria-hidden="true">
    <b><span data-part="1">{a.display}</span><span data-part="2">{b.display}</span></b><i />
    <b><span data-part="3">{month.display}</span></b><i /><b><span data-part="4">{day.display}</span></b><i />
  </span>;
}
