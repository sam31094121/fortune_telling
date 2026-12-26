import type { Metadata } from 'next';
import Link from 'next/link';
import styles from './privacy.module.css';

export const metadata: Metadata = {
  title: '隱私說明｜0800 盾牌｜紫微八字神煞',
  description: '0800 盾牌｜紫微八字神煞的隱私說明：免費排盤、免註冊，生辰只用來即時算出命盤。',
  robots: { index: true, follow: true },
};

export default function Privacy0800Page() {
  return (
    <main className={styles.page} lang="zh-Hant">
      <p className={styles.kicker}>0800 盾牌｜紫微八字神煞</p>
      <h1 className={styles.title}>隱私說明</h1>
      <section className={styles.card}>
        <ol className={styles.points}>
          <li>
            <strong>免費排盤、免註冊登入</strong>
            <span>只做生辰排盤與命理參考。</span>
          </li>
          <li>
            <strong>即時計算、不留個資</strong>
            <span>出生日期、時間與性別透過加密連線送到伺服器即時計算，算完即回傳，不存進資料庫、不保留生辰與連線位址紀錄。</span>
          </li>
          <li>
            <strong>不賣、不廣告、不外流</strong>
            <span>不販售資料、不用於廣告、不分享給第三方。</span>
          </li>
          <li>
            <strong>手機設定與留言</strong>
            <span>常用設定只存在你自己的手機（可於瀏覽器清除）；只有你主動送出的留言會顯示在留言區。</span>
          </li>
        </ol>
      </section>
      <p className={styles.back}>
        <Link className={styles.link} href="/ziwei-bazi-shensha">前往留言</Link>
        <span aria-hidden="true">　</span>
        <Link className={styles.link} href="/">返回首頁</Link>
      </p>
    </main>
  );
}
