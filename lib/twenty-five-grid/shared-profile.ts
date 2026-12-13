/**
 * 二十五宮格 × 既有「唯一出生資料檔」（tdh_canonical_birth_profile_v1，lib/canonical-birth-profile-client.ts）的純邏輯層。
 * 本檔不讀寫儲存空間（由頁面呼叫既有的 read／save 函式）；只決定「能不能帶入」與「存什麼」。
 * - 只帶入：本人（SELF）＋國曆（SOLAR）＋合法日期＋1900–2099。農曆或親友資料不帶入，不做換算。
 * - 存入必須由使用者勾選（預設不勾）；日期與既有檔不同時，時辰、城市等欄位一律清空，避免把別的生日的時辰混進來。
 * - 不新增任何命理公式。
 */
import { TWENTY_FIVE_GRID_RANGE, parseGridBirthDate } from './engine';

export interface LooseCanonicalProfile {
  subjectType?: string; calendarType?: string; birthDate?: string;
  [key: string]: unknown;
}

export function pickSharedBirthDate(profile: LooseCanonicalProfile | null | undefined): string | null {
  if (!profile || profile.subjectType !== 'SELF' || profile.calendarType !== 'SOLAR' || typeof profile.birthDate !== 'string') return null;
  try {
    const iso = parseGridBirthDate(profile.birthDate).iso;
    return iso >= TWENTY_FIVE_GRID_RANGE.min && iso <= TWENTY_FIVE_GRID_RANGE.max ? iso : null;
  } catch { return null; }
}

/** 與既有檔同一天：原樣保留（不動其他欄位）；不同：只留這個國曆日期，其餘欄位回到「還沒填」。 */
export function buildSharedBirthProfile(existing: LooseCanonicalProfile | null | undefined, iso: string) {
  const date = parseGridBirthDate(iso).iso;
  if (existing && pickSharedBirthDate(existing) === date) return { ...existing, subjectType: 'SELF' as const, calendarType: 'SOLAR' as const, birthDate: date };
  return {
    subjectType: 'SELF' as const, name: '', gender: 'UNSPECIFIED' as const, calendarType: 'SOLAR' as const, birthDate: date,
    birthTimeKnown: false, birthTime: undefined, traditionalHour: undefined,
    birthCountry: '', birthCity: '', timezone: '', timePrecision: 'UNKNOWN' as const, timeCorrection: 'STANDARD_TIME' as const,
  };
}

/** 存入會不會覆蓋掉既有的「不同生日」資料（畫面據此提醒） */
export function willReplaceSharedProfile(existing: LooseCanonicalProfile | null | undefined, iso: string): boolean {
  if (!existing || !existing.birthDate) return false;
  return pickSharedBirthDate(existing) !== parseGridBirthDate(iso).iso;
}
