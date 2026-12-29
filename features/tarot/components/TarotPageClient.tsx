'use client';

import { useCardWait } from '@/components/useCardWait';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import IdentitySplitSelector from '@/components/IdentitySplitSelector';
import TarotOriginalFortuneTeller from '@/features/tarot/components/TarotOriginalFortuneTeller';
import { TAROT_CARD_BACK_URL } from '@/features/tarot/constants/cardBack';
import { TAROT_CARDS } from '@/features/tarot/data/cards';
import { requestTarotShuffle } from '@/features/tarot/services/api';
import { getAnalysisIdentityTarget, getIdentityRequiredMessage } from '@/lib/identity-split-client';
import { readDailyAnalysis, saveDailyAnalysis, type DailyAnalysisRecord } from '@/lib/daily-analysis-limit';
import type { TarotDeckCard, TarotReadingScope, TarotSpreadType } from '@/features/tarot/types';

type TarotPageStep = 'ready_to_draw' | 'theater';

type TarotDailyResult = {
  question: string;
  deck: TarotDeckCard[];
  scope?: TarotReadingScope;
  sessionId?: string;
};

const DRAW_SPREAD: TarotSpreadType = 'three_card';
const TAROT_DECK_INTEGRITY = {
  total: TAROT_CARDS.length,
  major: TAROT_CARDS.filter((card) => card.arcana === 'major').length,
  minor: TAROT_CARDS.filter((card) => card.arcana === 'minor').length,
};
export default function TarotPageClient() {
  const [step, setStep] = useState<TarotPageStep>('ready_to_draw');
  const [deck, setDeck] = useState<TarotDeckCard[]>([]);
  const [selectedDeckCards, setSelectedDeckCards] = useState<TarotDeckCard[]>([]);
  const [dailyRecord, setDailyRecord] = useState<DailyAnalysisRecord<TarotDailyResult> | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  /** 真實洗牌演出（2026-08-12 依指示）：只做視覺呈現，洗牌順序仍 100% 由後端決定，零改核心 */
  const [isShuffling, setIsShuffling] = useState(false);
  useCardWait(isGenerating && !isShuffling);
  const [error, setError] = useState('');
  const [tarotQuestion, setTarotQuestion] = useState('');
  const [activeQuestion, setActiveQuestion] = useState('');
  const [activeScope, setActiveScope] = useState<TarotReadingScope>('self');
  const [activeSessionId, setActiveSessionId] = useState('');

  const cardsById = useMemo(() => new Map(TAROT_CARDS.map((card) => [card.id, card] as const)), []);
  const trimmedQuestionLength = tarotQuestion.trim().length;
  const questionReady = trimmedQuestionLength >= 4;
  const submitLabel = isGenerating
    ? '正在洗牌...'
    : dailyRecord
      ? '查看今日塔羅抽牌'
      : questionReady
        ? '開始 78 張洗牌'
        : '先輸入問題';
  const restoreDailyRecord = useCallback((record: DailyAnalysisRecord<TarotDailyResult>) => {
    setDailyRecord(record);
    setDeck(record.result.deck);
    setSelectedDeckCards([]);
    setActiveQuestion(record.result.question);
    setActiveScope(record.result.scope ?? 'self');
    setActiveSessionId(record.result.sessionId ?? '');
    setTarotQuestion(record.result.question);
    setError('');
    setStep('theater');
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 80);
  }, []);

  useEffect(() => {
    const record = readDailyAnalysis<TarotDailyResult>('tarot');
    if (!record) return;
    setDailyRecord(record);
    setTarotQuestion(record.result.question);
  }, []);

  const beginShuffle = useCallback(async () => {
    if (isGenerating) return;

    const existingDaily = readDailyAnalysis<TarotDailyResult>('tarot');
    if (existingDaily) {
      restoreDailyRecord(existingDaily);
      return;
    }

    const targetMode = getAnalysisIdentityTarget();
    if (!targetMode) {
      setError(getIdentityRequiredMessage());
      return;
    }

    const question = tarotQuestion.trim();
    if (question.length < 4) {
      setError('請輸入至少 4 個字，讓塔羅知道你真正想問的一件事。');
      return;
    }

    setError('');
    setSelectedDeckCards([]);
    setIsGenerating(true);
    setIsShuffling(true);
    const shuffleStartedAt = Date.now();

    try {
      const scope: TarotReadingScope = targetMode === 'guest' ? 'other' : 'self';
      const shuffle = await requestTarotShuffle({
        categoryId: 'custom',
        question,
        scope,
        spreadType: DRAW_SPREAD,
      });

      const nextDeck = shuffle.shuffleSequence.map((deckCard) => ({
        deckKey: deckCard.deckKey,
        cardId: deckCard.cardId,
        orientation: deckCard.orientation,
        order: deckCard.shuffleOrder,
      }));

      // 洗牌演出至少完整播放 3.4 秒，讓客戶親眼看到 78 張牌交錯洗切（純視覺，順序早由後端定案）
      const MIN_SHUFFLE_SHOW_MS = 3400;
      const elapsed = Date.now() - shuffleStartedAt;
      if (elapsed < MIN_SHUFFLE_SHOW_MS) {
        await new Promise((resolve) => window.setTimeout(resolve, MIN_SHUFFLE_SHOW_MS - elapsed));
      }

      setDeck(nextDeck);
      setActiveQuestion(question);
      setActiveScope(scope);
      setActiveSessionId(shuffle.sessionId);
      setStep('theater');
      const nextRecord = saveDailyAnalysis<TarotDailyResult>('tarot', { question, deck: nextDeck, scope, sessionId: shuffle.sessionId });
      if (nextRecord) setDailyRecord(nextRecord);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '塔羅洗牌暫時失敗，請重新嘗試。');
    } finally {
      setIsGenerating(false);
      setIsShuffling(false);
    }
  }, [isGenerating, restoreDailyRecord, tarotQuestion]);

  const resetExperience = useCallback(() => {
    setStep('ready_to_draw');
    setDeck([]);
    setSelectedDeckCards([]);
    setActiveQuestion('');
    setActiveScope('self');
    setActiveSessionId('');
    setError('');
    setTarotQuestion('');
    setIsGenerating(false);
  }, []);

  return (
    <main className="min-h-screen bg-[color:var(--deep)] px-4 py-8 text-[color:var(--text-main)] sm:px-6 lg:px-8">
      {/* 真實洗牌演出層（2026-08-12）：78 張牌背交錯洗切，順序仍由後端亂數決定 */}
      {isShuffling && (
        <div className="tarot-shuffle-overlay" role="status" aria-live="polite" aria-label="78 張塔羅牌洗牌中">
          <div className="tarot-shuffle-overlay__stage" aria-hidden="true">
            {Array.from({ length: 14 }).map((_, index) => (
              <span
                key={index}
                className="tarot-shuffle-overlay__card"
                style={{ animationDelay: `${index * 0.11}s`, zIndex: (index * 5) % 14 }}
              >
                <img src={TAROT_CARD_BACK_URL} alt="" />
                <span className="tarot-shuffle-overlay__gem" />
              </span>
            ))}
          </div>
          <p className="tarot-shuffle-overlay__title">78 張牌洗牌中</p>
          <p className="tarot-shuffle-overlay__sub">亂數交錯洗切，請稍候幾秒…</p>
          <div className="tarot-shuffle-overlay__bar" aria-hidden="true"><span /></div>
        </div>
      )}
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="feature-home-link feature-home-link--cyan shrink-0">
            返回首頁
          </Link>
          <span className="hidden rounded-full border border-amber-200/25 bg-amber-300/10 px-4 py-2 text-xs font-black tracking-[0.22em] text-amber-100">
            塔羅抽牌
          </span>
        </div>

        {step === 'ready_to_draw' && (
          <div className="tarot-entry-two-card-grid">
          <section className="fortune-card tarot-experience-hero tarot-experience-hero--primary border-cyan-200/25 p-5 sm:p-7">
            <div className="tarot-experience-copy">
                {/* 主標視覺強化（2026-08-12 依指示）：超大置中主標，強烈視覺衝擊 */}
                <h1 className="tarot-brand-mark" aria-label="古老塔羅牌">
                  <span className="tarot-brand-mark__ai">古老</span>
                  <span className="tarot-brand-mark__name">塔羅牌</span>
                </h1>
                <div className="tarot-brand-divider" aria-hidden="true">
                  <span />
                  <i />
                  <span />
                </div>
                <form className="tarot-question-entry mt-4" onSubmit={(event) => { event.preventDefault(); void beginShuffle(); }}>
                  <div className="tarot-question-entry__label-row">
                    <label htmlFor="tarot-question-entry">
                      今天想問什麼？
                    </label>
                    <span>{trimmedQuestionLength}/160</span>
                  </div>
                  <textarea
                    id="tarot-question-entry"
                    value={tarotQuestion}
                    onChange={(event) => {
                      setTarotQuestion(event.target.value);
                      if (error) setError('');
                    }}
                    maxLength={160}
                    rows={4}
                    placeholder="說出或寫下你的問題，例如：我今天的任務能完成嗎？"
                    className="tarot-question-entry__textarea"
                  />
                  <p className={`tarot-question-entry__field-hint ${questionReady ? 'tarot-question-entry__field-hint--ready' : ''}`}>
                    {questionReady
                      ? '問題已建立，可以開始洗牌。'
                      : '請輸入至少 4 個字。'}
                  </p>
                  <IdentitySplitSelector compact className="mt-3" nextStepLabel="接著開始洗牌" />
                  {error && (
                    <p role="alert" className="mt-4 rounded-2xl border border-rose-300/30 bg-rose-950/25 px-4 py-3 text-sm font-bold leading-7 text-rose-100">
                      {error}
                    </p>
                  )}
                  <div className="tarot-question-entry__actions mt-3">
                    <button
                      type="submit"
                      disabled={isGenerating || (!dailyRecord && !questionReady)}
                      className={`tarot-question-entry__action tarot-question-entry__submit ${questionReady || dailyRecord ? 'tarot-question-entry__submit--ready' : 'tarot-question-entry__submit--locked'}`}
                    >
                      <span className="tarot-question-entry__action-icon" aria-hidden="true">◈</span>
                      <span>{submitLabel}</span>
                    </button>
                  </div>
                </form>
            </div>
          </section>

          </div>
        )}

        {step === 'theater' && (
          <TarotOriginalFortuneTeller
            deck={deck}
            cardsById={cardsById}
            question={activeQuestion}
            scope={activeScope}
            sessionId={activeSessionId}
            onReset={resetExperience}
            onComplete={setSelectedDeckCards}
          />
        )}

        <footer className="tarot-license-footer">
          <p>牌面：1909 年 Pamela Colman Smith 繪製之 Rider-Waite-Smith 原版掃描，取自 Wikimedia Commons，公有領域。</p>
          <p>牌義原文：偉特相關文獻之公有領域本，Project Gutenberg #43548《The Illustrated Key to the Tarot》。</p>
          <p>
            <Link href="/tarot-license">查看授權與出處</Link>
            {' · '}
            <a href="/THIRD_PARTY_NOTICES.txt">THIRD_PARTY_NOTICES.txt</a>
          </p>
        </footer>
      </div>
    </main>
  );
}
