'use client';

import { useState } from 'react';
import { useInterfaceLanguage } from '@/components/InterfaceLanguage';
import type { InterfaceLanguage } from '@/lib/interface-languages';
import {
  classicalCitationFor,
  type ClassicalPageId,
} from '@/lib/classical-page-citations';
import styles from './ClassicalPageCitation.module.css';

const COPY: Record<InterfaceLanguage, {
  badge: string;
  open: string;
  close: string;
  era: string;
  chapter: string;
  edition: string;
  locator: string;
  source: string;
}> = {
  'zh-Hant': {
    badge: '古籍來源',
    open: '展開出處',
    close: '收合出處',
    era: '朝代／作者',
    chapter: '卷／篇名',
    edition: '版本',
    locator: '公開文獻',
    source: '開啟公開文獻',
  },
  'zh-Hans': {
    badge: '古籍来源',
    open: '展开出处',
    close: '收起出处',
    era: '朝代／作者',
    chapter: '卷／篇名',
    edition: '版本',
    locator: '公开文献',
    source: '打开公开文献',
  },
  en: {
    badge: 'Classical sources',
    open: 'Show sources',
    close: 'Hide sources',
    era: 'Era / author',
    chapter: 'Chapter',
    edition: 'Edition',
    locator: 'Public text',
    source: 'Open public text',
  },
  ja: {
    badge: '古籍出典',
    open: '出典を開く',
    close: '出典を閉じる',
    era: '時代／著者',
    chapter: '巻／篇名',
    edition: '版本',
    locator: '公開文献',
    source: '公開文献を開く',
  },
  ko: {
    badge: '고전원전',
    open: '출처 펼치기',
    close: '출처 접기',
    era: '시대／저자',
    chapter: '권／편명',
    edition: '판본',
    locator: '공개 문헌',
    source: '공개 문헌 열기',
  },
};

/** 各頁外層古籍出處：只照印來源表，不運算、不補頁碼。 */
export default function ClassicalPageCitation({ pageId, placement = 'top' }: { pageId: ClassicalPageId; placement?: 'top' | 'footer' }) {
  const { language } = useInterfaceLanguage();
  const copy = COPY[language] ?? COPY['zh-Hant'];
  const citation = classicalCitationFor(pageId);
  const [open, setOpen] = useState(false);

  return (
    <div className={placement === 'footer' ? [styles.wrap, styles.footer].join(' ') : styles.wrap} data-classical-citation={pageId} data-citation-placement={placement}>
      <details
        className={styles.card}
        open={open}
        onToggle={(event) => setOpen(event.currentTarget.open)}
      >
        <summary className={styles.summary}>
          <span className={styles.badge}>{copy.badge}</span>
          <span className={styles.meta}>{citation.heading}</span>
          <span className={styles.action}>{open ? copy.close : copy.open}</span>
        </summary>
        <div className={styles.body}>
          {citation.honesty ? <p className={styles.honesty}>{citation.honesty}</p> : null}
          {citation.entries.map((entry) => (
            <article key={entry.id} className={styles.entry}>
              <p className={styles.entryTitle}>{entry.title}</p>
              <p className={styles.line}><span className={styles.label}>{copy.era}</span>{entry.eraAuthor}</p>
              <p className={styles.line}><span className={styles.label}>{copy.chapter}</span>{entry.chapter}</p>
              <p className={styles.line}><span className={styles.label}>{copy.edition}</span>{entry.edition}</p>
              <p className={styles.line}><span className={styles.label}>{copy.locator}</span>{entry.locatorName}</p>
              {entry.note ? <p className={styles.note}>{entry.note}</p> : null}
              <a href={entry.url} target="_blank" rel="noreferrer" className={styles.link}>{copy.source}</a>
            </article>
          ))}
        </div>
      </details>
    </div>
  );
}
