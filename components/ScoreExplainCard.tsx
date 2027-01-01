'use client';

import AsuraExplainCard from '@/components/asura-explain/AsuraExplainCard';
import type { AsuraExplainCardView } from '@/lib/asura-explain/types';

export default function ScoreExplainCard({ view }: { view: AsuraExplainCardView }) {
  return <AsuraExplainCard view={view} />;
}
