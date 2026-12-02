'use client';

import { useLayoutEffect } from 'react';

/** 記住三鍵指令列（攻擊／技能／暴怒）量到的操作區高度；同一場對戰中只增不減。視窗尺寸改變就重算。 */
export function nextControlsReserve(prev: number | null, measured: number, hasCommandBar: boolean, vw: number, vh: number, prevVw: number | null = null, prevVh: number | null = null): number | null {
  if (prev != null && (prevVw !== vw || prevVh !== vh)) prev = null;
  if (!hasCommandBar || !(measured > 0) || !Number.isFinite(measured)) return prev;
  const h = Math.round(measured * 100) / 100;
  return prev == null ? h : Math.max(prev, h);
}

/** 對戰中把 --battle-controls-reserve 設在戰場外殼，避免「繼續／換後備」把操作區從約 142px 收成 71／63px、戰場跟著跳。 */
export function useBattleControlsReserve(active: boolean) {
  useLayoutEffect(() => {
    if (!active || typeof document === 'undefined') return;
    const root = document.querySelector<HTMLElement>('[data-battle-split][data-dock="true"]');
    const controls = root?.querySelector<HTMLElement>('[data-battle-controls]');
    if (!root || !controls) return;

    let reserved: { h: number; vw: number; vh: number } | null = null;
    const apply = () => {
      const vw = window.innerWidth, vh = window.innerHeight;
      const hasCommandBar = Boolean(controls.querySelector('[aria-label="本回合指令"]'));
      const measured = controls.getBoundingClientRect().height;
      const next = nextControlsReserve(reserved?.h ?? null, measured, hasCommandBar, vw, vh, reserved?.vw, reserved?.vh);
      reserved = next == null ? null : { h: next, vw, vh };
      const keep = reserved ? reserved.h + 'px' : '';
      if (root.style.getPropertyValue('--battle-controls-reserve') !== keep) {
        if (keep) root.style.setProperty('--battle-controls-reserve', keep);
        else root.style.removeProperty('--battle-controls-reserve');
      }
    };

    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(controls);
    window.addEventListener('resize', apply);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', apply);
      root.style.removeProperty('--battle-controls-reserve');
    };
  }, [active]);
}
