import { NextRequest, NextResponse } from 'next/server';
import { lockedCardGuard, sameOrigin, checkAPIRateLimit } from '@/lib/dual-chart-auth';
import { calculateDualChart } from '@/lib/dual-chart';
import { DUAL_CHART_PASSWORD_REQUIRED } from '@/lib/dual-chart-password-toggle';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) => NextResponse.json(body, {
  status,
  headers: {
    'Cache-Control': 'no-store',
    ...headers,
  }
});

export async function POST(request: NextRequest) {
  // ========== 安全防護第一層：速率限制 ==========
  const rateLimitCheck = checkAPIRateLimit(request);
  const rateLimitHeaders: Record<string, string> = {
    'X-RateLimit-Limit': String(10),
    'X-RateLimit-Remaining': String(rateLimitCheck.remaining),
    'X-RateLimit-Reset': String(Math.floor(Date.now() / 1000) + rateLimitCheck.resetSeconds),
  };

  if (!rateLimitCheck.allowed) {
    return reply(
      { error: '請求過於頻繁，請稍後再試。' },
      429,
      rateLimitHeaders
    );
  }

  // ========== 安全防護第二層：同源檢查 ==========
  if (!sameOrigin(request)) return reply({ error: '請從本站開啟。' }, 403);

  // ========== 安全防護第二點五層：密碼 session（與頁面同一組，沒輸入密碼就不能直接呼叫） ==========
  // 密碼暫時關閉時略過；改回 DUAL_CHART_PASSWORD_REQUIRED=true 即恢復守門。
  const locked = DUAL_CHART_PASSWORD_REQUIRED ? lockedCardGuard(request) : null;
  if (locked) return locked as NextResponse;

  try {
    // ========== 安全防護第三層：請求驗證 ==========
    const contentLength = request.headers.get('content-length');
    if (contentLength) {
      const length = parseInt(contentLength, 10);
      if (isNaN(length) || length <= 0) {
        return reply({ error: '請求格式不正確。' }, 400);
      }
    }

    const text = await request.text();

    // 檢查內容長度
    if (text.length > 2048) return reply({ error: '輸入內容過長。' }, 400);

    // 檢查內容是否為空
    if (text.length === 0) return reply({ error: '請求內容不能為空。' }, 400);

    // ========== 安全防護第四層：JSON 驗證 ==========
    let input: Record<string, unknown>;
    try {
      input = JSON.parse(text) as Record<string, unknown>;
    } catch (err) {
      return reply({ error: '資料格式無法讀取，請重新送出一次。' }, 400);
    }
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return reply({ error: '資料格式無法讀取，請重新送出一次。' }, 400);
    }

    // ========== 安全防護第五層：數據完整性檢查 ==========
    if (!input.birthDate || typeof input.birthDate !== 'string') {
      return reply({ error: '缺少必要數據：出生日期。' }, 400);
    }

    const result = calculateDualChart(input);

    // ========== 客戶響應（隱藏技術細節） ==========
    // 只返回最終命盤結果，不返回：
    // - 製作過程
    // - 使用的演算法細節
    // - 來源或授權信息
    // - 中間計算步驟
    return reply({ data: result }, 200, rateLimitHeaders);
  } catch (error) {
    // calculateDualChart 的輸入檢查都是中文訊息（客人可修正 → 400）；
    // 其他（程式或套件丟出的英文例外）屬系統問題 → 500，不把技術字串給客人。
    const message = typeof (error as { message?: unknown })?.message === 'string' ? (error as { message: string }).message : '';
    if (message && /[\u3400-\u9fff]/.test(message)) return reply({ error: message }, 400, rateLimitHeaders);
    console.error('[dual-chart] calculation failed');
    return reply({ error: '命盤暫時沒有排出來，請稍後再試一次。' }, 500, rateLimitHeaders);
  }
}
