/**
 * 二十五宮格結果頁的展示用捲動（2026-12-21）：點選或連動亮起宮格、刻度尺、區段時使用。
 * 一般模式平滑捲動；使用者要求減少動態時維持即時跳轉。不改計算，也不介入入格飛入動畫。
 */
export type GridScrollWindow = {
  matchMedia?: (query: string) => { matches: boolean };
};

export function prefersGridReducedMotion(win: GridScrollWindow | undefined = typeof window === 'undefined' ? undefined : window): boolean {
  return Boolean(win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/** 減少動態 → instant；其餘 → smooth。 */
export function gridScrollBehavior(win?: GridScrollWindow): ScrollBehavior {
  return prefersGridReducedMotion(win ?? (typeof window === 'undefined' ? undefined : window)) ? 'instant' : 'smooth';
}

export function scrollGridIntoView(el: Element | null | undefined, block: ScrollLogicalPosition, win?: GridScrollWindow): void {
  if (!el || typeof el.scrollIntoView !== 'function') return;
  el.scrollIntoView({ block, behavior: gridScrollBehavior(win) });
}
