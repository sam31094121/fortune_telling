'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { newHomeTrustEventId } from '@/lib/home-trust-sync';
import HomeTranslatedText from '@/components/HomeTranslatedText';
import styles from './HomeGuestbook.module.css';

type Message = {
  id: string;
  body: string;
  timeLabel: string;
  mine: boolean;
  avatar: { symbol: string; label: string; color: string };
};

/**
 * 首頁不記名公開留言板。
 * 前端只負責顯示與送出：驗證、擋個資、限速、時間文字全部由 /api/guestbook 後端算好。
 * 沒有留言就顯示明確的空狀態，不放任何假留言。
 *
 * enhancedFeedback（2026-12-23）：只在 /ziwei-bazi-shensha 獨立頁開啟的加強回饋——
 * 沒填內容時顯示友善提示、送出中按鈕忙碌狀態、成功時「✓ 留言已送出！」並短暫高亮剛送出的那則、
 * 預留提示高度避免跳動。首頁不傳這個參數，畫面與行為完全維持原本樣子。
 */
export default function HomeGuestbook({ enhancedFeedback = false }: { enhancedFeedback?: boolean } = {}) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [body, setBody] = useState('');
  const [trap, setTrap] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const submission = useRef<{ body: string; id: string } | null>(null);
  const sendingRef = useRef(false);
  const highlightTimer = useRef<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/guestbook', { cache: 'no-store' });
      const data = (await res.json()) as { messages?: Message[]; error?: string };
      if (!res.ok || !data.messages) throw new Error(data.error);
      setMessages(data.messages);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error && err.message ? err.message : '暫時無法取得留言');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => () => { if (highlightTimer.current) window.clearTimeout(highlightTimer.current); }, []);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (enhancedFeedback) {
      if (sendingRef.current) return; // 防連點：送出中再按不會重複送出
      if (!body.trim()) {
        setFeedback({ kind: 'error', text: '請先寫下留言內容，再按「送出留言」。' });
        return;
      }
      sendingRef.current = true;
    }
    setSending(true);
    setFeedback(null);
    try {
      if (submission.current?.body !== body) submission.current = { body, id: newHomeTrustEventId() };
      const res = await fetch('/api/guestbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body, website: trap, requestId: submission.current.id }),
      });
      const data = (await res.json()) as { messages?: Message[]; error?: string };
      if (!res.ok) {
        setFeedback({ kind: 'error', text: data.error ?? '送出失敗，請稍後再試。' });
        return;
      }
      submission.current = null;
      const sentBody = body.trim();
      const before = new Set((messages ?? []).map((m) => m.id));
      setBody('');
      if (data.messages) setMessages(data.messages);
      if (enhancedFeedback) {
        setFeedback({ kind: 'ok', text: '✓ 留言已送出！謝謝你的留言。' });
        const fresh = (data.messages ?? []).find((m) => !before.has(m.id) && m.mine && m.body.trim() === sentBody)
          ?? (data.messages ?? []).find((m) => !before.has(m.id));
        if (fresh) {
          setHighlightId(fresh.id);
          if (highlightTimer.current) window.clearTimeout(highlightTimer.current);
          highlightTimer.current = window.setTimeout(() => setHighlightId(null), 4000);
        }
      } else {
        setFeedback({ kind: 'ok', text: '已送出，謝謝你的留言。' });
      }
    } catch {
      setFeedback({ kind: 'error', text: '送出失敗，請檢查網路後再試。' });
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const feedbackNode = feedback ? (
    <p className={feedback.kind === 'ok' ? styles.ok : styles.error} role={feedback.kind === 'error' ? 'alert' : 'status'}>{feedback.text}</p>
  ) : null;

  return (
    <section className={styles.wrap} aria-label="留言板" data-home-guestbook data-enhanced={enhancedFeedback ? 'true' : undefined}>
      <div className={styles.card}>
        <h2 className={styles.title}><HomeTranslatedText text="留言板" /></h2>
        <p className={styles.sub}>
          <HomeTranslatedText text="不用登入、不用留名字，同一個網路連線會有自己固定的匿名頭像。留言是公開的，請不要留下電話、Email 或出生年月日。" />
        </p>

        <form onSubmit={onSubmit} className={styles.form} noValidate={enhancedFeedback || undefined} aria-busy={enhancedFeedback ? sending : undefined}>
          <label htmlFor="guestbook-body" className={styles.srOnly}>留言內容</label>
          <textarea
            id="guestbook-body"
            className={styles.textarea}
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              if (enhancedFeedback && feedback?.kind === 'error' && e.target.value.trim()) setFeedback(null);
            }}
            maxLength={200}
            rows={3}
            placeholder="寫下你的使用心得（最多 200 字）"
            required
          />
          {/* 蜜罐：真人看不到也跳不進來；機器人會填 */}
          <input
            className={styles.trap}
            type="text"
            name="website"
            value={trap}
            onChange={(e) => setTrap(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
          />
          <button type="submit" className={styles.button} disabled={sending} data-sending={enhancedFeedback && sending ? 'true' : undefined}>
            {sending ? '送出中…' : '送出留言'}
          </button>
          {enhancedFeedback ? (
            <div className={styles.feedbackSlot} aria-live="polite" data-guestbook-feedback>{feedbackNode}</div>
          ) : feedbackNode}
        </form>

        {loadError ? (
          <p className={styles.empty} role="status">{loadError}</p>
        ) : messages === null ? (
          <p className={styles.empty}>讀取中…</p>
        ) : messages.length === 0 ? (
          <p className={styles.empty}>目前還沒有留言，歡迎留下第一則。</p>
        ) : (
          <ul className={styles.list}>
            {messages.map((m) => (
              <li key={m.id} className={highlightId === m.id ? `${styles.item} ${styles.itemNew}` : styles.item} data-new={highlightId === m.id ? 'true' : undefined}>
                <span className={styles.avatar} style={{ background: m.avatar.color }} aria-hidden="true">{m.avatar.symbol}</span>
                <div className={styles.bubble}>
                  <div className={styles.who}>
                    <span className={styles.name}>{m.avatar.label}</span>
                    {m.mine ? <span className={styles.me}>你</span> : null}
                    {highlightId === m.id ? <span className={styles.newTag}>剛剛送出</span> : null}
                    <span className={styles.time}>{m.timeLabel}</span>
                  </div>
                  <p className={styles.text}>{m.body}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
