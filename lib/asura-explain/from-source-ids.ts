/**
 * 只依已登記來源 id 組解說卡。
 * 結論必須是該來源的登記原文；查無原文時回傳誠實句。
 */

import { buildAsuraExplainCard } from './build-card';
import {
  ASURA_EXPLAIN_NO_CLASSIC,
  ASURA_EXPLAIN_OPENING,
  type AsuraExplainCardView,
  type AsuraExplainSourceInput,
} from './types';
import { lookupRegisteredExplainSource } from './validate';

export function hexagramJudgementSourceId(kingWen: number | null | undefined): string | null {
  if (typeof kingWen !== 'number' || !Number.isInteger(kingWen) || kingWen < 1 || kingWen > 64) return null;
  return `${kingWen}-0`;
}

export function kingWenFromHexagramLine(line: string | null | undefined): number | null {
  const match = /第\s*(\d+)\s*卦/.exec(String(line ?? ''));
  if (!match) return null;
  const kingWen = Number(match[1]);
  return Number.isInteger(kingWen) && kingWen >= 1 && kingWen <= 64 ? kingWen : null;
}

export function explainCardFromSourceIds(
  sourceIds: readonly string[] | null | undefined,
): AsuraExplainCardView {
  const ids = (sourceIds ?? []).map((id) => String(id ?? '').trim()).filter(Boolean);
  const sources: AsuraExplainSourceInput[] = [];

  for (const id of ids) {
    const hit = lookupRegisteredExplainSource(id);
    const quote = hit?.quotes.find((item) => item.trim()) ?? '';
    if (!hit || !quote) continue;
    sources.push({ id: hit.id, quote, tradition: hit.tradition });
  }

  if (sources.length === 0) {
    return { status: 'blocked', message: ASURA_EXPLAIN_NO_CLASSIC };
  }

  const first = sources[0];
  return buildAsuraExplainCard({
    opening: ASURA_EXPLAIN_OPENING,
    conclusion: { sourceId: first.id, text: first.quote },
    sources: sources as [AsuraExplainSourceInput, ...AsuraExplainSourceInput[]],
  });
}
