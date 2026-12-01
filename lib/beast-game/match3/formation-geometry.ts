/** Geometric helpers for back-3/front-2 + Asura-to-board join tests. Pure math, no DOM. */

export type Box = { left: number; top: number; right: number; bottom: number; width: number; height: number };

export function boxFromRect(r: { left: number; top: number; right: number; bottom: number; width?: number; height?: number }): Box {
  return {
    left: r.left,
    top: r.top,
    right: r.right,
    bottom: r.bottom,
    width: r.width ?? r.right - r.left,
    height: r.height ?? r.bottom - r.top,
  };
}

/** Intersection area in px². 0 if they only touch on an edge. */
export function intersectArea(a: Box, b: Box): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

/** Positive = separated (px); 0 = flush; negative = overlap depth. */
export function minGap(a: Box, b: Box): number {
  const dx = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const dy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  if (dx > 0 && dy > 0) return -Math.min(dx, dy);
  if (dx >= 0) return Math.max(0, -dy);
  if (dy >= 0) return Math.max(0, -dx);
  return Math.hypot(-dx, -dy);
}

export type JoinMode = 'vertical' | 'horizontal';

export function asuraBoardJoin(asura: Box, board: Box, mode: JoinMode, tol = 1.5): { ok: boolean; gap: number; area: number; mode: JoinMode } {
  const area = intersectArea(asura, board);
  const gap = mode === 'vertical' ? board.top - asura.bottom : board.left - asura.right;
  // no intersection (subpixel < 1px² forgiven) and meeting within ~1px
  const ok = area < 1 && gap >= -0.51 && gap <= tol;
  return { ok, gap, area, mode };
}

export type PairFail = { i: number; j: number; area: number; gap: number };

export function pairwiseOverlaps(boxes: Box[], epsilon = 1): PairFail[] {
  const fails: PairFail[] = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const area = intersectArea(boxes[i], boxes[j]);
      if (area >= epsilon) fails.push({ i, j, area, gap: minGap(boxes[i], boxes[j]) });
    }
  }
  return fails;
}

export function artHitsForeignHp(arts: Box[], hps: Box[], epsilon = 1): PairFail[] {
  const fails: PairFail[] = [];
  for (let i = 0; i < arts.length; i++) {
    for (let j = 0; j < hps.length; j++) {
      if (i === j) continue; // own bar may share a 1px join by design
      const area = intersectArea(arts[i], hps[j]);
      if (area >= epsilon) fails.push({ i, j, area, gap: minGap(arts[i], hps[j]) });
    }
  }
  return fails;
}
