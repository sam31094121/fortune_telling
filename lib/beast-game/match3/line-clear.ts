/**
 * 一線清（2026-11-30 業主 #I）：伺服器權威判定。
 * 定義：一次拖曳的路徑「正好」是一整排（同一列、欄 0→6 或 6→0 依序直線）或一整欄（同一欄、列 0→6 或 6→0 依序直線），
 * 共 7 顆、全部同色（普通珠或數字珠皆可；盾牌合體／盾牌連線不算），且這條路徑本身成立。
 * 效果：整條線照常全部消除（7 顆），伺服器回應帶 lineClear＝{axis,index}，畫面沿該線播一道掃光。
 * 不加傷害、不改獎勵（加成待業主決定）；斜線、跳格、不滿 7 顆、混色都不算。
 */
import type { Board } from './board';
import type { Cell } from './board';

export interface LineClear { axis: 'row' | 'col'; index: number; length: number }
export function detectLineClear(board: Board, path: readonly Cell[], shieldPath: boolean): LineClear | null {
  const rows = board.length, cols = board[0]?.length ?? 0;
  if (shieldPath || path.length < 2) return null;
  const color = board[path[0].r]?.[path[0].c];
  if (!color || path.some(p => board[p.r]?.[p.c] !== color)) return null;
  const straight = (len: number, at: (i: number) => number) => path.length === len && (path.every((p, i) => at(i) === i) || path.every((p, i) => at(i) === len - 1 - i));
  if (path.every(p => p.r === path[0].r) && straight(cols, i => path[i].c)) return { axis: 'row', index: path[0].r, length: cols };
  if (path.every(p => p.c === path[0].c) && straight(rows, i => path[i].r)) return { axis: 'col', index: path[0].c, length: rows };
  return null;
}
