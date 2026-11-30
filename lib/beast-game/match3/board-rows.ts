/**
 * 困難關列數：新局一律 7 列（直向／橫向相同）。
 * 舊存檔若仍是 8 列中途戰局，允許把該局打完，不改 hard-campaign-store 結構。
 */
import { match3Mode, type Match3ModeId } from './config';

export const HARD_ROWS = 7;
export const HARD_ROWS_LEGACY = 8;

export function isMatch3ModeId(mode: unknown): mode is Match3ModeId {
  return mode === 'medium' || mode === 'hard45' || mode === 'hard45b';
}

/**
 * 這一步該用幾列驗盤面。
 * 新局讀模式表（困難＝7）；已保存的 8 列中途局沿用 8，補珠與續關才不會壞。
 */
export function boardRowsForTurn(mode: unknown, board?: unknown, magic?: unknown): number {
  const configured = isMatch3ModeId(mode) ? match3Mode(mode).rows : 5;
  const boardRows = Array.isArray(board) ? board.length : 0;
  const magicRows = Array.isArray(magic) ? magic.length : 0;
  const hard = mode === 'hard45' || mode === 'hard45b';
  if (
    hard
    && configured === HARD_ROWS
    && boardRows === HARD_ROWS_LEGACY
    && (magicRows === HARD_ROWS_LEGACY || magicRows === 0)
  ) {
    return HARD_ROWS_LEGACY;
  }
  return configured;
}

export function maxPathLengthForRows(rows: number, cols = 7): number {
  return Math.max(0, rows) * Math.max(0, cols);
}
