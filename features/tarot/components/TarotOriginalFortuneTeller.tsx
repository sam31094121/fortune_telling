'use client';

import { useCardWait } from '@/components/useCardWait';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { TAROT_CARD_BACK_URL } from '@/features/tarot/constants/cardBack';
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

const SOURCE_BASE = '/tarot/freecodecamp-js-fortune-teller';
const AUDIO = {
  dealAll: `${SOURCE_BASE}/assets/media/audio/dealAllCards.mp3`,
  shuffleOut: `${SOURCE_BASE}/assets/media/audio/shuffleCardOut.mp3`,
  shuffleIn: `${SOURCE_BASE}/assets/media/audio/shuffleCardIn.mp3`,
  slide: `${SOURCE_BASE}/assets/media/audio/slideCard.mp3`,
  deal: `${SOURCE_BASE}/assets/media/audio/dealCard.mp3`,
  flip: `${SOURCE_BASE}/assets/media/audio/flipCard.mp3`,
  chime1: `${SOURCE_BASE}/assets/media/audio/chime1.mp3`,
  chime2: `${SOURCE_BASE}/assets/media/audio/chime2.mp3`,
  chime3: `${SOURCE_BASE}/assets/media/audio/chime3.mp3`,
  swoosh: `${SOURCE_BASE}/assets/media/audio/swoosh.mp3`,
  piano: '/audio/classical/relaxation/satie-gymnopedie-no1.m4a',
} as const;

const POSITIONS: Array<{ id: DrawnPosition; label: string }> = [
  { id: 'past', label: '過去' },
  { id: 'present', label: '現在' },
  { id: 'future', label: '未來' },
];

const CHIME_SELECTOR: Record<DrawnPosition, string> = {
  past: '.cards__chime1-sfx',
  present: '.cards__chime2-sfx',
  future: '.cards__chime3-sfx',
};

function playAudio(root: HTMLElement | null, selector: string, options?: { loop?: boolean; volume?: number }) {
  const audio = root?.querySelector<HTMLAudioElement>(selector);
  if (!audio) return;
  const pendingSrc = audio.dataset.src;
  if (pendingSrc && audio.getAttribute('src') !== pendingSrc) {
    audio.src = pendingSrc;
  }
  audio.pause();
  audio.currentTime = 0;
  audio.loop = Boolean(options?.loop);
  audio.volume = options?.volume ?? 1;
  void audio.play().catch(() => undefined);
}

function stopAllAudio(root: HTMLElement | null) {
  root?.querySelectorAll<HTMLAudioElement>('audio').forEach((audio) => {
    audio.pause();
    audio.currentTime = 0;
    audio.loop = false;
  });
}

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

  useEffect(() => {
    setDeckDealt(true);
    playAudio(rootRef.current, '.cards__deal-all-sfx');
    const controlsTimer = window.setTimeout(() => setControlsReady(true), 2540);
    timersRef.current.push(controlsTimer);

    return () => {
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      timersRef.current = [];
      stopAllAudio(rootRef.current);
    };
  }, []);

  useEffect(() => {
    setQuestProgress(readTarotQuestProgress());
  }, []);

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
    playAudio(rootRef.current, '.cards__shuffle-out-sfx');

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
      playAudio(rootRef.current, '.cards__shuffle-in-sfx');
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

    playAudio(rootRef.current, '.cards__flip-sfx');
    const chimeTimer = window.setTimeout(() => playAudio(rootRef.current, CHIME_SELECTOR[position]), 360);
    timersRef.current.push(chimeTimer);

    if (position === 'past') setActivePosition('present');
    if (position === 'present') setActivePosition('future');
    if (position === 'future') {
      setFinished(true);
      playAudio(rootRef.current, '.reveal__piano-sfx', { loop: true, volume: 0.34 });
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
    playAudio(rootRef.current, '.cards__slide-sfx');

    const fadeTimer = window.setTimeout(() => setCardsFaded(true), 1000);
    const revealTimer = window.setTimeout(() => setShowReveal(true), 2000);
    const futureTimer = window.setTimeout(() => {
      setDealtPositions((current) => new Set(current).add('future'));
      playAudio(rootRef.current, '.cards__deal-sfx');
    }, 2500);
    const presentTimer = window.setTimeout(() => {
      setDealtPositions((current) => new Set(current).add('present'));
      playAudio(rootRef.current, '.cards__deal-sfx');
    }, 3000);
    const pastTimer = window.setTimeout(() => {
      setDealtPositions((current) => new Set(current).add('past'));
      playAudio(rootRef.current, '.cards__deal-sfx');
    }, 3500);
    const spreadTimer = window.setTimeout(() => {
      setDrawAnimationReady(true);
      playAudio(rootRef.current, '.cards__slide-sfx');
    }, 4500);
    const readyTimer = window.setTimeout(() => setReadReady(true), 5500);
    timersRef.current.push(fadeTimer, revealTimer, futureTimer, presentTimer, pastTimer, spreadTimer, readyTimer);
  }, [cardsById, orderedDeck]);

  const handleNext = useCallback(() => {
    playAudio(rootRef.current, '.cards__swoosh-sfx');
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
      aria-label="tarot fortune teller"
    >
      <audio className="cards__deal-all-sfx" data-src={AUDIO.dealAll} preload="none" />
      <audio className="cards__shuffle-out-sfx" data-src={AUDIO.shuffleOut} preload="none" />
      <audio className="cards__shuffle-in-sfx" data-src={AUDIO.shuffleIn} preload="none" />
      <audio className="cards__slide-sfx" data-src={AUDIO.slide} preload="none" />
      <audio className="cards__deal-sfx" data-src={AUDIO.deal} preload="none" />
      <audio className="cards__flip-sfx" data-src={AUDIO.flip} preload="none" />
      <audio className="cards__chime1-sfx" data-src={AUDIO.chime1} preload="none" />
      <audio className="cards__chime2-sfx" data-src={AUDIO.chime2} preload="none" />
      <audio className="cards__chime3-sfx" data-src={AUDIO.chime3} preload="none" />
      <audio className="cards__swoosh-sfx" data-src={AUDIO.swoosh} preload="none" />
      <audio className="reveal__piano-sfx" data-src={AUDIO.piano} preload="none" />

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
                  onClick={() => {
                    if (isActive) revealCard(position.id);
                  }}
                >
                  <span className="reveal__position">{position.label}</span>
                  <span className="reveal__card-stage">
                    <span className="reveal__card-back" style={{ backgroundImage: `url(${TAROT_CARD_BACK_URL})` }} />
                    <span
                    className="reveal__card-front"
                    style={{
                      backgroundImage: `url(${drawnCard.card.imageUrl})`,
                      transform: drawnCard.deckCard.orientation === 'reversed' ? 'rotate(180deg)' : undefined,
                    }}
                  />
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
                <article key={position.id} className="reveal__meaning-card">
                  <p className="reveal__meaning-position">{position.label}・{drawnCard.deckCard.orientation === 'upright' ? '正位' : '逆位'}</p>
                  <h2>{drawnCard.card.nameZh}</h2>
                  <p>{drawnCard.deckCard.orientation === 'reversed'
                    ? (drawnCard.card.reversedMissing ? '原典未載' : drawnCard.card.reversedMeaning)
                    : drawnCard.card.uprightMeaning}</p>
                  <p className="reveal__meaning-en">{drawnCard.deckCard.orientation === 'reversed'
                    ? (drawnCard.card.reversedMissing ? '原典未載' : drawnCard.card.reversedMeaningEn)
                    : drawnCard.card.uprightMeaningEn}</p>
                  <p className="reveal__meaning-source">{drawnCard.card.source.citationLabel}</p>
                </article>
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
                <p className="text-[11px] font-black uppercase tracking-[0.22em] text-amber-200">易經最終判定</p>
                {typeof aiReading.interpretation.successProbability === 'number' && (
                  <div className="mt-3 flex items-center gap-3">
                    <span className="text-4xl font-black text-amber-50">{aiReading.interpretation.successProbability}%</span>
                    <span className="text-sm font-bold leading-6 text-amber-200">綜合三張牌的<br />最終達成機率</span>
                  </div>
                )}
                <p className="mt-3 text-base font-semibold leading-8 text-amber-50">{aiReading.interpretation.summary}</p>
                <p className="mt-4 rounded-2xl border border-amber-200/20 bg-black/20 px-4 py-4 text-base font-black leading-7 text-amber-50">立即行動：{aiReading.interpretation.actionSuggestion}</p>
              </div>

              {aiReading.interpretation.cardAnswers?.map((answer, index) => (
                <article key={`${answer.positionLabel}-${answer.cardName}`} className="rounded-[24px] border border-cyan-200/25 bg-slate-950/70 p-5">
                  {/* 2026-10-17 tarot QA：手機上機率膠囊太寬，標題被擠成每行兩個字；改成放不下時膠囊換到下一行。 */}
                  <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                    <p className="w-full text-[11px] font-black uppercase tracking-[0.2em] text-cyan-200 sm:w-auto">
                      第{['一', '二', '三'][index] ?? index + 1}張・{answer.positionLabel}｜{answer.cardName}{answer.orientation === 'upright' ? '正位' : '逆位'}
                    </p>
                    <p className="shrink-0 rounded-full border border-cyan-200/30 bg-cyan-400/10 px-3 py-1 text-sm font-black text-cyan-100">
                      {answer.probabilityLabel} {answer.probability}%
                    </p>
                  </header>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800" role="img" aria-label={`${answer.probabilityLabel} ${answer.probability}%`}>
                    <div
                      className={`h-full rounded-full ${answer.probability >= 60 ? 'bg-emerald-400' : 'bg-rose-400'}`}
                      style={{ width: `${answer.probability}%` }}
                    />
                  </div>
                  <p className="mt-4 text-sm font-semibold leading-7 text-[color:var(--text-sub)]">{answer.cardStory}</p>
                  <p className="mt-3 rounded-2xl border border-cyan-200/15 bg-black/25 px-4 py-3 text-base font-bold leading-8 text-cyan-50">{answer.directAnswer}</p>
                </article>
              ))}

              <details className="growth-detail-drawer growth-detail-drawer--major">
                <summary>查看 易經精華分析</summary>
                <div className="mt-3 space-y-3">
                  <p className="text-base font-semibold leading-7 text-[color:var(--text-sub)]">{aiReading.interpretation.questionConnection}</p>
                  <p className="text-base font-semibold leading-7 text-[color:var(--text-sub)]">{aiReading.interpretation.elementDecision}</p>
                  <p className="text-base font-semibold leading-7 text-[color:var(--text-sub)]">{aiReading.interpretation.reflectionQuestion}</p>
                </div>
              </details>

              <details className="growth-detail-drawer">
                <summary>查看完整專業資料（易經牌陣交叉判定）</summary>
                <div className="mt-3 space-y-2">
                  <p>{aiReading.interpretation.spreadSummary}</p>
                  <p>{aiReading.interpretation.integrationSummary}</p>
                  {aiReading.interpretation.analysisMatrix?.map((line) => <p key={line}>{line}</p>)}
                  <p className="pt-2 text-[0.7rem] opacity-75">{aiReading.interpretation.disclaimer}</p>
                </div>
              </details>

              {scope === 'self' && (
                <section className="tarot-daily-quest" aria-label="今日關卡">
                  <div className="tarot-daily-quest__header">
                    <div>
                      <p>今日關卡</p>
                      <h2>{questProgress?.completedDay === todayInTaipei() ? '今天已完成' : '把這張牌帶進今天'}</h2>
                    </div>
                    <span>覺察值 {questProgress?.totalCompleted ?? 0}</span>
                  </div>
                  {!questStarted && questProgress?.completedDay !== todayInTaipei() && (
                    <button type="button" className="tarot-daily-quest__start" onClick={() => setQuestStarted(true)}>
                      開啟 20 秒關卡
                    </button>
                  )}
                  {questStarted && questProgress?.completedDay !== todayInTaipei() && (
                    <div className="tarot-daily-quest__mission">
                      <p>{aiReading.interpretation.actionSuggestion}</p>
                      <button type="button" onClick={completeTodayQuest}>我今天會做到</button>
                    </div>
                  )}
                  {questProgress?.completedDay === todayInTaipei() && (
                    <p className="tarot-daily-quest__done">已記下今天的一步；明天回來，會接續你的下一個關卡。</p>
                  )}
                </section>
              )}
            </div>
          )}

          {finished && aiReadingState === 'ready' && (
            <div className="tarot-growth-complete" data-tarot-growth-state={growthSyncState} role="status" aria-live="polite">
              <p className="tarot-growth-complete__eyebrow">任務完成</p>
              <h2>{growthSyncState === 'saved' ? '塔羅牌任務已完成，易經個人成長中心已更新。' : '塔羅牌單次任務已完成。'}</h2>
              <p>
                {growthSyncState === 'saved'
                  ? `本次三張牌、${drawnCards.map((item) => `${item.card.nameZh}${item.deckCard.orientation === 'upright' ? '正位' : '逆位'}`).join('、')}與五元素訊號已寫入成長中心。回到首頁後會顯示 8/8，並可開啟 易經個人成長中心。`
                  : '這次是親朋好友模式，只保留本次抽牌結果，不寫入你的會員成長中心。'}
              </p>
              {growthSyncState === 'saved' && (
                <div className="tarot-growth-complete__actions">
                  <Link href="/" className="tarot-growth-complete__primary">回首頁查看 8/8</Link>
                  <Link href="/growth-center" className="tarot-growth-complete__secondary">開啟 易經個人成長中心</Link>
                </div>
              )}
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
