'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import styles from './YijingHistoryReader.module.css';

type EvidenceCode = 'A' | 'B' | 'C' | 'D';

type HistoryNode = {
  id: string;
  title: string;
  period: string;
  evidence: EvidenceCode[];
  background: string;
  event: string;
  choice: string;
  outcome: string;
  caution: string;
  sourceIds: string[];
  v11Note?: string;
};

type HistoryVolume = {
  id: string;
  heading: string;
  era: string;
  intro: string;
  nodes: HistoryNode[];
};

type HistorySource = {
  id: string;
  title: string;
  site: string;
  href: string;
  date?: string;
};

export type YijingHistoryStory = {
  meta: {
    title: string;
    shortTitle: string;
    version: string;
    edition: string;
    summary: string;
    principles: string[];
    evidenceGuideIntro: string;
    evidenceGuideCaption: string;
    prologue: { id: string; heading: string; paragraphs: string[] };
    counts: { volumes: number; nodes: number; sources: number; timeSpan: string };
    sourceTableCaption: string;
    remindersLead: string;
    remindersIntro: string;
  };
  evidenceMeta: Record<EvidenceCode, { code: string; short: string; label: string; plain: string }>;
  volumes: HistoryVolume[];
  sources: HistorySource[];
  reminders: string[];
};

export default function YijingHistoryReader({ story }: { story: YijingHistoryStory }) {
  const chapters = useMemo(() => {
    const items = [
      { id: 'guide', label: '證據說明' },
      { id: story.meta.prologue.id, label: '序章' },
      ...story.volumes.map((volume) => ({ id: volume.id, label: volume.heading.replace(/^第/, '') })),
      { id: 'sources', label: '查證來源' },
      { id: 'reminders', label: '讀完記住' },
    ];
    return items;
  }, [story]);
  const [active, setActive] = useState(chapters[0]?.id ?? 'guide');
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 480);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function jump(id: string) {
    if (id !== 'history-toc') setActive(id);
    const node = document.getElementById(id);
    node?.scrollIntoView({ block: 'start' });
    history.replaceState(history.state, '', `#${id}`);
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.hero}>
          <p className={styles.kicker}>太極命理・天宿命理</p>
          <h1 className={styles.title}>{story.meta.shortTitle}</h1>
          <p className={styles.edition}>{story.meta.version}｜{story.meta.edition}</p>
          <p className={styles.summary}>{story.meta.summary}</p>
          <div className={styles.heroActions}>
            <Link href="/numerology" className={styles.backLink}>返回易經八卦</Link>
            <a href="#guide" className={styles.ghostLink} onClick={(event) => { event.preventDefault(); jump('guide'); }}>從證據說明開始</a>
          </div>
        </header>

        <nav id="history-toc" className={styles.toc} aria-label="章節導覽">
          <label className={styles.tocLabel} htmlFor="history-chapter">章節</label>
          <select
            id="history-chapter"
            className={styles.tocSelect}
            value={active}
            onChange={(event) => jump(event.target.value)}
          >
            {chapters.map((chapter) => (
              <option key={chapter.id} value={chapter.id}>{chapter.label}</option>
            ))}
          </select>
          <div className={styles.tocChips}>
            {chapters.map((chapter) => (
              <button
                key={chapter.id}
                type="button"
                className={styles.chip}
                data-active={active === chapter.id}
                onClick={() => jump(chapter.id)}
              >
                {chapter.label}
              </button>
            ))}
          </div>
          {showTop ? (
            <button type="button" className={styles.floatToc} onClick={() => jump('history-toc')}>
              回到章節選單
            </button>
          ) : null}
        </nav>

        <section id="guide" className={styles.section}>
          <h2>先看懂：A／B／C／D 四級證據</h2>
          <p>{story.meta.evidenceGuideIntro}</p>
          <p className={styles.caption}>{story.meta.evidenceGuideCaption}</p>
          <ul className={styles.principles}>
            {story.meta.principles.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <div className={styles.evidenceGrid}>
            {(['A', 'B', 'C', 'D'] as EvidenceCode[]).map((code) => (
              <article key={code} className={styles.evidenceCard} data-code={code}>
                <h3>{story.evidenceMeta[code].label}</h3>
                <p>{story.evidenceMeta[code].plain}</p>
              </article>
            ))}
          </div>
          <dl className={styles.counts}>
            <div><dt>全史卷數</dt><dd>{story.meta.counts.volumes}</dd></div>
            <div><dt>歷史節點</dt><dd>{story.meta.counts.nodes}</dd></div>
            <div><dt>時間跨度</dt><dd>{story.meta.counts.timeSpan}</dd></div>
            <div><dt>查證來源</dt><dd>{story.meta.counts.sources}</dd></div>
          </dl>
        </section>

        <section id={story.meta.prologue.id} className={styles.section}>
          <h2>{story.meta.prologue.heading}</h2>
          {story.meta.prologue.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </section>

        {story.volumes.map((volume) => (
          <section key={volume.id} id={volume.id} className={styles.section}>
            <p className={styles.era}>{volume.era}</p>
            <h2>{volume.heading}</h2>
            <p>{volume.intro}</p>
            {volume.nodes.map((node) => (
              <article key={node.id} id={node.id} className={styles.node}>
                <p className={styles.nodeId}>{node.id}</p>
                <h3>{node.title}</h3>
                <p className={styles.period}>{node.period}</p>
                <p className={styles.badges}>
                  {node.evidence.map((code) => (
                    <span key={code} data-code={code}>{story.evidenceMeta[code].short}</span>
                  ))}
                </p>
                <p><strong>時代背景：</strong>{node.background}</p>
                <p><strong>發生了什麼：</strong>{node.event}</p>
                <p><strong>人物與選擇：</strong>{node.choice}</p>
                <p><strong>帶來什麼改變：</strong>{node.outcome}</p>
                <p className={styles.caution}><strong>學界提醒：</strong>{node.caution}</p>
                {node.v11Note ? <p className={styles.note}>{node.v11Note}</p> : null}
                <p className={styles.sourceLine}>
                  查證出處：
                  {node.sourceIds.map((id) => {
                    const source = story.sources.find((item) => item.id === id);
                    return source ? (
                      <a key={id} href={source.href} target="_blank" rel="noreferrer">{source.title}</a>
                    ) : <span key={id}>{id}</span>;
                  })}
                </p>
              </article>
            ))}
          </section>
        ))}

        <section id="sources" className={styles.section}>
          <h2>查證來源</h2>
          <p className={styles.caption}>{story.meta.sourceTableCaption}</p>
          <ol className={styles.sourceList}>
            {story.sources.map((source) => (
              <li key={source.id}>
                <a href={source.href} target="_blank" rel="noreferrer">{source.title}</a>
                <span>{source.site}{source.date ? `｜${source.date}` : ''}</span>
              </li>
            ))}
          </ol>
        </section>

        <section id="reminders" className={styles.section}>
          <h2>{story.meta.remindersLead}</h2>
          <p>{story.meta.remindersIntro}</p>
          <ol className={styles.reminders}>
            {story.reminders.map((item) => <li key={item}>{item}</li>)}
          </ol>
          <Link href="/numerology" className={styles.backLink}>讀完回到易經八卦</Link>
        </section>
      </div>
    </main>
  );
}
