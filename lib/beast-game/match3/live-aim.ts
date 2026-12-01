/** 戰鬥武器落點：一律用目標元素當下的 bounding rect，相對宿主換算，避免位移／轉向後打偏。 */
export type AimPoint = { x: number; y: number; width: number; height: number };

export function rectCenterInHost(host: DOMRect, el: DOMRect): AimPoint {
  return {
    x: el.left + el.width / 2 - host.left,
    y: el.top + el.height / 2 - host.top,
    width: el.width,
    height: el.height,
  };
}

export function queryAim(host: Element, selector: string): AimPoint | null {
  const el = host.querySelector(selector);
  if (!el) return null;
  return rectCenterInHost(host.getBoundingClientRect(), el.getBoundingClientRect());
}

/** 二次貝茲：t∈[0,1]，控制點把軌跡拉成可見弧線。 */
export function quadPoint(x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, t: number) {
  const u = 1 - t;
  return { x: u * u * x1 + 2 * u * t * cx + t * t * x2, y: u * u * y1 + 2 * u * t * cy + t * t * y2 };
}

export function arcControl(x1: number, y1: number, x2: number, y2: number) {
  return { cx: (x1 + x2) / 2 + (y2 - y1) * 0.16, cy: (y1 + y2) / 2 - Math.abs(x2 - x1) * 0.16 };
}

export type TapQueue = {
  enqueue: (id: string) => void;
  pending: () => string[];
  reset: () => void;
};

/** 連發佇列：每一擊單獨跑完再接下一個，不丟、不合併。 */
export function createTapQueue(run: (id: string) => Promise<void>): TapQueue {
  const q: string[] = [];
  const inflight = new Set<string>();
  let running = false;
  const drain = async () => {
    if (running) return;
    running = true;
    try {
      while (q.length) {
        const id = q.shift()!;
        inflight.add(id);
        try { await run(id); } finally { inflight.delete(id); }
      }
    } finally {
      running = false;
      if (q.length) void drain();
    }
  };
  return {
    enqueue(id: string) {
      if (q.includes(id) || inflight.has(id)) return;
      q.push(id);
      void drain();
    },
    pending: () => q.slice(),
    reset() { q.length = 0; },
  };
}
