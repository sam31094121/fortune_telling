'use client';

/**
 * 鬼魅阿修羅解說卡｜只照印後端組好的 view，不運算、不補句。
 */

import React, { useState } from 'react';
import {
  ASURA_EXPLAIN_NO_CLASSIC,
  ASURA_EXPLAIN_OPENING,
  ASURA_EXPLAIN_SOURCE_HEADING,
  ASURA_EXPLAIN_UNAVAILABLE,
  ASURA_EXPLAIN_WESTERN_LABEL,
  type AsuraExplainCardView,
  type AsuraExplainResolvedSource,
} from '@/lib/asura-explain/types';
import {
  displaySegmentsForExactQuote,
  displaySegmentsForQuote,
} from '@/lib/asura-explain/quote-display-segments';
import styles from './AsuraExplainCard.module.css';

const ELEMENT_SET = new Set(['金', '木', '水', '火', '土']);

function ElementText({ text }: { text: string }) {
  const nodes: Array<string | { element: string; key: string }> = [];
  let buffer = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ELEMENT_SET.has(ch)) {
      if (buffer) {
        nodes.push(buffer);
        buffer = '';
      }
      nodes.push({ element: ch, key: `${ch}-${i}` });
    } else {
      buffer += ch;
    }
  }
  if (buffer) nodes.push(buffer);

  return (
    <>
      {nodes.map((node, idx) =>
        typeof node === 'string' ? (
          <span key={`t-${idx}`}>{node}</span>
        ) : (
          <span key={node.key} data-element-label={node.element} className={styles.element}>
            {node.element}
          </span>
        ),
      )}
    </>
  );
}

function QuoteText({
  text,
  sourceId,
}: {
  text: string;
  sourceId?: string;
}) {
  const segments =
    (sourceId ? displaySegmentsForQuote(sourceId, text) : null) ?? displaySegmentsForExactQuote(text);
  if (!segments) return <ElementText text={text} />;

  return (
    <>
      {segments.map((segment, idx) => (
        <React.Fragment key={`${segment}-${idx}`}>
          {idx > 0 ? <wbr /> : null}
          <span className={styles.quoteSegment} data-quote-segment="">
            <ElementText text={segment} />
          </span>
        </React.Fragment>
      ))}
    </>
  );
}

function SourceItem({ source }: { source: AsuraExplainResolvedSource }) {
  return (
    <article className={styles.sourceItem} data-tradition={source.tradition}>
      {source.tradition === 'western-classic' ? (
        <p className={styles.westernLabel}>{ASURA_EXPLAIN_WESTERN_LABEL}</p>
      ) : null}
      <p className={styles.sourceTitle}>
        <ElementText text={source.title} />
      </p>
      <p className={styles.sourceLine}>
        <ElementText text={source.chapter} />
      </p>
      <blockquote className={styles.quote}>
        <QuoteText text={source.quote} sourceId={source.id} />
      </blockquote>
      <p className={styles.sourceLine}>
        <ElementText text={source.edition} />
      </p>
      <a className={styles.sourceLink} href={source.url} target="_blank" rel="noopener noreferrer">
        {source.url}
      </a>
    </article>
  );
}

export default function AsuraExplainCard({ view }: { view: AsuraExplainCardView }) {
  const [open, setOpen] = useState(false);

  if (view.status !== 'ready') {
    const message =
      view.message === ASURA_EXPLAIN_UNAVAILABLE ? ASURA_EXPLAIN_UNAVAILABLE : ASURA_EXPLAIN_NO_CLASSIC;
    return (
      <article className={styles.card} data-asura-explain="blocked">
        <p className={styles.blocked}>{message}</p>
      </article>
    );
  }

  return (
    <article className={styles.card} data-asura-explain="ready">
      <p className={styles.firstLine}>
        {view.firstLine.startsWith(ASURA_EXPLAIN_OPENING) ? (
          <>
            <ElementText text={ASURA_EXPLAIN_OPENING} />
            <QuoteText text={view.conclusion} sourceId={view.sources[0]?.id} />
          </>
        ) : (
          <ElementText text={view.firstLine} />
        )}
      </p>
      {view.body.map((line, idx) => (
        <p key={`body-${idx}`} className={styles.bodyLine}>
          <QuoteText text={line} />
        </p>
      ))}
      {view.honesty ? (
        <p className={styles.honesty}>
          <ElementText text={view.honesty} />
        </p>
      ) : null}
      <section className={styles.sources} data-asura-explain-sources="">
        <div className={styles.sourceHead}>
          <h2 className={styles.sourceHeading}>{view.sourceHeading || ASURA_EXPLAIN_SOURCE_HEADING}</h2>
          <button
            type="button"
            className={styles.toggle}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? '收合來源' : '展開來源'}
          </button>
        </div>
        <div className={open ? `${styles.sourceBody} ${styles.sourceBodyOpen}` : styles.sourceBody}>
          {view.sources.map((source) => (
            <SourceItem key={`${source.id}-${source.quote}`} source={source} />
          ))}
        </div>
      </section>
    </article>
  );
}
