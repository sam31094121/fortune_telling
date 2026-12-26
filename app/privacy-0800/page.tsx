import type { Metadata } from 'next';
import Link from 'next/link';
import styles from './privacy.module.css';

export const metadata: Metadata = {
  title: '隱私說明｜0800 盾牌｜紫微八字神煞',
  description: '0800 盾牌｜紫微八字神煞的隱私說明：免費排盤、免註冊、不蒐集個人身分資料。',
  robots: { index: true, follow: true },
};

export default function Privacy0800Page() {
  return (
    <main className={styles.page} lang="zh-Hant">
      <p className={styles.kicker}>0800 盾牌｜紫微八字神煞</p>
      <h1 className={styles.title}>隱私說明</h1>
      <p className={styles.lead}>
        這份說明寫給使用「0800 盾牌｜紫微八字神煞」的人。我們用白話講清楚：這個工具做什麼、不做什麼，以及你填的資料放在哪裡。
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
        <h2>我們不蒐集個人身分資料</h2>
        <ul>
          <li>不蒐集你的個人身分資料。</li>
          <li>不上傳你的個人身分資料。</li>
          <li>不販售你的個人身分資料。</li>
        </ul>
        <p>
          我們不會向你要電話、住址、證件號碼，也不會把你當成可出售的名單。
        </p>
      </section>

      <section className={styles.card}>
        <h2>出生日期與偏好只留在你自己的手機</h2>
        <p>
          你輸入的出生日期、時辰、性別與使用偏好，只保存在你自己這支手機或這台裝置上，方便下次少填一次。這些資料不會拿去建立會員檔案。
        </p>
        <p>
          若不想再保留，可隨時在瀏覽器或系統設定中清除網站資料。清除後，下次使用時再重新填寫即可。
        </p>
      </section>

      <section className={styles.card}>
        <h2>有問題可以留言</h2>
        <p>
          若對排盤結果或使用方式有疑問，請到「0800 盾牌｜紫微八字神煞」頁面下方留言。留言不用登入，也請不要在留言裡留下電話或其他個人資料。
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
