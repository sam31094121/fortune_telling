/**
 * 權威古籍來源摺疊區塊（三頁共用：/ghost-asura、/star-beasts、/3D）
 *
 * - 原生 <details>/<summary>：不需 JavaScript，預設收合，不擋遊戲或 3D 畫面。
 * - 每筆只列已逐字核對原典的內容（CBETA 大正藏、維基文庫）；不寫未查證的頁碼。
 * - 放在頁尾一般文件流中，不做 fixed／sticky，不影響原本版面與順暢度。
 */

import styles from './ClassicalTextCitation.module.css';

export type ClassicalCitationEntry = {
  /** 書名，例如《禮記》 */
  book: string;
  /** 朝代／作者（或譯者） */
  era: string;
  /** 確切篇名（含卷次） */
  chapter: string;
  /** 可查證原典文句（逐字照錄） */
  quote: string;
  /** 本站對應說明 */
  note: string;
  /** 原典線上查閱連結 */
  href: string;
  /** 連結說明 */
  hrefLabel: string;
};

type Props = {
  entries: readonly ClassicalCitationEntry[];
  intro?: string;
  /** 依頁面底色微調外框 */
  tone?: 'asura' | 'beasts' | 'taiji';
};

export default function ClassicalTextCitation({ entries, intro, tone = 'beasts' }: Props) {
  return (
    <footer className={`${styles.wrap} ${styles[tone]}`} data-classical-citation={tone}>
      <details className={styles.details}>
        <summary className={styles.summary}>
          <span className={styles.summaryText}>
            <span className={styles.badge} aria-hidden="true">典</span>
            古籍來源（{`${entries.length}`} 筆，點開查閱）
          </span>
          <span className={styles.chevron} aria-hidden="true">▾</span>
        </summary>
        <div className={styles.body}>
          {intro ? <p className={styles.intro}>{intro}</p> : null}
          <ol className={styles.list}>
            {entries.map((entry) => (
              <li key={`${entry.book}-${entry.chapter}`} className={styles.item}>
                <p className={styles.book}>
                  {entry.book}
                  <span className={styles.chapter}>{entry.chapter}</span>
                </p>
                <p className={styles.era}>{entry.era}</p>
                <blockquote className={styles.quote}>「{entry.quote}」</blockquote>
                <p className={styles.note}>
                  <span className={styles.noteLabel}>本站對應：</span>
                  {entry.note}
                </p>
                <a className={styles.link} href={entry.href} target="_blank" rel="noopener noreferrer">
                  {entry.hrefLabel} ↗
                </a>
              </li>
            ))}
          </ol>
        </div>
      </details>
    </footer>
  );
}
