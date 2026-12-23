import TarotPageClient from '@/features/tarot/components/TarotPageClient';
import ClassicalMusicPlayer from '@/components/audio/ClassicalMusicPlayer';

export default function TarotPage() {
  return (
    <>
      <TarotPageClient />
      <ClassicalMusicPlayer
        defaultTrackId="satie-gymnopedie-no1"
        defaultCategory="relaxation"
        cardLabel="古老塔羅牌"
        compact
      />
    </>
  );
}
