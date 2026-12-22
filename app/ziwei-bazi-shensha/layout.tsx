import type { Metadata } from 'next';
import type { ReactNode } from 'react';

const title = '0800 命運情報局｜零八靈靈命運情報局・紫微八字神煞・命理・八字・紫微・生肖';
const description =
  '0800 命運情報局（零八靈靈命運情報局）：紫微八字神煞免費生辰排盤。輸入一份出生資料，查看八字命盤、紫微斗數與八字神煞，融會命理、命運與生肖。免密碼直接開啟。';
const shareTitle = '0800 零八靈靈命運情報局｜紫微八字神煞';
/** 分享預覽大圖：1:1 正方形，深藍紫星空＋置中放大的 0800 金色盾牌＋下方一行「0800 紫微八字神煞」，1080×1080。 */
const shareImage = {
  url: '/images/og-0800-ziwei-bazi-shensha.jpg',
  width: 1280,
  height: 1280,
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
  // 專屬桌面捷徑：親友可把這一頁加到電腦或手機桌面，圖示是 0800 盾牌。
  manifest: '/manifest-ziwei-bazi-shensha.webmanifest',
  icons: { icon: '/pwa/shensha-0800-192.png', apple: '/pwa/shensha-0800-192.png' },
  appleWebApp: { capable: true, title: '紫微八字', statusBarStyle: 'black-translucent' },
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
  return (
    <>
      {/* 全站 app/manifest.ts 會輸出 /manifest.webmanifest，瀏覽器只認第一個 manifest，所以在這裡先放這一頁專屬的 0800 盾牌 manifest。 */}
      <link rel="manifest" href="/manifest-ziwei-bazi-shensha.webmanifest" />
      {children}
    </>
  );
}
