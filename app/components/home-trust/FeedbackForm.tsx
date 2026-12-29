/**
 * 首頁信任統計 — 回饋表單組件
 *
 * 功能：
 * - 可選留言框
 * - 快速分類選項（不認同時）
 * - 自動分類
 * - 送出 + 成功訊息
 */

'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { FEEDBACK_MESSAGES } from '@/lib/home-trust/feedback/feedback.types';
import type { FeedbackVote } from '@/lib/home-trust/feedback/feedback.types';
import { saveHomeTrustLocalFeedback } from '@/lib/home-trust-local-fallback';
import { newHomeTrustEventId } from '@/lib/home-trust-sync';

interface FeedbackFormProps {
  vote: FeedbackVote;
  onSubmit: () => void;
  onClose: () => void;
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 10050,
  padding: 16,
};

const dialogStyle: React.CSSProperties = {
  background: 'white',
  borderRadius: 12,
  padding: 24,
  maxWidth: 400,
  width: '100%',
  boxShadow: '0 4px 16px rgba(0, 0, 0, 0.15)',
  maxHeight: '90vh',
  overflowY: 'auto',
  color: '#333',
};

export default function FeedbackForm({
  vote,
  onSubmit,
  onClose,
}: FeedbackFormProps) {
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [savedLocally, setSavedLocally] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  const isDisagree = vote === 'DISAGREE';
  const quickOptions = isDisagree
    ? FEEDBACK_MESSAGES.QUICK_OPTIONS_DISAGREE
    : [];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!message.trim()) {
      alert('請寫下你的想法');
      return;
    }

    setLoading(true);

    const clientId = newHomeTrustEventId();
    const payload = {
      vote,
      message: message.trim(),
      category: selectedOption,
      deviceType: getDeviceType(),
      clientId,
    };

    const finishOk = () => {
      setSubmitted(true);
      setSavedLocally(false);
      setTimeout(() => {
        onSubmit();
        onClose();
      }, 2000);
    };

    const keepLocally = () => {
      try {
        saveHomeTrustLocalFeedback(window.localStorage, {
          clientId,
          vote,
          message: payload.message,
          category: selectedOption,
        });
      } catch {
        saveHomeTrustLocalFeedback(null, {
          clientId,
          vote,
          message: payload.message,
          category: selectedOption,
        });
      }
      setSavedLocally(true);
      setSubmitted(false);
    };

    try {
      const response = await fetch('/api/home-trust/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let data: { success?: boolean } | null = null;
      try { data = await response.json(); } catch { data = null; }

      if (response.ok && data?.success) {
        finishOk();
      } else {
        keepLocally();
      }
    } catch {
      keepLocally();
    } finally {
      setLoading(false);
    }
  }

  function getDeviceType(): 'mobile' | 'tablet' | 'desktop' {
    const width = window.innerWidth;
    if (width < 768) return 'mobile';
    if (width < 1024) return 'tablet';
    return 'desktop';
  }

  if (typeof document === 'undefined') return null;

  if (submitted) {
    return createPortal(
      <div className="feedback-overlay" style={overlayStyle} onClick={onClose}>
        <div className="feedback-dialog" style={{ ...dialogStyle, padding: '40px 24px', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
          <div className="success-icon" style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
          <div className="success-message" style={{ fontSize: 14, lineHeight: 1.6, color: '#333', whiteSpace: 'pre-line' }}>
            {FEEDBACK_MESSAGES.SUCCESS}
          </div>
        </div>
      </div>,
      document.body,
    );
  }

  if (savedLocally) {
    return createPortal(
      <div className="feedback-overlay" style={overlayStyle} onClick={onClose}>
        <div className="feedback-dialog" style={{ ...dialogStyle, padding: '32px 24px', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
          <div className="local-save-message" style={{ fontSize: 14, lineHeight: 1.7, color: '#333' }}>
            {FEEDBACK_MESSAGES.SAVED_LOCALLY}
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              marginTop: 20,
              padding: '10px 18px',
              borderRadius: 6,
              border: '1px solid #ddd',
              background: '#f5f5f5',
              color: '#333',
              cursor: 'pointer',
              fontSize: 14,
            }}
          >
            關閉
          </button>
        </div>
      </div>,
      document.body,
    );
  }

  return createPortal(
    <div className="feedback-overlay" style={overlayStyle} onClick={onClose}>
      <div className="feedback-dialog" style={dialogStyle} onClick={e => e.stopPropagation()}>
        <div className="form-title" style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, color: '#333' }}>
          {isDisagree ? '你覺得哪裡可以更好？' : '謝謝你的認同'}
        </div>

        {isDisagree && (
          <div className="quick-options" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
            {quickOptions.map(option => (
              <button
                key={option}
                type="button"
                className={`quick-option ${selectedOption === option ? 'selected' : ''}`}
                onClick={() => setSelectedOption(option)}
                style={{
                  padding: '8px 12px',
                  border: selectedOption === option ? '1px solid #2e7fd9' : '1px solid #ddd',
                  borderRadius: 4,
                  background: selectedOption === option ? '#4a9eff' : 'white',
                  color: selectedOption === option ? 'white' : '#333',
                  cursor: 'pointer',
                  fontSize: 12,
                }}
              >
                {option}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label" style={{ display: 'block', fontSize: 12, color: '#666', marginBottom: 8 }}>
              {FEEDBACK_MESSAGES.MESSAGE_PLACEHOLDER}
            </label>
            <textarea
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder={FEEDBACK_MESSAGES.MESSAGE_PLACEHOLDER}
              maxLength={500}
              disabled={loading}
              style={{
                width: '100%',
                padding: 12,
                border: '1px solid #ddd',
                borderRadius: 6,
                fontFamily: 'inherit',
                fontSize: 14,
                resize: 'vertical',
                minHeight: 100,
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div className="form-actions" style={{ display: 'flex', gap: 12 }}>
            <button
              type="submit"
              className="submit-button"
              disabled={loading || !message.trim()}
              style={{
                flex: 1,
                padding: 12,
                borderRadius: 6,
                border: 'none',
                cursor: loading || !message.trim() ? 'not-allowed' : 'pointer',
                fontSize: 14,
                background: '#4a9eff',
                color: 'white',
                opacity: loading || !message.trim() ? 0.6 : 1,
              }}
            >
              {loading ? '送出中...' : '送出'}
            </button>
            <button
              type="button"
              className="cancel-button"
              onClick={onClose}
              disabled={loading}
              style={{
                flex: 1,
                padding: 12,
                borderRadius: 6,
                border: '1px solid #ddd',
                cursor: 'pointer',
                fontSize: 14,
                background: '#f5f5f5',
                color: '#333',
              }}
            >
              取消
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
