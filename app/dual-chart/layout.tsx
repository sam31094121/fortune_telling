import type { ReactNode } from 'react';
import ClassicalPageCitation from '@/components/common/ClassicalPageCitation';

/** 八字紫微神煞外層：只在頁尾加預設收合的古籍來源摺疊，不改 ZiweiChart 與排盤公式。 */
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <ClassicalPageCitation pageId="dual-chart" placement="footer" />
    </>
  );
}
