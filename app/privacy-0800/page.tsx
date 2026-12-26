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
      <p className={styles.lead}>
        這份說明寫給使用「0800 盾牌｜紫微八字神煞」的人。我們用白話講清楚：這個工具做什麼、你填的資料會去哪裡，以及哪些設定只留在你自己的手機。
      </p>

      <section className={styles.card}>
        <h2>這個工具做什麼</h2>
        <p>
          本工具只提供免費的生辰排盤，以及命理參考說明。排出來的內容僅供自我參考，不是醫療、法律或投資建議。
        </p>
      </section>

      <section className={styles.card}>
        <h2>不用註冊，也不用登入</h2>
        <p>
          使用本工具不必註冊帳號，也不必登入。打開頁面、填寫出生資料，就可以看排盤結果。
        </p>
      </section>

      <section className={styles.card}>
        <h2>為了幫你即時算出命盤</h2>
        <p>
          你輸入的出生日期、時間與性別，會透過加密連線送到我們的伺服器即時計算，算完就回傳給你看。
        </p>
        <ul>
          <li>不存進資料庫。</li>
          <li>不保留你的生辰與連線位址紀錄。</li>
          <li>不用於廣告。</li>
          <li>不賣資料。</li>
          <li>不分享給第三方。</li>
        </ul>
      </section>

      <section className={styles.card}>
        <h2>本機方便設定</h2>
        <p>
          你在手機上選擇的「我自己」常用資料、字體大小或語言設定，只保存在你自己的手機裡。若不想再保留，隨時可以在手機瀏覽器設定中清除。
        </p>
      </section>

      <section className={styles.card}>
        <h2>有問題可以留言</h2>
        <p>
          若對排盤結果或使用方式有疑問，請到「0800 盾牌｜紫微八字神煞」頁面下方留言。只有你自己主動送出的留言內容才會顯示在留言區。留言不用登入，也請不要在留言裡留下電話或其他個人資料。
        </p>
        <p>
          <Link className={styles.link} href="/ziwei-bazi-shensha">前往紫微八字神煞頁留言</Link>
        </p>
      </section>

      <p className={styles.back}>
        <Link className={styles.link} href="/">返回主站首頁</Link>
      </p>
    </main>
  );
}
