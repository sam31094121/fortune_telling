'use client';

import { useCardWait } from '@/components/useCardWait';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TarotAsuraCard } from '@/features/tarot/components/TarotAsuraCard';
import { TarotClassicalExplainCard } from '@/features/tarot/components/TarotClassicalExplainCard';
import { ASURA_EXPLAIN_NO_CLASSIC, type AsuraExplainCardView } from '@/lib/asura-explain/types';
import { TAROT_CARD_BACK_URL } from '@/features/tarot/constants/cardBack';
import { withTarotSpreadPosition } from '@/features/tarot/services/asura-presentation';
import { tarotPrintProfile } from '@/features/tarot/services/tarot-print-profile';
import { fitTarotPrintLayout } from '@/features/tarot/services/tarot-print-fit';
import type { TarotCard, TarotDeckCard, TarotReadingScope } from '@/features/tarot/types';
import { TAROT_VISIBLE_DECK_COUNT } from '@/features/tarot/types';
import type { TarotReadingApiResponse } from '@/features/tarot/services/api';
import { requestTarotReading } from '@/features/tarot/services/api';
import { recordTarotIntegrationSignal } from '@/features/tarot/services/integration';

type TarotOriginalFortuneTellerProps = {
  deck: TarotDeckCard[];
  cardsById: Map<string, TarotCard>;
  question: string;
  scope?: TarotReadingScope;
  sessionId: string;
  onReset: () => void;
  onComplete?: (deckCards: TarotDeckCard[]) => void;
};

type DrawnPosition = 'past' | 'present' | 'future';

type DrawnCard = {
  card: TarotCard;
  deckCard: TarotDeckCard;
  position: DrawnPosition;
};

type TarotQuestProgress = {
  completedDay: string;
  totalCompleted: number;
};

const POSITIONS: Array<{ id: DrawnPosition; label: string }> = [
  { id: 'past', label: '過去' },
  { id: 'present', label: '現在' },
  { id: 'future', label: '未來' },
];

const SAFE_READING_FALLBACK = '系統暫時無法完成整合，請稍後重試；不會影響已經翻開的牌面。';
const TAROT_QUEST_STORAGE_KEY = 'tarot-daily-quest-progress-v1';

function todayInTaipei() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
}

function readTarotQuestProgress(): TarotQuestProgress | null {
  try {
    const saved = window.localStorage.getItem(TAROT_QUEST_STORAGE_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved) as Partial<TarotQuestProgress>;
    return typeof parsed.completedDay === 'string' && typeof parsed.totalCompleted === 'number'
      ? { completedDay: parsed.completedDay, totalCompleted: parsed.totalCompleted }
      : null;
  } catch {
    return null;
  }
}

function toSafeReadingErrorMessage(caught: unknown): string {
  const message = caught instanceof Error ? caught.message : '';
  return message && /[一-鿿]/.test(message) ? message : SAFE_READING_FALLBACK;
}

function uniqueRandomIndices(max: number) {
  const chosen = new Set<number>();
  while (chosen.size < 3) chosen.add(Math.floor(Math.random() * max));
  return Array.from(chosen) as [number, number, number];
}

export default function TarotOriginalFortuneTeller({
  deck,
  cardsById,
  question,
  scope = 'self',
  sessionId,
  onReset,
  onComplete,
}: TarotOriginalFortuneTellerProps) {
  const rootRef = useRef<HTMLElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const stackOrderRef = useRef<number[]>(Array.from({ length: 78 }, (_, index) => index));
  const shuffleSequenceRef = useRef(0);

  const [deckDealt, setDeckDealt] = useState(false);
  const [controlsReady, setControlsReady] = useState(false);
  const [shuffleTick, setShuffleTick] = useState(0);
  const [drawStarted, setDrawStarted] = useState(false);
  const [cardsFaded, setCardsFaded] = useState(false);
  const [showReveal, setShowReveal] = useState(false);
  const [dealtPositions, setDealtPositions] = useState<Set<DrawnPosition>>(() => new Set());
  const [drawnCards, setDrawnCards] = useState<DrawnCard[]>([]);
  const [revealed, setRevealed] = useState<Set<DrawnPosition>>(() => new Set());
  const [activePosition, setActivePosition] = useState<DrawnPosition>('past');
  const [drawAnimationReady, setDrawAnimationReady] = useState(false);
  const [readReady, setReadReady] = useState(false);
  const [finished, setFinished] = useState(false);
  const [growthSyncState, setGrowthSyncState] = useState<'idle' | 'saved' | 'single_use'>('idle');
  const [aiReadingState, setAiReadingState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  useCardWait(aiReadingState === 'loading', false);
  const [aiReading, setAiReading] = useState<TarotReadingApiResponse | null>(null);
  const [aiReadingError, setAiReadingError] = useState('');
  const [questStarted, setQuestStarted] = useState(false);
  const [questProgress, setQuestProgress] = useState<TarotQuestProgress | null>(null);
  const growthSyncedReadingRef = useRef<string | null>(null);

  const orderedDeck = useMemo(
    () => deck.map((deckCard) => ({ ...deckCard })),
    [deck],
  );

  const drawnByPosition = useMemo(() => {
    return new Map(drawnCards.map((drawnCard) => [drawnCard.position, drawnCard] as const));
  }, [drawnCards]);
  const hasRevealedCards = revealed.size > 0;
  const printProfile = useMemo(() => {
    const views = POSITIONS.map((position) => {
      const drawnCard = drawnByPosition.get(position.id);
      if (!drawnCard || !revealed.has(position.id)) return null;
      return drawnCard.deckCard.orientation === 'reversed' ? drawnCard.card.asuraReversed : drawnCard.card.asuraUpright;
    });
    if (views.some((view) => !view)) return { cards: '60' as const, page2: 'compact' as const };
    return tarotPrintProfile(views.filter((view) => view !== null));
  }, [drawnByPosition, revealed]);

  useEffect(() => {
    setDeckDealt(true);
    const controlsTimer = window.setTimeout(() => setControlsReady(true), 2540);
    timersRef.current.push(controlsTimer);

    return () => {
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      timersRef.current = [];
    };
  }, []);

  useEffect(() => {
    setQuestProgress(readTarotQuestProgress());
  }, []);

  useEffect(() => {
    if (!finished || revealed.size < 3) return;
    const timer = window.setTimeout(() => fitTarotPrintLayout(), 80);
    const onBeforePrint = () => fitTarotPrintLayout();
    window.addEventListener('beforeprint', onBeforePrint);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('beforeprint', onBeforePrint);
    };
  }, [finished, revealed, printProfile.cards, printProfile.page2]);

  const runSingleShuffle = useCallback(() => {
    setShuffleTick((value) => value + 1);

    const frontCardIndex = stackOrderRef.current.pop();
    if (frontCardIndex === undefined) return;
    shuffleSequenceRef.current += 1;
    const activeZIndex = 200 + shuffleSequenceRef.current;
    const shuffleStyle = shuffleSequenceRef.current % 3;
    const liftTransform = [
      'translate(calc(-50% + 62px), -164%) rotate(12deg)',
      'translate(calc(-50% - 62px), -164%) rotate(-12deg)',
      'translate(-50%, -178%) rotate(7deg)',
    ][shuffleStyle];
    const routeTransform = [
      'translate(calc(-50% + 5.1rem), calc(-50% + 0.7rem)) rotate(18deg)',
      'translate(calc(-50% - 5.1rem), calc(-50% + 0.7rem)) rotate(-18deg)',
      'translate(calc(-50% + 0.45rem), calc(-50% + 1.2rem)) rotate(8deg)',
    ][shuffleStyle];
    const insertAt = Math.min(49, stackOrderRef.current.length);

    stackOrderRef.current.forEach((cardIndex, stackIndex) => {
      const card = rootRef.current?.querySelector<HTMLElement>(`.card[data-card-index="${cardIndex}"]`);
      if (!card) return;
      if (card.classList.contains('card--actively-shuffling')) return;
      card.style.zIndex = String(stackIndex + 1);
    });

    const frontCard = rootRef.current?.querySelector<HTMLElement>(`.card[data-card-index="${frontCardIndex}"]`);
    const cardsStage = rootRef.current?.querySelector<HTMLElement>('.cards');
    if (!frontCard || !cardsStage) return;

    // Keep one visible DOM card throughout the move. The underlying deck is
    // only reordered after that card has physically reached the 50th seam.
    const movingCard = frontCard.cloneNode(true) as HTMLElement;
    movingCard.classList.remove('card--actively-shuffling', 'card--receiving-insert');
    movingCard.classList.add('card--insert-ghost');
    movingCard.style.opacity = '1';
    movingCard.style.zIndex = String(activeZIndex);
    movingCard.style.transition = 'none';
    movingCard.style.transform = 'translate(-50%, -50%)';
    cardsStage.appendChild(movingCard);

    frontCard.style.opacity = '0';
    frontCard.style.zIndex = '1';

    const liftTimer = window.setTimeout(() => {
      movingCard.style.transition = 'transform 1700ms cubic-bezier(.2, .76, .16, 1)';
      movingCard.style.transform = liftTransform;
    }, 20);

    const insertTimer = window.setTimeout(() => {
      // Carry the card around the outside of the deck first. This makes the
      // cut visible before it starts entering the 50-card section.
      movingCard.style.transition = 'transform 1500ms cubic-bezier(.2, .72, .18, 1)';
      movingCard.style.transform = routeTransform;
    }, 1780);

    const settleTimer = window.setTimeout(() => {
      // Slide this same card from the outer edge into the rear of card 50.
      movingCard.style.transition = 'transform 2800ms linear';
      movingCard.style.transform = 'translate(calc(-50% + 0.05rem), calc(-50% + 0.04rem)) rotate(0.4deg)';
    }, 3340);

    const finishTimer = window.setTimeout(() => {
      const remainingCards = stackOrderRef.current;
      stackOrderRef.current = [
        ...remainingCards.slice(0, insertAt),
        frontCardIndex,
        ...remainingCards.slice(insertAt),
      ];
      stackOrderRef.current.forEach((cardIndex, stackIndex) => {
        const card = rootRef.current?.querySelector<HTMLElement>(`.card[data-card-index="${cardIndex}"]`);
        if (!card) return;
        card.style.zIndex = String(stackIndex + 1);
      });
      const insertedZIndex = insertAt + 1;
      frontCard.style.transition = 'none';
      frontCard.style.transform = 'translate(-50%, -50%)';
      frontCard.style.zIndex = String(insertedZIndex);
      frontCard.style.opacity = '1';
      // The moving card now sits behind the latter 28 cards. Removing the
      // motion layer is therefore invisible rather than a fade or a swap.
      movingCard.style.zIndex = String(insertedZIndex);
      const cleanupTimer = window.setTimeout(() => movingCard.remove(), 80);
      timersRef.current.push(cleanupTimer);
    }, 6280);
    timersRef.current.push(liftTimer, insertTimer, settleTimer, finishTimer);
  }, []);

  const handleShuffle = useCallback(() => {
    runSingleShuffle();
  }, [runSingleShuffle]);

  const revealCard = useCallback((position: DrawnPosition) => {
    setRevealed((current) => {
      if (current.has(position)) return current;
      const next = new Set(current);
      next.add(position);
      return next;
    });

    if (position === 'past') setActivePosition('present');
    if (position === 'present') setActivePosition('future');
    if (position === 'future') {
      setFinished(true);
      onComplete?.(drawnCards.map((drawnCard) => drawnCard.deckCard));

      const completingCard = drawnByPosition.get('future') ?? drawnCards[drawnCards.length - 1];
      const readingKey = completingCard?.deckCard.deckKey ?? null;
      if (readingKey && growthSyncedReadingRef.current !== readingKey && drawnCards.length === 3) {
        growthSyncedReadingRef.current = readingKey;
        setAiReadingState('loading');
        setAiReadingError('');
        void requestTarotReading({
          sessionId,
          deckKeys: drawnCards.map((drawnCard) => drawnCard.deckCard.deckKey),
        }).then((result) => {
          setAiReading(result);
          setAiReadingState('ready');
          recordTarotIntegrationSignal(result.integrationSignal);
          setGrowthSyncState(result.integrationSignal.canUpdateGrowthCenter ? 'saved' : 'single_use');
        }).catch((caught) => {
          growthSyncedReadingRef.current = null;
          setAiReadingState('error');
          setAiReadingError(toSafeReadingErrorMessage(caught));
        });
      }
    }
  }, [drawnByPosition, drawnCards, onComplete, sessionId]);

  const retryAiReading = useCallback(() => {
    const completingCard = drawnByPosition.get('future') ?? drawnCards[drawnCards.length - 1];
    const readingKey = completingCard?.deckCard.deckKey ?? null;
    if (!readingKey || drawnCards.length !== 3) return;
    growthSyncedReadingRef.current = readingKey;
    setAiReadingState('loading');
    setAiReadingError('');
    void requestTarotReading({
      sessionId,
      deckKeys: drawnCards.map((drawnCard) => drawnCard.deckCard.deckKey),
    }).then((result) => {
      setAiReading(result);
      setAiReadingState('ready');
      recordTarotIntegrationSignal(result.integrationSignal);
      setGrowthSyncState(result.integrationSignal.canUpdateGrowthCenter ? 'saved' : 'single_use');
    }).catch((caught) => {
      growthSyncedReadingRef.current = null;
      setAiReadingState('error');
      setAiReadingError(toSafeReadingErrorMessage(caught));
    });
  }, [drawnByPosition, drawnCards, sessionId]);

  const handleDraw = useCallback(() => {
    if (orderedDeck.length < 3) return;

    const [pastIndex, presentIndex, futureIndex] = uniqueRandomIndices(Math.min(orderedDeck.length, TAROT_VISIBLE_DECK_COUNT));
    const selected: DrawnCard[] = [];
    [
      { position: 'past' as const, deckCard: orderedDeck[pastIndex] },
      { position: 'present' as const, deckCard: orderedDeck[presentIndex] },
      { position: 'future' as const, deckCard: orderedDeck[futureIndex] },
    ].forEach(({ position, deckCard }) => {
      const card = cardsById.get(deckCard.cardId);
      if (card) selected.push({ position, deckCard, card });
    });

    if (selected.length !== 3) return;

    setDrawnCards(selected);
    setRevealed(new Set());
    setActivePosition('past');
    setControlsReady(false);
    setDrawStarted(true);
    setCardsFaded(false);
    setShowReveal(false);
    setDealtPositions(new Set());
    setDrawAnimationReady(false);
    setReadReady(false);
    setFinished(false);
    setGrowthSyncState('idle');
    setAiReadingState('idle');
    setAiReading(null);
    setAiReadingError('');
    growthSyncedReadingRef.current = null;

    const fadeTimer = window.setTimeout(() => setCardsFaded(true), 1000);
    const revealTimer = window.setTimeout(() => setShowReveal(true), 2000);
    const futureTimer = window.setTimeout(() => {
      setDealtPositions((current) => new Set(current).add('future'));
    }, 2500);
    const presentTimer = window.setTimeout(() => {
      setDealtPositions((current) => new Set(current).add('present'));
    }, 3000);
    const pastTimer = window.setTimeout(() => {
      setDealtPositions((current) => new Set(current).add('past'));
    }, 3500);
    const spreadTimer = window.setTimeout(() => {
      setDrawAnimationReady(true);
    }, 4500);
    const readyTimer = window.setTimeout(() => setReadReady(true), 5500);
    timersRef.current.push(fadeTimer, revealTimer, futureTimer, presentTimer, pastTimer, spreadTimer, readyTimer);
  }, [cardsById, orderedDeck]);

  const handleNext = useCallback(() => {
    revealCard(activePosition);
  }, [activePosition, revealCard]);

  const completeTodayQuest = useCallback(() => {
    const today = todayInTaipei();
    const current = readTarotQuestProgress();
    const next = current?.completedDay === today
      ? current
      : { completedDay: today, totalCompleted: (current?.totalCompleted ?? 0) + 1 };
    try {
      window.localStorage.setItem(TAROT_QUEST_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // The quest remains usable even when browser storage is unavailable.
    }
    setQuestProgress(next);
  }, []);

  return (
    <section
      ref={rootRef}
      className={`tarot-original-shell ${drawStarted ? 'tarot-original-shell--drawing' : ''} ${cardsFaded ? 'tarot-original-shell--cards-faded' : ''} ${showReveal ? 'tarot-original-shell--revealing' : ''} ${drawAnimationReady ? 'tarot-original-shell--draw-ready' : ''} ${hasRevealedCards ? 'tarot-original-shell--has-revealed' : ''}`}
      data-tarot-print-cards={printProfile.cards}
      data-tarot-print-page2={printProfile.page2}
      aria-label="tarot fortune teller"
    >
      <div className="tarot-original-status">
        <h1>命運三張牌</h1>
        <span>{question}</span>
      </div>

      <section className={`cards ${deckDealt ? 'cards--dealt' : ''}`} data-shuffle={shuffleTick}>
        {Array.from({ length: 78 }, (_, index) => (
          <div
            key={index}
            data-card-index={index}
            className={`card ${index % 2 === 0 ? 'card--left-source' : 'card--right-source'}`}
            style={{
              ['--deal-delay' as string]: `${index * 20}ms`,
              zIndex: index + 1,
            }}
          />
        ))}
        <div className={`cards__buttons ${controlsReady ? '' : 'hidden'}`}>
          <button type="button" className="cards__button cards__shuffle" onClick={handleShuffle}>洗牌</button>
          <button type="button" className="cards__button cards__reveal" onClick={handleDraw}>抽牌</button>
        </div>
      </section>

      {showReveal && drawnCards.length > 0 && (
        <section className={`reveal ${finished ? 'reveal--finished' : ''}`}>
          <div className="reveal__title">
            <p className="reveal__time">{POSITIONS.find((position) => position.id === activePosition)?.label}</p>
            <p className="reveal__name">
              {finished ? '三張牌已完成' : revealed.has(activePosition) ? drawnByPosition.get(activePosition)?.card.nameZh : '請翻開這張牌'}
            </p>
          </div>

          <div className="reveal__spread">
            {POSITIONS.map((position) => {
              const drawnCard = drawnByPosition.get(position.id);
              const isRevealed = revealed.has(position.id);
              const isDealt = dealtPositions.has(position.id);
              const isActive = readReady && activePosition === position.id && !isRevealed && !finished;
              if (!drawnCard) return null;
              return (
                <button
                  key={position.id}
                  type="button"
                  className={`reveal__three-cards reveal__${position.id} ${isDealt ? 'reveal__three-cards--dealt' : ''} ${isRevealed ? 'reveal__three-cards--open' : ''} ${isActive ? 'reveal__three-cards--active' : ''}`}
                  data-orientation={drawnCard.deckCard.orientation}
                  data-print-keep=""
                  onClick={() => {
                    if (isActive) revealCard(position.id);
                  }}
                >
                  <span className="reveal__position">{position.label}</span>
                  <span className="reveal__card-stage">
                    <span className="reveal__card-back">
                      <img src={TAROT_CARD_BACK_URL} alt="" />
                    </span>
                    <span
                    className="reveal__card-front"
                    style={{
                      transform: drawnCard.deckCard.orientation === 'reversed'
                        ? (isRevealed ? 'rotateY(0deg) rotate(180deg)' : 'rotateY(180deg) rotate(180deg)')
                        : undefined,
                    }}
                  >
                      <img src={drawnCard.card.imageUrl} alt="" />
                    </span>
                  </span>
                  <span className="reveal__card-name">{isRevealed ? drawnCard.card.nameZh : '尚未翻開'}</span>
                </button>
              );
            })}
          </div>

          <div className="reveal__interpretation">
            {POSITIONS.map((position) => {
              const drawnCard = drawnByPosition.get(position.id);
              if (!drawnCard || !revealed.has(position.id)) return null;
              return (
                <div
                  key={position.id}
                  className="reveal__meaning-card"
                  data-orientation={drawnCard.deckCard.orientation}
                >
                  {position.id !== 'past' ? (
                    <img className="tarot-print-meaning-face" src={drawnCard.card.imageUrl} alt="" />
                  ) : null}
                  <TarotAsuraCard
                    card={withTarotSpreadPosition(
                      drawnCard.deckCard.orientation === 'reversed' ? drawnCard.card.asuraReversed : drawnCard.card.asuraUpright,
                      position.label,
                      drawnCard.card.nameZh,
                      drawnCard.deckCard.orientation,
                    )}
                  />
                </div>
              );
            })}
          </div>

          {finished && aiReadingState === 'loading' && (
            <div className="rounded-2xl border border-amber-200/25 bg-amber-300/8 p-5" role="status" aria-live="polite">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-amber-200">第四道確認</p>
              <p className="mt-3 text-base font-black leading-7 text-amber-50">結果完整性正在確認：易經正在交叉整合三張牌的訊號。</p>
              <p className="mt-2 text-sm leading-6 text-amber-100">三張牌已保留，請稍候；若連線逾時，會顯示重試按鈕，不必重新抽牌。</p>
            </div>
          )}

          {finished && aiReadingState === 'error' && (
            <div className="rounded-2xl border border-rose-300/25 bg-rose-500/10 p-5">
              <p className="text-base font-black text-rose-100">這一道確認尚未通過，系統已停止後續分析。</p>
              <p className="mt-2 text-xs font-semibold leading-6 text-[color:var(--text-sub)]">{aiReadingError}</p>
              <button type="button" onClick={retryAiReading} className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center rounded-full border border-rose-200/40 bg-rose-300/15 px-5 text-sm font-black text-rose-50 transition active:scale-[0.98] sm:w-auto">安全重試</button>
            </div>
          )}

          {finished && aiReadingState === 'ready' && aiReading && (
            <div className="space-y-3">
              <div className="rounded-[28px] border border-amber-300/35 bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.22),rgba(16,185,129,0.12)_42%,rgba(15,23,42,0.88)_100%)] p-5 shadow-[0_0_44px_rgba(251,191,36,0.16)]">
                <p className="text-[11px] font-black tracking-[0.22em] text-amber-200">本次問題</p>
                <p className="mt-3 text-base font-semibold leading-8 text-amber-50">{aiReading.interpretation.questionTitle || question}</p>
                <div className="mt-4 space-y-3">
                  {aiReading.interpretation.classicalHexagramName && !aiReading.interpretation.classicalUnavailable && (
                    <p className="text-base font-black leading-7 text-amber-50">本卦：{aiReading.interpretation.classicalHexagramName}</p>
                  )}
                  {(aiReading.interpretation.classicalExplainCards?.length
                    ? aiReading.interpretation.classicalExplainCards
                    : [{ status: 'blocked', message: ASURA_EXPLAIN_NO_CLASSIC } satisfies AsuraExplainCardView]
                  ).map((card, index) => (
                    <TarotClassicalExplainCard key={`classical-${index}`} view={card} />
                  ))}
                </div>
              </div>

            </div>
          )}

          <div className="reveal__actions">
            {!finished && readReady && (
              <button type="button" className="reveal__button" onClick={handleNext}>
                {activePosition === 'future' ? '翻開最後一張' : '下一張'}
              </button>
            )}
            <button type="button" className="reveal__restart" onClick={onReset}>
              重新開始
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
