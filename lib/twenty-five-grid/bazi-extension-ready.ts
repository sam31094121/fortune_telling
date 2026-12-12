/**
 * 八字延伸層的輕量部分（標題、就緒條件）：頁面靜態載入這支；真正呼叫八字模組的 bazi-extension.ts 只在條件齊全時動態載入。
 */
export const BAZI_EXTENSION_TITLE = '八字延伸（由本站八字模組計算）';
export const BAZI_EXTENSION_NOTE = '本層由本站八字模組計算，與二十五宮格公式無關；狀態與標籤原樣顯示。';

/** 與 tdh_canonical_birth_profile_v1 相同欄位（結構型別，避免測試編譯碰到 @/ 路徑）。 */
export interface CanonicalProfileLike { gender?: string; calendarType?: string; birthDate?: string; birthTimeKnown?: boolean; birthTime?: string; timePrecision?: string }
export type BaziExtensionReadiness = { ok: true; input: { birthDate: string; birthTime: string; gender: 'male' | 'female' } } | { ok: false; missing: string[] };

export function baziExtensionReadiness(p: CanonicalProfileLike | null | undefined): BaziExtensionReadiness {
  const missing: string[] = [];
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(p?.birthDate ?? '');
  if (!m) missing.push('出生日期');
  if (p?.calendarType !== 'SOLAR') missing.push('國曆生日（農曆暫不支援）');
  const time = p?.birthTimeKnown === true && typeof p.birthTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(p.birthTime) ? p.birthTime : null;
  if (!time) missing.push('出生時辰（時:分）');
  const gender = p?.gender === 'MALE' ? 'male' : p?.gender === 'FEMALE' ? 'female' : null;
  if (!gender) missing.push('性別（大運順逆需要）');
  if (missing.length || !m || !time || !gender) return { ok: false, missing };
  return { ok: true, input: { birthDate: m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0'), birthTime: time, gender } };
}
