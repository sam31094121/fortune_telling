import type { Metadata } from 'next';
import ZiweiBaziShenshaCard from './ZiweiBaziShenshaCard';

/**
 * 這一頁只能有一個桌面捷徑設定。
 * Next.js 會把全站 app/manifest.ts 的 /manifest.webmanifest 也套到這一層的 layout，
 * 所以 layout 裡寫的專屬設定會被蓋回全站那一份；只有在 page 這一層指定，才會是最後生效的那一份。
 * 以前另外手動加的 <link rel="manifest"> 會讓頁面同時出現兩份設定，瀏覽器因此不提供一鍵安裝。
 */
export const metadata: Metadata = {
  manifest: '/manifest-ziwei-bazi-shensha.webmanifest',
};

export default function ZiweiBaziShenshaPage() {
  return <ZiweiBaziShenshaCard />;
}
