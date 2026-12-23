import type { ReactNode } from 'react';
import ClassicalPageCitation from '@/components/common/ClassicalPageCitation';

/** 二十五宮格外層：只加古籍來源摺疊，不改引擎、驗算器與十二線。 */
export default function TwentyFiveGridLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ClassicalPageCitation pageId="twenty-five-grid" />
      {children}
    </>
  );
}
