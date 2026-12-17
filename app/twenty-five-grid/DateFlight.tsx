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
    const cancel = () => {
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
