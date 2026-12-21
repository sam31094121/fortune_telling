'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useInterfaceLanguage } from '@/components/InterfaceLanguage';
import type { InterfaceLanguage } from '@/lib/interface-languages';
import styles from './ClassicalSourceCitation.module.css';

type CitationPassage = {
  id: string;
  label: string;
  volume: string | null;
  url: string;
  zhengyiUrl: string | null;
  經: string;
  注: string | null;
  疏: string;
  缺欄: string[];
  原因: string | null;
};

type CitationView = {
  status: 'READY' | 'UNAVAILABLE';
  title: string;
  edition: string;
  expected: number;
  present: number;
  missingZhuCount: number;
  historyHref: string;
  unavailable: string | null;
  passages: CitationPassage[];
};

const COPY: Record<InterfaceLanguage, {
  badge: string;
  open: string;
  close: string;
  edition: string;
  coverage: string;
  missingZhu: string;
  history: string;
  result: string;
  jing: string;
  zhu: string;
  shu: string;
  source: string;
  zhengyi: string;
  unavailable: string;
}> = {
  'zh-Hant': {
    badge: '古籍出處可查',
    open: '展開出處',
    close: '收合出處',
    edition: '底本',
    coverage: '已收錄',
    missingZhu: '原刻未見王注',
    history: '易經真實完整歷史故事',
    result: '本次取辭出處',
    jing: '經',
    zhu: '注',
    shu: '疏',
    source: '四庫全書本原頁',
    zhengyi: '周易正義固定版本',
    unavailable: '暫時無法取得',
  },
  'zh-Hans': {
    badge: '古籍出处可查',
    open: '展开出处',
    close: '收起出处',
    edition: '底本',
    coverage: '已收录',
    missingZhu: '原刻未见王注',
    history: '易经真实完整历史故事',
    result: '本次取辞出处',
    jing: '经',
    zhu: '注',
    shu: '疏',
    source: '四库全书本原页',
    zhengyi: '周易正义固定版本',
    unavailable: '暂时无法取得',
  },
  en: {
    badge: 'Classical source available',
    open: 'Show source',
    close: 'Hide source',
    edition: 'Edition',
    coverage: 'Recorded passages',
    missingZhu: 'Wang Bi note absent in this edition',
    history: 'Full verified history of the I Ching',
    result: 'Sources for this reading',
    jing: 'Text',
    zhu: 'Note',
    shu: 'Commentary',
    source: 'Siku Quanshu page',
    zhengyi: 'Zhouyi Zhengyi fixed edition',
    unavailable: 'Unavailable for now',
  },
  ja: {
    badge: '古典の出典を確認できます',
    open: '出典を開く',
    close: '出典を閉じる',
    edition: '底本',
    coverage: '収録段数',
    missingZhu: '原刻に王注なし',
    history: '易経の検証済み通史',
    result: '今回の出典',
    jing: '経',
    zhu: '注',
    shu: '疏',
    source: '四庫全書本の原頁',
    zhengyi: '周易正義の固定版',
    unavailable: '現在取得できません',
  },
  ko: {
    badge: '고전 출처를 확인할 수 있습니다',
    open: '출처 펼치기',
    close: '출처 접기',
    edition: '저본',
    coverage: '수록 단락',
    missingZhu: '원각에 왕필 주 없음',
    history: '주역의 검증된 역사',
    result: '이번 풀이의 출처',
    jing: '경',
    zhu: '주',
    shu: '소',
    source: '사고전서본 원문 페이지',
    zhengyi: '주역정의 고정판',
    unavailable: '지금은 가져올 수 없습니다',
  },
};

function collectClassicIds(): string[] {
  if (typeof document === 'undefined') return [];
  return [...document.querySelectorAll('[id^="classic-"]')]
    .map((node) => node.id.slice('classic-'.length))
    .filter(Boolean);
}

/** 易經結果頁外層出典：只照印後端欄位，不改 DaishiCard。 */
export default function ClassicalSourceCitation() {
  const { language } = useInterfaceLanguage();
  const copy = COPY[language] ?? COPY['zh-Hant'];
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const [view, setView] = useState<CitationView | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const sync = () => {
      const next = collectClassicIds();
      setIds((previous) => previous.join(',') === next.join(',') ? previous : next);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const control = new AbortController();
    const query = ids.length ? `?ids=${encodeURIComponent(ids.join(','))}` : '';
    setFailed(false);
    fetch(`/api/iching-classical-citation${query}`, { cache: 'no-store', signal: control.signal })
      .then(async (response) => {
        const data = await response.json() as CitationView;
        if (!response.ok || data.status !== 'READY') {
          setView(data);
          setFailed(true);
          return;
        }
        setView(data);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === 'AbortError') return;
        setFailed(true);
        setView(null);
      });
    return () => control.abort();
  }, [ids]);

  const unavailable = failed || view?.status !== 'READY';
  const passages = view?.passages ?? [];
  const summary = useMemo(() => {
    if (!view || view.status !== 'READY') return copy.unavailable;
    return `${view.title} · ${view.present}/${view.expected}`;
  }, [copy.unavailable, view]);

  return (
    <div className="bg-[#080a10] px-4 pt-2 sm:px-6">
      <div className="mx-auto w-full max-w-3xl">
        <details className={styles.card} open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
          <summary className={styles.summary}>
            <span className={styles.badge}>{copy.badge}</span>
            <span className={styles.meta}>{unavailable ? copy.unavailable : summary}</span>
            <span className={styles.action}>{open ? copy.close : copy.open}</span>
          </summary>
          {unavailable ? (
            <p className={styles.status} role="status">{view?.unavailable || copy.unavailable}</p>
          ) : view ? (
            <div className={styles.body}>
              <p className={styles.line}><span>{copy.edition}</span>{view.edition}</p>
              <p className={styles.line}><span>{copy.coverage}</span>{view.present}／{view.expected}</p>
              {view.missingZhuCount > 0 && (
                <p className={styles.line}><span>{copy.missingZhu}</span>{view.missingZhuCount}</p>
              )}
              <Link href={view.historyHref} className={styles.link}>{copy.history}</Link>
              {passages.length > 0 && (
                <div className={styles.passages} aria-label={copy.result}>
                  <p className={styles.resultTitle}>{copy.result}</p>
                  {passages.map((passage) => (
                    <article key={passage.id} className={styles.passage}>
                      <p className={styles.passageHead}>
                        <strong>{passage.label}</strong>
                        {passage.volume ? <span>{passage.volume}</span> : null}
                      </p>
                      <p className={styles.quote}><span>{copy.jing}</span>{passage.經}</p>
                      {passage.注 ? (
                        <p className={styles.quote}><span>{copy.zhu}</span>{passage.注}</p>
                      ) : (
                        <p className={styles.missing}>
                          {passage.缺欄.includes('注') ? copy.missingZhu : copy.unavailable}
                          {passage.原因 ? ` · ${passage.原因}` : ''}
                        </p>
                      )}
                      <details className={styles.shu}>
                        <summary>{copy.shu}</summary>
                        <p>{passage.疏}</p>
                      </details>
                      <a href={passage.url} target="_blank" rel="noreferrer" className={styles.link}>{copy.source}</a>
                      {passage.zhengyiUrl ? (
                        <a href={passage.zhengyiUrl} target="_blank" rel="noreferrer" className={styles.link}>{copy.zhengyi}</a>
                      ) : null}
                    </article>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className={styles.status} role="status">{copy.unavailable}</p>
          )}
        </details>
      </div>
    </div>
  );
}
