import type { ReactNode } from 'react';
import ClassicalPageCitation from '@/components/common/ClassicalPageCitation';

/** 易經紫微斗數外層：只加古籍來源摺疊，不改紫微／八字核心與 ZiweiChart。 */
export default function InsightLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ClassicalPageCitation pageId="insight" />
      {children}
    </>
  );
}
