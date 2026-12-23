import type { ReactNode } from 'react';
import ClassicalPageCitation from '@/components/common/ClassicalPageCitation';

/** 易經西洋星座外層：只加古籍／古典文獻摺疊，不改星座運算。 */
export default function ZodiacLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ClassicalPageCitation pageId="zodiac" />
      {children}
    </>
  );
}
