import type { ReactNode } from 'react';
import ClassicalPageCitation from '@/components/common/ClassicalPageCitation';
import './tarot-page.css';
import './tarot-print-measure.css';

/** 塔羅頁外層：只加可查證文獻摺疊，不改抽牌流程。 */
export default function TarotLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ClassicalPageCitation pageId="tarot" />
      {children}
    </>
  );
}
