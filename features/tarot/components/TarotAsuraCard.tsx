import type { TarotAsuraCardView } from '@/features/tarot/types';

function KeepNumbers({ text }: { text: string }) {
  const parts = text.split(/([0-9]+(?:-[0-9]+)*|[A-Za-z][A-Za-z0-9._#-]*)/g);
  return (
    <>
      {parts.map((part, index) =>
        /^[0-9]+(?:-[0-9]+)*$/.test(part) || /^[A-Za-z][A-Za-z0-9._#-]*$/.test(part) ? (
          <span key={`${part}-${index}`} className="tarot-nowrap">
            {part}
          </span>
        ) : (
          <span key={`${part}-${index}`}>{part}</span>
        ),
      )}
    </>
  );
}

/** 塔羅結果頁只照印後端已組好的阿修羅卡，不改寫牌義或古籍原文。 */
export function TarotAsuraCard({ card }: { card: TarotAsuraCardView }) {
  return (
    <article className="tarot-asura-card" data-tarot-asura-card={card.id}>
      <h2 className="tarot-asura-card__title">
        <KeepNumbers text={card.title} />
      </h2>
      <p className="tarot-asura-card__speech">
        <KeepNumbers text={card.speech} />
      </p>
      <section className="tarot-asura-card__source" data-tarot-asura-source="true">
        <p className="tarot-asura-card__source-heading">{card.sourceHeading}</p>
        <p>
          <KeepNumbers text={card.sourceBook} />
        </p>
        <p>
          <KeepNumbers text={card.sourceChapter} />
        </p>
        {card.sourceOriginal ? (
          <p className="tarot-asura-card__original">
            <KeepNumbers text={card.sourceOriginal} />
          </p>
        ) : null}
        {card.sourceEnglish ? (
          <p className="tarot-asura-card__english">
            <KeepNumbers text={card.sourceEnglish} />
          </p>
        ) : null}
        <p>
          {card.sourceUrl ? (
            <a href={card.sourceUrl} target="_blank" rel="noreferrer">
              <KeepNumbers text={card.sourceCitation} />
            </a>
          ) : (
            <KeepNumbers text={card.sourceCitation} />
          )}
        </p>
      </section>
    </article>
  );
}
