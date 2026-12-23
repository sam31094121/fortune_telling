import type { ReactNode } from 'react';
import ClassicalPageCitation from '@/components/common/ClassicalPageCitation';

/** 九宮格靈動數字外層：只在頁尾加預設收合的古籍來源摺疊，不改九宮格運算。 */
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <ClassicalPageCitation pageId="nine-grid" placement="footer" />
    </>
  );
}
