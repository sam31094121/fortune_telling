/**
 * 鬼魅阿修羅解說卡｜組卡
 * 只組裝已登記且核對通過的資料，不產生新句子。
 */

import {
  ASURA_EXPLAIN_NO_CLASSIC,
  ASURA_EXPLAIN_OPENING,
  ASURA_EXPLAIN_SOURCE_HEADING,
  ASURA_EXPLAIN_UNAVAILABLE,
  type AsuraExplainCardInput,
  type AsuraExplainCardView,
  type AsuraExplainResolvedSource,
} from './types';
import {
  AsuraExplainWordingError,
  lookupRegisteredExplainSource,
  validateAsuraExplainCard,
} from './validate';

function blocked(
  message: typeof ASURA_EXPLAIN_NO_CLASSIC | typeof ASURA_EXPLAIN_UNAVAILABLE,
): AsuraExplainCardView {
  return { status: 'blocked', message };
}

export function buildAsuraExplainCard(input: AsuraExplainCardInput | null | undefined): AsuraExplainCardView {
  if (!input) return blocked(ASURA_EXPLAIN_NO_CLASSIC);

  try {
    const checked = validateAsuraExplainCard(input);
    if (!checked.ok) {
      if (checked.reason === 'missing-source' || checked.reason === 'missing-quote' || checked.reason === 'quote-mismatch' || checked.reason === 'empty-sources') {
        return blocked(ASURA_EXPLAIN_NO_CLASSIC);
      }
      return blocked(ASURA_EXPLAIN_UNAVAILABLE);
    }
  } catch (error) {
    if (error instanceof AsuraExplainWordingError) {
      return blocked(ASURA_EXPLAIN_UNAVAILABLE);
    }
    return blocked(ASURA_EXPLAIN_UNAVAILABLE);
  }

  const resolved: AsuraExplainResolvedSource[] = [];
  for (const source of input.sources) {
    const hit = lookupRegisteredExplainSource(source.id);
    if (!hit || !hit.quotes.includes(source.quote)) {
      return blocked(ASURA_EXPLAIN_NO_CLASSIC);
    }
    resolved.push({
      id: hit.id,
      title: hit.title,
      chapter: hit.chapter,
      quote: source.quote,
      edition: hit.edition,
      url: hit.url,
      tradition: hit.tradition,
    });
  }

  if (resolved.length === 0) return blocked(ASURA_EXPLAIN_NO_CLASSIC);

  const firstSource = resolved[0];
  const rest = resolved.slice(1);
  const method = input.method ?? 'classic';
  const honesty = method === 'classic' ? (input.honesty?.trim() || null) : String(input.honesty ?? '').trim();

  return {
    status: 'ready',
    opening: ASURA_EXPLAIN_OPENING,
    firstLine: `${ASURA_EXPLAIN_OPENING}${input.conclusion}`,
    conclusion: input.conclusion,
    honesty: honesty || null,
    method,
    sources: [firstSource, ...rest],
    sourceHeading: ASURA_EXPLAIN_SOURCE_HEADING,
  };
}
