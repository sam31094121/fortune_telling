'use client';

/**
 * 只把已登記來源 id 交給解說卡。不自撰結論。
 */

import AsuraExplainCard from '@/components/asura-explain/AsuraExplainCard';
import { explainCardFromSourceIds } from '@/lib/asura-explain/from-source-ids';

export default function AsuraExplainFromSources({
  sourceIds,
}: {
  sourceIds?: readonly string[] | null;
}) {
  return <AsuraExplainCard view={explainCardFromSourceIds(sourceIds)} />;
}
