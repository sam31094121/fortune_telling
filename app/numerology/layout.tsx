import type { ReactNode } from 'react';
import BirthdayMagicSquareShell from '@/components/numerology/BirthdayMagicSquareShell';
import YijingHistoryEntry from '@/components/yijing-history/YijingHistoryEntry';

/** 易經八卦頁外框：保留原卡片，只在外層加上歷史故事入口。 */
export default function NumerologyLayout({ children }: { children: ReactNode }) {
  return (
    <BirthdayMagicSquareShell>
      <YijingHistoryEntry />
      {children}
    </BirthdayMagicSquareShell>
  );
}