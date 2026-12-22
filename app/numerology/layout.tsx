import type { ReactNode } from 'react';
import ClassicalSourceCitation from '@/components/iching/ClassicalSourceCitation';
import BirthdayMagicSquareShell from '@/components/numerology/BirthdayMagicSquareShell';
import NumerologyHomeNav from '@/components/numerology/NumerologyHomeNav';
import YijingHistoryEntry from '@/components/yijing-history/YijingHistoryEntry';
import cls from './numerology-cls.module.css';
import visual from './numerology-visual.module.css';

/** 易經八卦頁外框：保留原卡片，只在外層加上導覽、歷史故事入口與古籍出典。 */
export default function NumerologyLayout({ children }: { children: ReactNode }) {
  return (
    <BirthdayMagicSquareShell>
      <div className={`${cls.page} ${visual.page}`}>
        <div className={visual.atmosphere} aria-hidden="true">
          <svg className={visual.starfield} viewBox="0 0 390 844" preserveAspectRatio="xMidYMin slice">
            <defs>
              <pattern id="numerology-bagua-stars" width="78" height="78" patternUnits="userSpaceOnUse">
                <circle cx="8" cy="10" r="0.7" fill="rgba(217,201,160,0.28)" />
                <circle cx="41" cy="22" r="0.55" fill="rgba(230,220,195,0.22)" />
                <circle cx="64" cy="9" r="0.6" fill="rgba(217,201,160,0.2)" />
                <circle cx="19" cy="51" r="0.5" fill="rgba(217,201,160,0.18)" />
                <circle cx="70" cy="58" r="0.65" fill="rgba(230,220,195,0.2)" />
                <g fill="none" stroke="rgba(201,164,92,0.16)" strokeWidth="1.1">
                  <path d="M28 36h16M28 40h16M28 44h7.2M36.8 44H44" />
                </g>
              </pattern>
            </defs>
            <rect width="390" height="844" fill="url(#numerology-bagua-stars)" />
            <g fill="none" stroke="rgba(201,164,92,0.14)" strokeWidth="1">
              <circle cx="318" cy="92" r="54" />
              <circle cx="318" cy="92" r="36" />
              <path d="M318 38v12M318 134v12M264 92h12M360 92h12" />
            </g>
          </svg>
        </div>
        <div className={visual.chrome}>
          <NumerologyHomeNav />
          <div className={visual.capsules}>
            <YijingHistoryEntry />
            <ClassicalSourceCitation />
          </div>
        </div>
        {children}
      </div>
    </BirthdayMagicSquareShell>
  );
}
