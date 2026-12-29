'use client';
import { useState } from 'react';
import FeedbackForm from '@/app/components/home-trust/FeedbackForm';
import { useHomeVote } from './useHomeTrust';
import { HOME_TRUST_STATUS_SLOT_STYLE } from '@/lib/home-trust-sync';

export default function AiTrustFeedback({ className = '' }: { className?: string }) {
  const { counts, message, busy, vote, lastVote, statusNote } = useHomeVote();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const feedbackVote = lastVote === 'disagree' ? 'DISAGREE' : 'AGREE';
  const countsReady = Boolean(counts);

  return (
    <section className={`${className} home-ai-feedback-card home-ai-feedback-card--feedback`}>
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="min-w-0 text-left">
          <p className="text-[10px] font-black uppercase leading-none tracking-[0.16em] text-amber-100/95 sm:text-xs">回饋校準</p>
          <p className="mt-1 text-[9px] font-medium leading-tight text-[color:var(--text-sub)] sm:text-[10px]">認同或不認同，擇一送出即可</p>
        </div>
      </div>
      <div className="mt-2 grid min-w-0 grid-cols-2 gap-1 sm:gap-1.5">
        <div className="home-ai-feedback-stat home-ai-feedback-stat--like">
          <p className="text-[9px] font-bold leading-none text-amber-100/80">認同</p>
          <p className="top-feedback-count relative mt-1 text-sm font-bold leading-tight text-amber-100" style={{ minHeight: '1.25em', width: '100%', textAlign: 'center' }}>{countsReady ? counts!.agreeCount : message ? '暫時無法取得' : '載入中'}</p>
        </div>
        <div className="home-ai-feedback-stat home-ai-feedback-stat--disagree">
          <p className="text-[9px] font-bold leading-none text-cyan-100/80">不認同</p>
          <p className="top-feedback-count relative mt-1 text-sm font-bold leading-tight text-cyan-100" style={{ minHeight: '1.25em', width: '100%', textAlign: 'center' }}>{countsReady ? counts!.disagreeCount : message ? '暫時無法取得' : '載入中'}</p>
        </div>
      </div>
      <div className="mt-2 grid min-w-0 grid-cols-2 gap-1 sm:gap-1.5">
        <button type="button" disabled={busy || !countsReady} onClick={() => void vote('agree')} aria-label="我認同" className={`home-ai-feedback-action home-ai-feedback-action--like${lastVote === 'agree' ? ' home-ai-feedback-action--selected' : ''}`}><span aria-hidden="true">👍</span><span>我認同</span></button>
        <button type="button" disabled={busy || !countsReady} onClick={() => void vote('disagree')} aria-label="我不認同" className={`home-ai-feedback-action home-ai-feedback-action--disagree${lastVote === 'disagree' ? ' home-ai-feedback-action--selected' : ''}`}><span aria-hidden="true">👎</span><span>我不認同</span></button>
      </div>
      <button
        type="button"
        onClick={() => setFeedbackOpen(true)}
        aria-label="意見回饋"
        className="mt-2 w-full rounded-full border border-amber-200/25 bg-white/5 px-2 py-1.5 text-[10px] font-bold leading-none text-amber-50/90 sm:text-xs"
      >
        意見回饋
      </button>
      <p data-home-trust-status data-home-trust-offline={statusNote.trim() ? 'yes' : 'no'} style={HOME_TRUST_STATUS_SLOT_STYLE}>{statusNote}</p>
      {message && <p role="status" className="mt-2 text-xs">{message}</p>}
      {feedbackOpen && (
        <FeedbackForm
          vote={feedbackVote}
          onSubmit={() => setFeedbackOpen(false)}
          onClose={() => setFeedbackOpen(false)}
        />
      )}
    </section>
  );
}
