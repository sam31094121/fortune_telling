'use client';
/**
 * 相生相剋引導（2026-11-30 業主 #L）：拖曳連線時，依「這條連線的顏色」對每位敵人的屬性倍率，
 * 直接在敵方卡上標 data-affinity=up／down（不重新渲染、沒有任何文字）。
 * 色盲／低視力安全：剋制＝提亮＋實線金框＋右上角實心三角；被剋＝壓暗降飽和＋虛線框；不靠顏色單獨區分。
 * 放手或路徑清空即移除；只影響畫面，傷害一律由伺服器計算。
 */
import { useEffect } from 'react';
import type { Board } from '@/lib/beast-game/match3/board';
import { ELEMENT_COUNTER, type BeastElement } from '@/lib/beast-game/elements';
import { useDragSnapshot, type DragStore } from './useDragChain';

export function ElementAffinityTint({ store, board, foes, host }: { store: DragStore; board: Board; foes: readonly { id: string; element: BeastElement; hp: number }[]; host: React.RefObject<HTMLElement | null> }) {
  const { path } = useDragSnapshot(store);
  const el = path.length ? board[path[0].r]?.[path[0].c] ?? null : null;
  const key = foes.map(f => f.id + ':' + f.element + ':' + (f.hp > 0 ? 1 : 0)).join('|');
  useEffect(() => {
    const root = host.current; if (!root) return;
    const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-testid="match3-enemy"]'));
    for (const n of nodes) {
      const f = foes.find(x => x.id === n.dataset.id);
      // 只查五行相剋對照表（與 ElementMatchupGuide 相同做法），不在前端呼叫任何傷害倍率運算（tests/beast-backend-only）。
      const v = el && f && f.hp > 0 ? (ELEMENT_COUNTER[el] === f.element ? 'up' : ELEMENT_COUNTER[f.element] === el ? 'down' : '') : '';
      if (v) n.dataset.affinity = v; else delete n.dataset.affinity;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [el, key, host]);
  useEffect(() => () => { host.current?.querySelectorAll<HTMLElement>('[data-affinity]').forEach(n => { delete n.dataset.affinity; }); }, [host]);
  return null;
}
