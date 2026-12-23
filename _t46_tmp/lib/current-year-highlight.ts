/**
 * 當年年份判斷（純前端顯示用，台灣時間 Asia/Taipei）。
 * 只決定「哪一年要套用當年金框紅字標示」，不參與任何命理計算。
 * 跨年點：台灣時間 1 月 1 日 00:00（+08:00）。
 */

const TAIPEI_YEAR_FORMAT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric' });

/** 取得台灣當前西元年，例如 2026；跨入 2027-01-01T00:00:00+08:00 自動回傳 2027。 */
export function getCurrentTaipeiYear(now: Date = new Date()): number {
  const part = TAIPEI_YEAR_FORMAT.formatToParts(now).find(p => p.type === 'year');
  const year = Number(part?.value ?? TAIPEI_YEAR_FORMAT.format(now));
  return Number.isFinite(year) ? year : now.getFullYear();
}

/** 從數字或字串（2026、'2026'、'2026年'、'2026 丙午年'）取出四位西元年；取不到回傳 null。 */
export function parseYearValue(year: number | string | null | undefined): number | null {
  if (year === null || year === undefined) return null;
  if (typeof year === 'number') return Number.isInteger(year) && year >= 1000 && year <= 9999 ? year : null;
  const match = String(year).match(/(?<!\d)(\d{4})(?!\d)/);
  return match ? Number(match[1]) : null;
}

/** 判斷某個年份是否為台灣當前年份。 */
export function isCurrentTaipeiYear(year: number | string | null | undefined, now: Date = new Date()): boolean {
  const parsed = parseYearValue(year);
  return parsed !== null && parsed === getCurrentTaipeiYear(now);
}

export type CurrentYearElement = '木' | '火' | '土' | '金' | '水';

const STEM_ELEMENT: Record<string, CurrentYearElement> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

/**
 * 只讀既有資料，取出該流年的五行屬性，供當年金框的五行點綴色使用（不做任何命理推算）。
 * 優先用資料裡已有的五行欄位；沒有就讀流年干支的天干對應五行。
 */
export function currentYearElementOf(input: { element?: string | null; ganzhi?: string | null; pillar?: string | null }): CurrentYearElement | undefined {
  const direct = (input.element ?? '').trim();
  for (const key of ['木', '火', '土', '金', '水'] as CurrentYearElement[]) if (direct.includes(key)) return key;
  const ganzhi = (input.ganzhi ?? input.pillar ?? '').trim();
  return ganzhi ? STEM_ELEMENT[ganzhi[0]] : undefined;
}
