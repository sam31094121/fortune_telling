'use client';

import type { BirthProfile } from './UnifiedBirthForm';

// 子時跨午夜：午夜前（晚子時）與午夜後（早子時）時柱不同，必須由客戶選，系統不得代選。
// 這兩個時刻與排盤核心 representativeHourTime 一致（守門：npm run test:bazi-single-path）。
export const ZI_HOUR_TIMES = ['23:30', '00:30'];

/** 選了子時卡、但還沒確認午夜前後。 */
export function needsZiConfirm(profile: BirthProfile): boolean {
  return profile.birthHourBranch === 'zi' && !ZI_HOUR_TIMES.includes(profile.birthTime ?? '');
}

/** 表單點子時卡會帶預設時間：剛點時清空等客戶選；原本就在子時則保留選過的值。 */
export function keepZiChoice(previous: BirthProfile, incoming: BirthProfile): BirthProfile {
  if (incoming.birthHourBranch !== 'zi') return incoming;
  return { ...incoming, birthTime: previous.birthHourBranch === 'zi' ? previous.birthTime : '' };
}

export const ZI_HOUR_PENDING_STATUS = { done: false, text: '待確認午夜前後', message: '子時跨午夜，請確認是午夜前或午夜後出生。' };

export function ZiHourSelect({ profile, disabled, onSelect }: { profile: BirthProfile; disabled?: boolean; onSelect: (birthTime: string) => void }) {
  if (profile.birthHourBranch !== 'zi') return null;
  return (
    <label className="mt-3 block text-sm font-black text-amber-100">子時跨日確認
      <select className="mt-2 block min-h-[48px] w-full rounded-2xl border border-amber-200/40 bg-slate-900 px-4 text-base text-white" disabled={disabled} value={profile.birthTime ?? ''} onChange={(event) => onSelect(event.target.value)}>
        <option value="">請確認午夜前或午夜後</option>
        <option value="23:30">晚子時：23:00–23:59（出生當日）</option>
        <option value="00:30">早子時：00:00–00:59（出生當日）</option>
      </select>
    </label>
  );
}
