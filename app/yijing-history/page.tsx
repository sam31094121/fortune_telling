import type { Metadata } from 'next';
import YijingHistoryReader, { type YijingHistoryStory } from '@/components/yijing-history/YijingHistoryReader';
import story from '@/docs/knowledge/yijing-history-story-v1.1.json';

export const metadata: Metadata = {
  title: '易經真實完整歷史故事｜太極命理',
  description: '以 A／B／C／D 證據分類閱讀《易經》起源與因果演化全史 V1.1。本頁只呈現已查證歷史知識，不提供占卜保證。',
};

export default function YijingHistoryPage() {
  return <YijingHistoryReader story={story as YijingHistoryStory} />;
}
