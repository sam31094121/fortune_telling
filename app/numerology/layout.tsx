import type { ReactNode } from 'react';
import BirthdayMagicSquareShell from '@/components/numerology/BirthdayMagicSquareShell';

/** 數字論好壞卡片：原本頁面內容不動，只在外框加上【我的生日數字方陣】入口。 */
export default function NumerologyLayout({ children }: { children: ReactNode }) {
  return <BirthdayMagicSquareShell>{children}</BirthdayMagicSquareShell>;
}