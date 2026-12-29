'use client';

import { useEffect, useState } from 'react';
import TarotPageClient from '@/features/tarot/components/TarotPageClient';
import ClassicalMusicPlayer from '@/components/audio/ClassicalMusicPlayer';

export default function TarotPage() {
  const [showPlayer, setShowPlayer] = useState(false);

  useEffect(() => {
    const enable = () => setShowPlayer(true);
    window.addEventListener('pointerdown', enable, { once: true });
    window.addEventListener('keydown', enable, { once: true });
    return () => {
      window.removeEventListener('pointerdown', enable);
      window.removeEventListener('keydown', enable);
    };
  }, []);

  return (
    <>
      <TarotPageClient />
      {showPlayer ? (
        <ClassicalMusicPlayer
          defaultTrackId="satie-gymnopedie-no1"
          defaultCategory="relaxation"
          cardLabel="古老塔羅牌"
          compact
          audioPreload="none"
        />
      ) : null}
    </>
  );
}
