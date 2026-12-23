import type { ReactNode } from 'react';
import NameologyClassicalCitation from '@/components/common/NameologyClassicalCitation';

/** 姓名學外層：依網址模式顯示對應古籍出處，不改姓名學運算。 */
export default function NameologyLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <NameologyClassicalCitation />
      {children}
    </>
  );
}
