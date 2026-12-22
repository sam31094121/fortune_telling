import type { Metadata } from 'next';
import type { ReactNode } from 'react';

const title = '08000 命運情報局｜零八靈靈命運情報局・紫微八字神煞・命理・八字・紫微・生肖';
const description =
  '08000 命運情報局（零八靈靈命運情報局）：紫微八字神煞免費生辰排盤。輸入一份出生資料，查看八字命盤、紫微斗數與八字神煞，融會命理、命運與生肖。免密碼直接開啟。';

/** 「紫微八字神煞」獨立卡片頁：只放這張盾牌卡，搜尋引擎可直接收錄。 */
export const metadata: Metadata = {
  title,
  description,
  keywords: ['08000', '命運情報局', '零八靈靈命運情報局', '紫微八字神煞', '命理', '命運', '八字', '紫微', '生肖', '紫微斗數', '八字神煞', '生辰排盤'],
  alternates: { canonical: '/ziwei-bazi-shensha' },
  robots: { index: true, follow: true },
  openGraph: {
    title,
    description,
    url: '/ziwei-bazi-shensha',
    type: 'website',
    locale: 'zh_TW',
  },
};

export default function ZiweiBaziShenshaLayout({ children }: { children: ReactNode }) {
  return children;
}
