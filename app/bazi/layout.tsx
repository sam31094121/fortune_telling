import type { ReactNode } from 'react';
import ClassicalPageCitation from '@/components/common/ClassicalPageCitation';

/** 易經八字外層：只在頁尾加預設收合的古籍來源摺疊，不改八字排盤公式。 */
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <ClassicalPageCitation pageId="bazi" placement="footer" />
    </>
  );
}
