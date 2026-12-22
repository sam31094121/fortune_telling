import type { Metadata } from 'next';
import type { ReactNode } from 'react';

const title = '0800 命運情報局｜零八靈靈命運情報局・紫微八字神煞・命理・八字・紫微・生肖';
const description =
  '0800 命運情報局（零八靈靈命運情報局）：紫微八字神煞免費生辰排盤。輸入一份出生資料，查看八字命盤、紫微斗數與八字神煞，融會命理、命運與生肖。免密碼直接開啟。';
const shareTitle = '0800 零八靈靈命運情報局｜紫微八字神煞';
/** 分享預覽大圖：1:1 正方形，深藍紫星空＋置中放大的 0800 金色盾牌＋下方一行「0800 紫微八字神煞」，1080×1080。 */
const shareImage = {
  url: '/images/og-0800-ziwei-bazi-shensha.jpg',
  width: 1080,
  height: 1080,
  type: 'image/jpeg',
  alt: '0800 零八靈靈命運情報局｜紫微八字神煞・0800 金色盾牌',
};

/** 「紫微八字神煞」獨立卡片頁：只放這張盾牌卡，搜尋引擎可直接收錄。 */
export const metadata: Metadata = {
  title,
  description,
  keywords: ['0800', '命運情報局', '零八靈靈命運情報局', '紫微八字神煞', '命理', '命運', '八字', '紫微', '生肖', '紫微斗數', '八字神煞', '生辰排盤'],
  alternates: { canonical: '/ziwei-bazi-shensha' },
  robots: { index: true, follow: true },
  openGraph: {
    title: shareTitle,
    description,
    url: '/ziwei-bazi-shensha',
    siteName: '0800 零八靈靈命運情報局',
    type: 'website',
    locale: 'zh_TW',
    images: [shareImage],
  },
  twitter: {
    card: 'summary_large_image',
    title: shareTitle,
    description,
    images: [{ url: shareImage.url, alt: shareImage.alt }],
  },
};

export default function ZiweiBaziShenshaLayout({ children }: { children: ReactNode }) {
  return children;
}
