/**
 * 首頁信任統計 — 回饋資料庫層
 *
 * 鐵律：
 * - 所有意見只進私密後台系統
 * - 不公開任何使用者回饋
 * - 無法識別個人身份
 * - 與計數系統完全分離
 */

import 'server-only';

import { getVisitorSupabaseClient } from '@/lib/visitor-counter';
import type {
  HomeFeedback,
  FeedbackSubmitRequest,
  FeedbackSubmitResult,
  FeedbackStats,
  FeedbackStatus,
  FeedbackCategory,
} from './feedback.types';

const CLIENT_ID_PATTERN = /^[0-9a-zA-Z._:-]{8,80}$/;
const SAVE_FAILURE_MESSAGE = '回饋暫時未能保存，請稍後重試。';
const SAVE_SUCCESS_MESSAGE = '回饋已收到，感謝你的意見。';

type FeedbackRow = {
  id: string;
  vote: HomeFeedback['vote'];
  message: string | null;
  category: FeedbackCategory | null;
  status: FeedbackStatus;
  device_type: HomeFeedback['deviceType'] | null;
  allow_contact: boolean | null;
  created_at: string;
};

type SupabaseErrorLike = {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
};

function nowIso() {
  return new Date().toISOString();
}

function saveFailure(): FeedbackSubmitResult {
  return {
    success: false,
    timestamp: nowIso(),
    message: SAVE_FAILURE_MESSAGE,
  };
}

function saveSuccess(feedbackId: string, timestamp = nowIso()): FeedbackSubmitResult {
  return {
    success: true,
    feedbackId,
    timestamp,
    message: SAVE_SUCCESS_MESSAGE,
  };
}

function resolveFeedbackId(request: FeedbackSubmitRequest): string {
  const clientId = typeof request.clientId === 'string' && CLIENT_ID_PATTERN.test(request.clientId)
    ? request.clientId
    : '';
  return clientId || generateFeedbackId();
}

function isDuplicateKeyError(error: SupabaseErrorLike | null | undefined): boolean {
  if (!error) return false;
  if (error.code === '23505') return true;
  const text = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
  return text.includes('duplicate key') || text.includes('unique constraint');
}

function emptyStats(): FeedbackStats {
  return {
    totalFeedback: 0,
    agreeCount: 0,
    disagreeCount: 0,
    byCategory: {
      CONTENT_ACCURACY: 0,
      FEATURE_SUGGESTION: 0,
      USABILITY: 0,
      DISPLAY: 0,
      SPEED: 0,
      OTHER: 0,
    },
    byStatus: {
      NEW: 0,
      REVIEWED: 0,
      ACTIONED: 0,
      ARCHIVED: 0,
    },
    unreviewed: 0,
  };
}

/**
 * 新增回饋到私密後台系統
 *
 * 不會回傳給前端任何其他使用者的意見
 */
export async function saveFeedback(
  request: FeedbackSubmitRequest
): Promise<FeedbackSubmitResult> {
  try {
    const client = getVisitorSupabaseClient();
    if (!client) {
      console.error('[HomeTrust-Feedback] Failed to save feedback: missing database configuration');
      return saveFailure();
    }

    const feedbackId = resolveFeedbackId(request);
    const row = {
      id: feedbackId,
      vote: request.vote,
      message: request.message || '',
      category: request.category ?? null,
      status: 'NEW' as const,
      device_type: request.deviceType ?? null,
      allow_contact: request.allowContact || false,
    };

    const { error } = await client
      .from('home_feedback')
      .upsert(row, { onConflict: 'id', ignoreDuplicates: true });

    if (error && !isDuplicateKeyError(error)) {
      console.error('[HomeTrust-Feedback] Failed to save feedback:', error.code || error.message || 'unknown');
      return saveFailure();
    }

    return saveSuccess(feedbackId);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[HomeTrust-Feedback] Failed to save feedback:', errorMessage);
    return saveFailure();
  }
}

/**
 * 自動分類回饋（基於關鍵字）
 */
export function autoClassifyFeedback(message: string): FeedbackCategory {
  const lowerMessage = message.toLowerCase();

  if (
    lowerMessage.includes('不準') ||
    lowerMessage.includes('不對') ||
    lowerMessage.includes('錯誤')
  ) {
    return 'CONTENT_ACCURACY';
  }

  if (
    lowerMessage.includes('功能') ||
    lowerMessage.includes('建議') ||
    lowerMessage.includes('想要')
  ) {
    return 'FEATURE_SUGGESTION';
  }

  if (
    lowerMessage.includes('操作') ||
    lowerMessage.includes('不好用') ||
    lowerMessage.includes('複雜')
  ) {
    return 'USABILITY';
  }

  if (
    lowerMessage.includes('畫面') ||
    lowerMessage.includes('顯示') ||
    lowerMessage.includes('排版')
  ) {
    return 'DISPLAY';
  }

  if (
    lowerMessage.includes('慢') ||
    lowerMessage.includes('卡') ||
    lowerMessage.includes('延遲')
  ) {
    return 'SPEED';
  }

  return 'OTHER';
}

/**
 * 取得回饋統計（後台只讀）
 */
export async function getFeedbackStats(): Promise<FeedbackStats> {
  try {
    const stats = await queryFeedbackStats();

    return stats;
  } catch (error) {
    console.error('[HomeTrust-Feedback] Failed to get stats:', error);

    return emptyStats();
  }
}

/**
 * 更新回饋狀態（後台用）
 */
export async function updateFeedbackStatus(
  feedbackId: string,
  status: FeedbackStatus
): Promise<boolean> {
  try {
    const client = getVisitorSupabaseClient();
    if (!client) return false;

    const { error } = await client
      .from('home_feedback')
      .update({ status })
      .eq('id', feedbackId);

    if (error) {
      console.error('[HomeTrust-Feedback] Failed to update status:', error.code || error.message || 'unknown');
      return false;
    }

    return true;
  } catch (error) {
    console.error('[HomeTrust-Feedback] Failed to update status:', error);
    return false;
  }
}

function generateFeedbackId(): string {
  return `fb_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

async function queryFeedbackStats(): Promise<FeedbackStats> {
  const client = getVisitorSupabaseClient();
  if (!client) return emptyStats();

  const { data, error } = await client
    .from('home_feedback')
    .select('vote, category, status');

  if (error || !Array.isArray(data)) {
    throw new Error(error?.message || 'unavailable');
  }

  const stats = emptyStats();
  for (const feedback of data as Array<Pick<FeedbackRow, 'vote' | 'category' | 'status'>>) {
    stats.totalFeedback += 1;
    if (feedback.vote === 'AGREE') stats.agreeCount += 1;
    if (feedback.vote === 'DISAGREE') stats.disagreeCount += 1;
    if (feedback.category && feedback.category in stats.byCategory) {
      stats.byCategory[feedback.category] += 1;
    }
    if (feedback.status && feedback.status in stats.byStatus) {
      stats.byStatus[feedback.status] += 1;
    }
  }
  stats.unreviewed = stats.byStatus.NEW;
  return stats;
}
