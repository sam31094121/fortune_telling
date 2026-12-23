/**
 * 鬼魅阿修羅 — 獨立解盤頁（080-16）
 *
 * 與紫色 /dual-chart 共用密碼閘，但本頁只渲染阿修羅解盤卡。
 */

import { cookies } from 'next/headers';
import type { Metadata } from 'next';
import { DUAL_COOKIE, gateConfigured, validSession } from '@/lib/dual-chart-auth';
import GhostAsuraPageClient from './GhostAsuraPageClient';
import PageBgm from '@/components/audio/PageBgm';
import ClassicalMusicPlayer from '@/components/audio/ClassicalMusicPlayer';
import ClassicalTextCitation from '@/components/ClassicalTextCitation';
import { GHOST_ASURA_CITATIONS } from '@/components/classical-citations';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const metadata: Metadata = {
  title: { absolute: '鬼魅阿修羅｜阿修羅秘卷' },
  description: '以四柱對應印記，展開阿修羅秘卷與文化反思。',
};

export default async function GhostAsuraPage() {
  return (
    <>
      {/* 公領域古典配樂（霍爾斯特《行星組曲・火星》，56 秒無縫循環）：進頁播放，被擋時第一次點擊開始 */}
      <PageBgm track="asura" owner="asura-page" />
      <GhostAsuraPageClient
        unlocked={true}
        configured={true}
      />
      {/* 本頁公領域古典配樂與個人化選曲：預設收合，不影響版面穩定度 */}
      <ClassicalMusicPlayer
        defaultTrackId="holst-planets-mars"
        defaultCategory="epic"
        cardLabel="鬼魅阿修羅"
        compact
      />
      {/* 權威古籍來源：放在頁尾一般文件流，預設收合，不擋解盤畫面 */}
      <ClassicalTextCitation
        tone="asura"
        entries={GHOST_ASURA_CITATIONS}
        intro="以下原文皆逐字核對自 CBETA 大正藏，可點連結查閱原典。"
      />
    </>
  );
}
