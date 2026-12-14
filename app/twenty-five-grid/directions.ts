/**
 * 二十五宮格「五格一組」的方位名稱（只是顯示用的名字，不算任何數字）。
 * 約定：宮格上方為北、下方為南、左為西、右為東。
 * 20 條線的座標、數字、五行、總和全部仍由 lib/twenty-five-grid/full-lines.ts 讀引擎輸出現算；這裡只依線的 id 對應方位名稱與羅盤快捷。
 */
import type { FullLine } from '@/lib/twenty-five-grid/full-lines';

const ORD = ['一', '二', '三', '四', '五'];

/** 依線的 id 給方位名稱；id 不在 20 條之內則回傳 null（不硬湊）。 */
export function lineDirectionName(line: Pick<FullLine, 'id' | 'kind' | 'slot'>): string | null {
  const { kind, slot } = line;
  if (slot < 0 || slot > 4) return null;
  if (kind === 'row') return slot === 0 ? '上五格（北）' : slot === 4 ? '下五格（南）' : '橫第' + ORD[slot] + '列';
  if (kind === 'column') return slot === 0 ? '左五格（西）' : slot === 4 ? '右五格（東）' : '直第' + ORD[slot] + '行';
  if (kind === 'down') return slot === 0 ? '主對角線五格（西北→東南）' : '西北→東南 折' + ORD[slot - 1];
  if (kind === 'up') return slot === 0 ? '反對角線五格（東北→西南）' : '東北→西南 折' + ORD[slot - 1];
  return null;
}

/** 選擇器小字：與既有「一～五」並列，一眼看出方位。 */
export function lineDirectionShort(line: Pick<FullLine, 'kind' | 'slot'>): string {
  const { kind, slot } = line;
  if (kind === 'row') return slot === 0 ? '北' : slot === 4 ? '南' : '第' + ORD[slot] + '列';
  if (kind === 'column') return slot === 0 ? '西' : slot === 4 ? '東' : '第' + ORD[slot] + '行';
  return slot === 0 ? (kind === 'down' ? '西北' : '東北') : kind === 'down' ? '↘' : '↙';
}

/** 方位羅盤：六個快捷（北、南、西、東、西北↘東南、東北↙西南），各自對應一條線的 id。 */
export const COMPASS: ReadonlyArray<{ key: string; text: string; id: string }> = [
  { key: 'north', text: '北', id: 'row-1' },
  { key: 'south', text: '南', id: 'row-5' },
  { key: 'west', text: '西', id: 'column-1' },
  { key: 'east', text: '東', id: 'column-5' },
  { key: 'nwse', text: '西北↘東南', id: 'diagonal-main' },
  { key: 'nesw', text: '東北↙西南', id: 'diagonal-anti' },
];
