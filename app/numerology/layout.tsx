import type { ReactNode } from 'react';
import ClassicalSourceCitation from '@/components/iching/ClassicalSourceCitation';
import BirthdayMagicSquareShell from '@/components/numerology/BirthdayMagicSquareShell';
import YijingHistoryEntry from '@/components/yijing-history/YijingHistoryEntry';
import styles from './numerology-cls.module.css';

/** 易經八卦頁外框：保留原卡片，只在外層加上歷史故事入口與古籍出典。 */
export default function NumerologyLayout({ children }: { children: ReactNode }) {
  return (
    <BirthdayMagicSquareShell>
      <div className={styles.page}>
        <YijingHistoryEntry />
        <ClassicalSourceCitation />
        {children}
      </div>
    </BirthdayMagicSquareShell>
  );
}
