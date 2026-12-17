import type { Board, Cell, Rng } from './board';
import { MATCH3_ORB_ELEMENTS } from './config';
import { findGroups, findRuns } from './match';

// Five non-overlapping nine-cell walks in row-major indices. A shared
// rotation/reflection preserves adjacency and the no-crossing rule.
// These are only placement guides; all moves still use the drag validator.
const walks = [
  [0,7,15,9,2,10,4,12,6],
  [1,8,14,21,22,29,35,43,42],
  [3,11,18,17,24,32,33,41,47],
  [5,13,20,26,25,31,23,30,38],
  [19,27,34,40,39,45,44,36,37],
];

export function longLinkOpening(rng: Rng): Board {
  const colors = [...MATCH3_ORB_ELEMENTS];
  for (let i = colors.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [colors[i], colors[j]] = [colors[j], colors[i]];
  }
  const flipX = rng() < .5, flipY = rng() < .5, transpose = rng() < .5;
  const board: Board = Array.from({length:7}, () => Array(7).fill(colors[0]));
  const empty = new Set(board.flatMap((row,r) => row.map((_,c) => r*1000+c)));
  walks.forEach((path,i) => {
    for (const index of path) {
      const row = Math.floor(index/7), col = index%7;
      const x = flipX ? 6-col : col, y = flipY ? 6-row : row;
      const [r,c] = transpose ? [x,y] : [y,x];
      board[r][c] = colors[i];
      empty.delete(r*1000+c);
    }
  });
  for (const key of empty) {
    const r = Math.floor(key/1000), c = key%1000;
    empty.delete(key);
    const start = Math.floor(rng()*colors.length);
    for (let i=0;i<colors.length;i++) {
      board[r][c] = colors[(start+i)%colors.length];
      if (!findRuns(board,true,empty).length) break;
    }
  }
  return board;
}

// Work only with the incoming cells, never change a survivor or a shield.
// Each colour gets a bounded search using the same extension rule as a finger.
// Reserve a completed path before looking for another colour.
const neighbors = Array.from({length:49}, (_,i) => {
  const cells: Cell[] = [];
  for (let dr=-1; dr<=1; dr++) for (let dc=-1; dc<=1; dc++) {
    const r = Math.floor(i/7)+dr, c = i%7+dc;
    if ((dr || dc) && r>=0 && c>=0 && r<7 && c<7) cells.push({r,c});
  }
  return cells;
});
type Extend = typeof import('./drag').canExtend;
function extendRoutes(board: Board, fresh: Cell[], shield: Set<number>, extend: Extend) {
  const free = new Set(fresh.map(p => p.r*7+p.c));
  const anchors = board.flatMap((row,r) => row.map((_,c)=>({r,c}))).reverse();
  // Try the colours already bordering a refill first.
  const colors = new Set(fresh.flatMap(p => neighbors[p.r*7+p.c].map(q=>board[q.r][q.c])));
  // Build a new shield without spending an old one where possible. A
  // real seven-cell bend suffices even when there is no room for eight.
  const reserved = new Set<Board[number][number]>();
  for (const goal of [8, 7]) for (const color of colors) {
    if (reserved.has(color)) continue;
    if (!free.size) break;
    const path: Cell[] = [];
    let budget = 480;
    function visit(p: Cell): boolean {
      if (--budget < 0 || shield.has(p.r*1000+p.c)) return false;
      const {r,c} = p, previous = board[r][c];
      if (previous !== color) {
        if (!free.has(r*7+c)) return false;
        board[r][c] = color;
      }
      if (extend(board,path,p,true) && (previous === color || !findRuns(board,true,shield).length)) {
        path.push(p);
        if (path.length === goal || neighbors[r*7+c].some(q => {
          if (budget <= 0 || (board[q.r][q.c] !== color && !free.has(q.r*7+q.c))) return false;
          return visit(q);
        })) return true;
        path.pop();
      }
      board[r][c] = previous;
      return false;
    }
    for (const p of anchors) {
      if (budget <= 0) break;
      if (board[p.r][p.c] !== color) continue;
      if (visit(p)) {
        reserved.add(color);
        for (const q of path) free.delete(q.r*7+q.c);
        break;
      }
    }
  }
}

/** Choose incoming ordinary beads before the first frame, never recurse into another turn. */
export function guideRefill(board: Board, magic: number[][], falls: readonly (Cell & { fromRow: number })[],
  extend: Extend, follow?: Board[number][number]) {
  if (board.length !== 7 || board.some(row => row.length !== 7)) return;
  const shield = new Set<number>();
  magic.forEach((row,r) => row.forEach((power,c) => { if (power >= 7) shield.add(r * 1000 + c); }));
  const fresh = falls.filter(p => p.fromRow < 0 && magic[p.r][p.c] === 0);
  // On the first few refills of a qualifying manual attack only, prefer a
  // connected follow-up. The ordinary cascade loop must detect it itself.
  if (follow && fresh.length >= 3) {
    const random = fresh.map(p => board[p.r][p.c]);
    const strength = () => findGroups(board, true, shield).reduce((sum,g) =>
      sum + g.size * (g.element === follow ? 2 : 1), 0);
    let best = strength(), choice: typeof follow | undefined;
    for (const color of new Set([...random, ...MATCH3_ORB_ELEMENTS])) {
      for (const p of fresh) board[p.r][p.c] = color;
      const value = strength();
      if (value > best) { best = value; choice = color; }
    }
    fresh.forEach((p,i) => { board[p.r][p.c] = choice ?? random[i]; });
  }
  // After the guided cascades, leave the next long chain for the player.
  // Choose a stable colour in the original draw order, never interrupt
  // a match made solely by surviving beads. If impossible let it resolve.
  if (!follow && fresh.length && findRuns(board,true,shield).length) {
    const pending = new Set(shield);
    for (const {r,c} of fresh) pending.add(r*1000+c);
    for (const {r,c} of fresh) {
      pending.delete(r*1000+c);
      const start = MATCH3_ORB_ELEMENTS.indexOf(board[r][c]);
      for (let i=0;i<MATCH3_ORB_ELEMENTS.length;i++) {
        board[r][c] = MATCH3_ORB_ELEMENTS[(start+i)%MATCH3_ORB_ELEMENTS.length];
        if (!findRuns(board,true,pending).length) break;
      }
    }
  }
  if (findRuns(board, true, shield).length) return;
  extendRoutes(board, fresh, shield, extend);
}
