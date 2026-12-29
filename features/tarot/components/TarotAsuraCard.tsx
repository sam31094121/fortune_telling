import type { TarotAsuraCardView } from '@/features/tarot/types';

/** 塔羅結果頁只照印後端已組好的阿修羅卡，不改寫牌義或古籍原文。 */
export function TarotAsuraCard({ card }: { card: TarotAsuraCardView }) {
  return (
    <article className="tarot-asura-card" data-tarot-asura-card={card.id}>
      <h2 className="tarot-asura-card__title">{card.title}</h2>
      <p className="tarot-asura-card__speech">{card.speech}</p>
      <section className="tarot-asura-card__source" data-tarot-asura-source="true">
        <p className="tarot-asura-card__source-heading">{card.sourceHeading}</p>
        <p>{card.sourceBook}</p>
        <p>{card.sourceChapter}</p>
        {card.sourceOriginal ? <p className="tarot-asura-card__original">{card.sourceOriginal}</p> : null}
        {card.sourceEnglish ? <p className="tarot-asura-card__english">{card.sourceEnglish}</p> : null}
        <p>
          {card.sourceUrl ? (
            <a href={card.sourceUrl} target="_blank" rel="noreferrer">{card.sourceCitation}</a>
          ) : card.sourceCitation}
        </p>
      </section>
    </article>
  );
}
