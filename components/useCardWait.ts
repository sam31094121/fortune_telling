'use client';

import { useLayoutEffect } from 'react';

// Multiple requests may overlap. A completed component only releases its own wait.
const pending = new Set<symbol>();

export function useCardWait(busy: boolean, page = true) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (page && root.dataset.cardOpening === location.pathname) delete root.dataset.cardOpening;
    if (!busy) return;
    const token = Symbol();
    pending.add(token);
    root.dataset.cardWorking = '';
    return () => {
      pending.delete(token);
      if (!pending.size) delete root.dataset.cardWorking;
    };
  }, [busy, page]);
}
