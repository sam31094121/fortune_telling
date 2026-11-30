/**
 * 拖曳中的盾牌連線預覽（前端顯示用；放手後一律以伺服器結果為準）。
 * 條件與伺服器 grantTreasure 掉珠分支相同：寶石捷連線（hard45）、路徑合法、全部是盾牌珠、同一顏色、長度 ≥ 9。
 */
import type { Board, Cell } from './board';
import { isShieldFusionPath, isValidPath, type MagicGrid } from './drag';
import { MAX_SHIELD_PATH, shieldOrbCount } from './orb-drop';

export interface ShieldDropPreview { shields: number; drops: number }

export function previewShieldDrops(board: Board, magic: MagicGrid | undefined, path: readonly Cell[], mode: string): ShieldDropPreview | null {
  if (mode !== 'hard45' || !magic || path.length < 9 || path.length > MAX_SHIELD_PATH) return null;
  const first = board[path[0].r]?.[path[0].c];
  if (!first || path.some(p => board[p.r]?.[p.c] !== first)) return null;
  if (!isShieldFusionPath(path, magic) || !isValidPath(board, path, true, magic, true)) return null;
  return { shields: path.length, drops: shieldOrbCount(path.length) };
}
