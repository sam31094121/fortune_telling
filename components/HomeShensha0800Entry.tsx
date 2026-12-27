import styles from './HomeShensha0800Entry.module.css';

/** 主站首頁最上方：一鍵進入 0800 盾牌｜紫微八字神煞。用一般連結，返回鍵可回到首頁。 */
export default function HomeShensha0800Entry() {
  return (
    // 業主要求用一般連結，確保乾淨載入專屬頁，返回鍵可回到主站首頁。
    <a
      href="/ziwei-bazi-shensha"
      className={styles.entry}
      data-home-0800-entry
      aria-label="0800 盾牌｜紫微八字神煞"
    >
      <img
        className={styles.shield}
        src="/pwa/shensha-0800-192.png"
        alt=""
        width={40}
        height={40}
        draggable={false}
      />
      <span className={styles.label}>0800 盾牌｜紫微八字神煞</span>
    </a>
  );
}
