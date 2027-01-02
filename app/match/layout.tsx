import type { ReactNode } from 'react';
import ClassicalPageCitation from '@/components/common/ClassicalPageCitation';
import MatchKeepWords from '@/components/MatchKeepWords';

/** 易經靈魂配對外層：只加古籍來源摺疊，不改配對運算。 */
export default function MatchLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ClassicalPageCitation pageId="match" />
      {children}
      <MatchKeepWords />
    </>
  );
}
