'use client';

import { useState } from 'react';
import TarotPageClient from '@/features/tarot/components/TarotPageClient';
import ClassicalMusicPlayer from '@/components/audio/ClassicalMusicPlayer';
import { getClassicalTrackById } from '@/lib/classical-music-library';

const DEFAULT_TRACK = getClassicalTrackById('satie-gymnopedie-no1');

export default function TarotPage() {
  const [showPlayer, setShowPlayer] = useState(false);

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
      ) : (
        <section
          aria-label="古老塔羅牌公領域古典配樂"
          className="mx-auto my-4 w-full max-w-4xl px-4"
        >
          <button
            type="button"
            className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-2xl border border-amber-300/30 bg-[#0b1024]/90 px-4 py-3 text-left text-sm font-bold text-amber-200"
            onClick={() => setShowPlayer(true)}
          >
            <span>古老塔羅牌｜公領域古典配樂與個人化選曲（預設：{DEFAULT_TRACK.title}）</span>
            <span className="shrink-0 rounded-full border border-amber-300/40 bg-amber-300/15 px-3 py-1 text-sm font-semibold text-amber-100">
              展開試聽
            </span>
          </button>
        </section>
      )}
    </>
  );
}
