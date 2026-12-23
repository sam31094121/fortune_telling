import type { ReactNode } from 'react';
import ClassicalPageCitation from '@/components/common/ClassicalPageCitation';
import BirthdayMagicSquareShell from '@/components/numerology/BirthdayMagicSquareShell';

/** 數字論好壞獨立頁外框：掛回原本的生日數字方陣入口，不改 /numerology。 */
export default function NumberFortuneLayout({ children }: { children: ReactNode }) {
  return (
    <BirthdayMagicSquareShell showEntry>
      <ClassicalPageCitation pageId="number-fortune" />
      {children}
    </BirthdayMagicSquareShell>
  );
}
