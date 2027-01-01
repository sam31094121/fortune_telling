/**
 * 典籍原句的顯示用斷句。只決定畫面換行位置，不改登記原文。
 * 各段相接必須與原文逐字相同；對不上就回 null，畫面維持原本換行。
 */

const QUOTE_DISPLAY_SEGMENTS: Readonly<Record<string, readonly string[]>> = {
  // 周易注疏・同人卦辭。原文無句讀，斷在卦名／亨／利涉大川／利君子貞。
  '13-0': ['同人于野', '亨', '利渉大川', '利君子貞'],
};

export function registeredQuoteDisplaySegments(quoteId: string): readonly string[] | null {
  const segments = QUOTE_DISPLAY_SEGMENTS[quoteId];
  return segments && segments.length > 0 ? segments : null;
}

export function displaySegmentsForQuote(quoteId: string, quote: string): readonly string[] | null {
  if (typeof quoteId !== 'string' || typeof quote !== 'string' || !quote) return null;
  const segments = registeredQuoteDisplaySegments(quoteId);
  if (!segments) return null;
  if (segments.some((part) => typeof part !== 'string' || part.length === 0)) return null;
  if (segments.join('') !== quote) return null;
  return segments;
}

export function displaySegmentsForExactQuote(quote: string): readonly string[] | null {
  if (typeof quote !== 'string' || !quote) return null;
  for (const [quoteId, segments] of Object.entries(QUOTE_DISPLAY_SEGMENTS)) {
    if (segments.join('') === quote) {
      return displaySegmentsForQuote(quoteId, quote);
    }
  }
  return null;
}

export function listRegisteredQuoteDisplaySegmentIds(): readonly string[] {
  return Object.keys(QUOTE_DISPLAY_SEGMENTS);
}
