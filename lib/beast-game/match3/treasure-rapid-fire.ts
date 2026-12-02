/**
 * 寶石捷連線寶器連發閘門與擊倒後預熱延後（只含純函式，方便測試）。
 * 斷風輪仍要等自己的 clearAt 才能再按，不改 5f412eed 的連擊時序。
 * 一般寶器不必等飛行動畫結束。
 */

export function canAcceptTreasurePress(input: {
  over: boolean;
  hasTarget: boolean;
  modeAllowed: boolean;
  boardActionLocked: boolean;
  isKelu: boolean;
  now: number;
  keluUnlockAt: number;
  count: number;
  available: boolean;
}): boolean {
  if (input.over || !input.hasTarget || !input.modeAllowed || input.boardActionLocked) return false;
  if (input.count < 1 || !input.available) return false;
  if (input.isKelu && input.now < input.keluUnlockAt) return false;
  return true;
}

export function decrementTreasureCatalog<T extends { element: string; variant: number; count: number }>(
  catalog: readonly T[],
  element: string,
  variant: number,
): T[] {
  return catalog.map((x) => (
    x.element === element && x.variant === variant
      ? { ...x, count: Math.max(0, x.count - 1) }
      : x
  ));
}

/** 把本次飛行動畫放進清單；同 id（斷風輪補傷害）則更新，不重開。 */
export function upsertTreasureFlight<T extends { effect: { id: string } }>(list: readonly T[], flight: T): T[] {
  const i = list.findIndex((f) => f.effect.id === flight.effect.id);
  if (i < 0) return [...list, flight];
  const next = list.slice();
  next[i] = { ...list[i], ...flight };
  return next;
}

export function removeTreasureFlight<T extends { effect: { id: string } }>(list: readonly T[], actionId: string): T[] {
  return list.filter((f) => f.effect.id !== actionId);
}

/**
 * 擊倒播完當幀先不要把「新鎖定目標」加進預熱名單，
 * 等 resume=true（idle／下一幀）再補，避免跟 destroy() 擠在同一工作。
 */
export function deathWarmTargets<T extends { foeId: string }>(
  all: readonly T[],
  opts: {
    deathPending: boolean;
    warmFreeze: readonly string[] | null | undefined;
    resume: boolean;
    hold: readonly string[] | null | undefined;
  },
): T[] {
  const freezeTo = opts.deathPending && opts.warmFreeze
    ? opts.warmFreeze
    : (!opts.resume ? (opts.hold ?? opts.warmFreeze ?? []) : null);
  if (!freezeTo) return [...all];
  const allow = new Set(freezeTo);
  return all.filter((w) => allow.has(w.foeId));
}

/**
 * r9（業主 12-02）：一般寶器的命中時刻＝飛行體抵達目標的那一格（tf-fly 1.15s 的 72%）。
 * 傷害只在這一刻結算一次；命中光環、落點標記、傷害數字也都從這一刻才出現。
 * 斷風輪沿用自己的 timing.damageAt（5f412eed），不在此改。
 */
export const TREASURE_FLIGHT_MS = 1150;
export const TREASURE_IMPACT_MS = Math.round(TREASURE_FLIGHT_MS * 0.72);
export const TREASURE_CLEAR_MS = 1900;
/** 動畫命中回呼若因分頁背景化沒跑到，最遲在這個時間補結算（仍只結算一次）。 */
export const TREASURE_IMPACT_FALLBACK_MS = TREASURE_IMPACT_MS + 400;

/** 每發寶器各自的結算帳：同一個 actionId 只能結算一次，先到者（動畫命中或保底計時）生效。 */
export function createImpactLedger() {
  const done = new Set<string>();
  return {
    settle(id: string): boolean {
      if (!id || done.has(id)) return false;
      done.add(id);
      return true;
    },
    has: (id: string) => done.has(id),
    size: () => done.size,
    reset: () => done.clear(),
  };
}
