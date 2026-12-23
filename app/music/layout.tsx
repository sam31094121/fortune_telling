import type { ReactNode } from 'react';
import ClassicalPageCitation from '@/components/common/ClassicalPageCitation';

/** 人格音樂外層：密碼畫面與內容頁都看得到古籍來源摺疊。 */
export default function MusicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ClassicalPageCitation pageId="music" />
      {children}
    </>
  );
}
