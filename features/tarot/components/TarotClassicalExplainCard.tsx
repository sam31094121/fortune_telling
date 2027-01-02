'use client';

import { useState } from 'react';
import {
  ASURA_EXPLAIN_NO_CLASSIC,
  ASURA_EXPLAIN_SOURCE_HEADING,
  ASURA_EXPLAIN_UNAVAILABLE,
  type AsuraExplainCardView,
  type AsuraExplainResolvedSource,
} from '@/lib/asura-explain/types';
import { TarotKeepWrap } from '@/features/tarot/components/TarotKeepWrap';

const SOURCE_LINK_LABEL = '維基文庫《周易注疏》';

function ChapterLine({ chapter }: { chapter: string }) {
  const match = chapter.match(/^(.*)（段號 ([0-9]+-[0-9]+)）$/);
  if (!match) {
    return (
      <p className="tarot-classical-card__line">
        <TarotKeepWrap text={chapter} />
      </p>
    );
  }
  return (
    <p className="tarot-classical-card__line">
      <TarotKeepWrap text={match[1]} />
      <span className="tarot-classical-card__passage-id tarot-nowrap">
        （段號 {match[2]}）
      </span>
    </p>
  );
}

function SourceItem({
  source,
  hideQuote,
}: {
  source: AsuraExplainResolvedSource;
  hideQuote: boolean;
}) {
  return (
    <article className="tarot-classical-card__source-item">
      <p className="tarot-classical-card__source-title">
        <TarotKeepWrap text={source.title} />
      </p>
      <ChapterLine chapter={source.chapter} />
      {hideQuote ? null : (
        <blockquote className="tarot-classical-card__quote">
          <TarotKeepWrap text={source.quote} />
        </blockquote>
      )}
      <p className="tarot-classical-card__line">
        <TarotKeepWrap text={source.edition} />
      </p>
      <a
        className="tarot-classical-card__link"
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
      >
        {SOURCE_LINK_LABEL}
      </a>
    </article>
  );
}

/** 塔羅易經卡：只照印後端共用卡資料，不改寫原文，也不另寫白話。 */
export function TarotClassicalExplainCard({ view }: { view: AsuraExplainCardView }) {
  const [open, setOpen] = useState(false);

  if (view.status !== 'ready') {
    const message =
      view.message === ASURA_EXPLAIN_UNAVAILABLE ? ASURA_EXPLAIN_UNAVAILABLE : ASURA_EXPLAIN_NO_CLASSIC;
    return (
      <article className="tarot-classical-card" data-asura-explain="blocked" data-tarot-classical-card="">
        <p className="tarot-classical-card__blocked">{message}</p>
      </article>
    );
  }

  return (
    <article className="tarot-classical-card" data-asura-explain="ready" data-tarot-classical-card="">
      <p className="tarot-classical-card__first">
        <TarotKeepWrap text={view.firstLine} />
      </p>
      {view.body.map((line, index) => (
        <p key={`body-${index}`} className="tarot-classical-card__line">
          <TarotKeepWrap text={line} />
        </p>
      ))}
      <section className="tarot-classical-card__sources" data-asura-explain-sources="">
        <div className="tarot-classical-card__source-head">
          <h2 className="tarot-classical-card__source-heading">{view.sourceHeading || ASURA_EXPLAIN_SOURCE_HEADING}</h2>
          <button
            type="button"
            className="tarot-classical-card__toggle"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? '收合來源' : '展開來源'}
          </button>
        </div>
        <div className={open ? 'tarot-classical-card__source-body tarot-classical-card__source-body--open' : 'tarot-classical-card__source-body'}>
          {view.sources.map((source) => (
            <SourceItem
              key={`${source.id}-${source.quote}`}
              source={source}
              hideQuote={source.quote === view.conclusion}
            />
          ))}
        </div>
      </section>
    </article>
  );
}
