import registry from '../docs/技能戰鬥檔案/鬼魅阿修羅/易經現代解卦話術.json';
import type { readClassicalPassages } from './iching-classical-reading';
import { getClassicalPassageSource } from './iching-wikisource-source-gate';

type Passage = ReturnType<typeof readClassicalPassages>['passages'][number];
interface ModernEntry {
  review: string;
  reviewedBy?: string;
  reviewedVersion?: string;
  passageSha256: string;
  quote: string;
  copy?: string;
  五層話術?: Record<'破' | '鎖' | '斷' | '立' | '行', string>;
  試讀樣板?: { 當下處境: string; 爻意: string; 今日行動: string };
}

const entries: Readonly<Record<string, ModernEntry>> = registry.entries;

export function approvedModernReading(passage: Passage, entry = entries[passage.id], localPreview = false) {
  const classical = getClassicalPassageSource(passage.id);
  if (!classical) return null;
  if (!entry || entry.passageSha256 !== passage.source.passageSha256 ||
      !entry.quote.trim() || !passage.text.includes(entry.quote)) return null;
  const reviewed = entry.review === '已審定' && Boolean(entry.reviewedBy?.trim()) && entry.reviewedVersion === registry.version;
  if (!reviewed && !(localPreview && entry.review === '待逐段審定')) return null;
  const sample = localPreview && !reviewed ? entry.試讀樣板 : undefined;
  const layers = entry.五層話術;
  if (layers && ![layers.破, layers.鎖, layers.斷, layers.立, layers.行].every(part => part?.trim())) return null;
  // 有試讀樣板（當下處境／爻意／今日行動）時優先，三句各自成行；沒有樣板才用五層話術併成三行。
  const lines = sample ? [sample.當下處境, sample.爻意, sample.今日行動]
    : layers ? [layers.破 + layers.鎖, layers.斷 + layers.立, layers.行] : undefined;
  const text = lines?.join('') ?? entry.copy;
  if (!text?.trim()) return null;
  return { text, lines, quote: entry.quote, version: registry.version, draft: !reviewed };
}
