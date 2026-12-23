/**
 * 六爻進度畫布的顯示對照。
 * 編碼與動爻定義完全沿用 `calculateDaishi()`：字＝2、背＝3；
 * 6 老陰動、7 少陽靜、8 少陰靜、9 老陽動。
 * 正式本卦／變卦仍只由後端 `/api/iching-daishi` 計算，這裡只把已記錄的銅錢面轉成畫面線條。
 */
export type CastLineVisual = {
  yang: 0 | 1;
  moving: boolean;
  total: 6 | 7 | 8 | 9;
};

export function lineFromCoinFaces(faces: readonly string[] | undefined): CastLineVisual | null {
  if (!faces || faces.length !== 3 || faces.some((face) => face !== '字' && face !== '背')) return null;
  const total = faces.reduce((sum, face) => sum + (face === '字' ? 2 : 3), 0);
  if (total === 6) return { yang: 0, moving: true, total: 6 };
  if (total === 7) return { yang: 1, moving: false, total: 7 };
  if (total === 8) return { yang: 0, moving: false, total: 8 };
  if (total === 9) return { yang: 1, moving: true, total: 9 };
  return null;
}

export const COIN_FLIP_MS = 420;
export const TAIJI_REVEAL_MS = 800;
