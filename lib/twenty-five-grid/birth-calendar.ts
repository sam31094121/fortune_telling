import { normalizeCalendarInput, solarToLunarParts } from '../lunar-calendar';
import { TWENTY_FIVE_GRID_RANGE, pad2 } from './engine';

export type CalendarDraft = { year: string; month: string; day: string; leap: boolean };
export const emptyDraft: CalendarDraft = { year: '', month: '', day: '', leap: false };
export function draftFor(date: string): CalendarDraft {
  if (!date) return emptyDraft;
  const [year, month, day] = date.split('-');
  return { year, month, day, leap: false };
}
export function draftParts(draft: CalendarDraft) {
  return [draft.year, draft.month, draft.day];
}
export function editPart(draft: CalendarDraft, index: number, value: string) {
  const parts = draftParts(draft);
  parts[index] = value;
  return { ...draft, year: parts[0], month: parts[1], day: parts[2] };
}
export function complete(draft: CalendarDraft) {
  return /^\d{4}$/.test(draft.year) && /^\d{2}$/.test(draft.month) && /^\d{2}$/.test(draft.day);
}
export function calendarMonth(lunar: boolean, draft: CalendarDraft) {
  const { year, month, leap } = draft;
  const y = Number(year), m = Number(month);
  const invalid = (error: string) => ({ error, offset: 0, days: [] as string[] });
  if (!year || year.trim().length < 4) return invalid('');
  if (!/^\d{4}$/.test(year) || y < (lunar ? 1912 : 1900) || y > 2099)
    return invalid(lunar ? '農曆換算支援西元 1912–2099 年。' : '目前開放 1900–2099 年');
  if (month.length < 2) return invalid('');
  if (!Number.isInteger(m) || m < 1 || m > 12) return invalid('請確認月份。');
  const input = { rocYear: y - 1911, month: m, isLeapMonth: leap };
  const first = lunar ? normalizeCalendarInput('lunar', { ...input, day: 1 })?.solarDate : year + '-' + pad2(m) + '-01';
  if (!first) return invalid('該年沒有這個農曆月份，請確認閏月。');
  const start = Date.parse(first + 'T00:00:00Z');
  const days: string[] = [];
  for (let i = 0; i < 31; i++) {
    const iso = new Date(start + i * 86400000).toISOString().slice(0, 10);
    if (lunar) {
      const parts = solarToLunarParts(iso);
      if (!parts || parts.gregorianYear !== y || parts.month !== m || !!parts.isLeapMonth !== leap) break;
    } else if (iso.slice(0, 7) !== first.slice(0, 7)) break;
    days.push(pad2(i + 1));
  }
  return { days, offset: new Date(start).getUTCDay(), error: '' };
}

export function resolveGridBirthday(lunar: boolean, draft: CalendarDraft) {
  const { year, month, day, leap } = draft;
  const fail = (error: string) => ({ error, date: '', source: null });
  if (!complete(draft)) return fail('');
  const info = calendarMonth(lunar, draft);
  if (info.error) return fail(info.error);
  if (!info.days.includes(draft.day)) return fail('日期不存在，請再確認');
  const date = lunar ? normalizeCalendarInput('lunar', {
    rocYear: Number(year) - 1911, month: Number(month), day: Number(day), isLeapMonth: leap,
  })?.solarDate : [year, draft.month, draft.day].join('-');
  if (!date) return fail('暫時無法取得');
  if (date < TWENTY_FIVE_GRID_RANGE.min || date > TWENTY_FIVE_GRID_RANGE.max)
    return fail('換算後超出國曆 1900–2099 年。');
  return { date, error: '', source: lunar ? { ...draft, calendar: 'lunar' as const, solarDate: date } : null };
}
export type GridBirthdaySource = ReturnType<typeof resolveGridBirthday>['source'];

/** 穩定性補強：按「排盤」時，月、日只填一位數（例如 5、3）也視為已填，補成兩位再驗算；輸入過程不補，維持原本逐字輸入行為。 */
export function padSingleDigitParts(draft: CalendarDraft): CalendarDraft {
  const pad = (v: string) => (/^\d$/.test(v) ? '0' + v : v);
  return { ...draft, month: pad(draft.month), day: pad(draft.day) };
}

/**
 * 穩定性補強：貼上生日。原本只接受去掉分隔後剛好 8 碼的字串，「1990/5/3」「1990年5月3日」會被無聲擋掉。
 * 先試有分隔的「年 月 日」（月、日可一位數），再沿用原本的 8 碼規則；解析不出來回 null，呼叫端維持原本行為。
 */
export function parsePastedBirthday(text: string): { year: string; month: string; day: string } | null {
  const t = text.normalize('NFKC').trim();
  const m = /^(\d{4})\s*[年\/.\-]\s*(\d{1,2})\s*[月\/.\-]\s*(\d{1,2})\s*日?$/.exec(t);
  if (m) return { year: m[1], month: m[2].padStart(2, '0'), day: m[3].padStart(2, '0') };
  // 空白鍵或 Tab 隔開的生日，例如「1990 5 3」「1990  05  03」。
  const sp = /^(\d{4})\s+(\d{1,2})\s+(\d{1,2})$/.exec(t);
  if (sp) return { year: sp[1], month: sp[2].padStart(2, '0'), day: sp[3].padStart(2, '0') };
  const digits = t.replace(/[年月日\s\/.\-]/g, '');
  if (/^\d{8}$/.test(digits)) return { year: digits.slice(0, 4), month: digits.slice(4, 6), day: digits.slice(6) };
  return null;
}
