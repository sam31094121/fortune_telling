'use client';

/**
 * 其餘 14 張首頁卡片頁面共用的「預設靜音」舒適放鬆背景音開關（2026-12-23）
 * - 進頁絕不自動出聲：只有使用者主動點擊才開始播放，再點一次淡出靜音。
 * - 選曲：讀取裝置本機已存的五行（成長中心 tdh_growth_elements_v1）與生日（推算年齡層），
 *   交給 lib/classical-music-library.ts 的個人化選曲挑「放鬆類」曲目；都沒有時用最溫柔百搭的薩提《吉諾佩第第 1 號》。
 * - 切頁、關閉頁面、元件卸載時淡出並釋放音訊，不殘留重疊播放。
 * - position: fixed，不佔文件流，CLS = 0。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  getClassicalTrackById,
  selectPersonalizedClassicalTrack,
  type FiveElement,
  type ListenerAgeGroup,
} from '@/lib/classical-music-library';
import styles from './CardRelaxBgmToggle.module.css';

/** 14 張卡片對應的頁面（姓名學兩張卡共用 /nameology）。已有古典配樂的 /ghost-asura、/tarot、/music 與首頁 / 不在此列。 */
export const RELAX_BGM_ROUTES: ReadonlyArray<{ route: string; label: string }> = [
  { route: '/numerology', label: '易經論數字' },
  { route: '/nine-grid', label: '九宮格' },
  { route: '/bazi', label: '八字命盤' },
  { route: '/dual-chart', label: '八字紫微神煞' },
  { route: '/insight', label: '紫微深度洞察' },
  { route: '/twenty-five-grid', label: '天地人二十五宮格' },
  { route: '/match', label: '靈魂配對' },
  { route: '/red-luan-heartbeat', label: '桃花紅鸞' },
  { route: '/nameology', label: '姓名學／姓名學八字' },
  { route: '/number-fortune', label: '數字吉凶' },
  { route: '/zodiac', label: '西洋星座' },
  { route: '/star-beasts', label: '神獸戰隊' },
  { route: '/3D', label: '立體太極模型' },
];

const ROUTE_SET = new Set(RELAX_BGM_ROUTES.map((r) => r.route.toLowerCase()));

const DEFAULT_TRACK_ID = 'satie-gymnopedie-no1';
const TARGET_VOLUME = 0.5;
const FADE_IN_MS = 1800;
const FADE_OUT_MS = 700;

const GROWTH_ELEMENT_KEY = 'tdh_growth_elements_v1';
const BIRTH_KEYS = ['tdh_canonical_birth_profile_v1', 'tdh_self_birth_profile_v1', 'tdh_birth_profile_v1'];

/** 成長中心的元素代碼與五行對照（與 lib/nameology-engine.ts 相同：木 AIR、金 SPACE） */
const GROWTH_ELEMENT_TO_FIVE: Record<string, FiveElement> = {
  AIR: '木',
  FIRE: '火',
  EARTH: '土',
  SPACE: '金',
  WATER: '水',
  木: '木',
  火: '火',
  土: '土',
  金: '金',
  水: '水',
};

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readStoredElement(): FiveElement | null {
  const raw = safeGet(GROWTH_ELEMENT_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    const counts = new Map<FiveElement, number>();
    for (const value of Object.values(parsed)) {
      const el = typeof value === 'string' ? GROWTH_ELEMENT_TO_FIVE[value] ?? GROWTH_ELEMENT_TO_FIVE[value.toUpperCase()] : undefined;
      if (el) counts.set(el, (counts.get(el) ?? 0) + 1);
    }
    let best: FiveElement | null = null;
    let bestCount = 0;
    for (const [el, n] of counts) {
      if (n > bestCount) {
        best = el;
        bestCount = n;
      }
    }
    return best;
  } catch {
    return null;
  }
}

function ageGroupFromBirthDate(birthDate: unknown): ListenerAgeGroup | null {
  if (typeof birthDate !== 'string') return null;
  const m = birthDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  const now = new Date();
  let age = now.getFullYear() - Number(m[1]);
  const monthDiff = now.getMonth() + 1 - Number(m[2]);
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < Number(m[3]))) age -= 1;
  if (!Number.isFinite(age) || age < 0 || age > 130) return null;
  if (age < 30) return 'young';
  if (age < 60) return 'middle';
  return 'senior';
}

function readStoredAgeGroup(): ListenerAgeGroup | null {
  for (const key of BIRTH_KEYS) {
    const raw = safeGet(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as { birthDate?: unknown } | null;
      const group = ageGroupFromBirthDate(parsed?.birthDate);
      if (group) return group;
    } catch {
      /* 壞資料略過 */
    }
  }
  return null;
}

export interface RelaxBgmChoice {
  trackId: string;
  url: string;
  title: string;
  element: FiveElement | null;
  ageGroup: ListenerAgeGroup | null;
}

export function chooseRelaxBgmTrack(): RelaxBgmChoice {
  const element = readStoredElement();
  const ageGroup = readStoredAgeGroup();
  const track =
    element || ageGroup
      ? selectPersonalizedClassicalTrack({ element, ageGroup, style: '柔和放鬆' }).selected
      : getClassicalTrackById(DEFAULT_TRACK_ID);
  const safe = track.category === 'relaxation' ? track : getClassicalTrackById(DEFAULT_TRACK_ID);
  return { trackId: safe.id, url: safe.url, title: safe.title, element, ageGroup };
}

function normalizePath(pathname: string | null): string {
  if (!pathname) return '';
  const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return trimmed.toLowerCase();
}

export default function CardRelaxBgmToggle() {
  const pathname = usePathname();
  const enabled = ROUTE_SET.has(normalizePath(pathname));

  const [playing, setPlaying] = useState(false);
  const [choice, setChoice] = useState<RelaxBgmChoice | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeRef = useRef<number | null>(null);
  const wantPlayRef = useRef(false);

  const clearFade = () => {
    if (fadeRef.current !== null) {
      window.clearInterval(fadeRef.current);
      fadeRef.current = null;
    }
  };

  const releaseAudio = useCallback(() => {
    clearFade();
    wantPlayRef.current = false;
    const audio = audioRef.current;
    audioRef.current = null;
    if (!audio) return;
    try {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    } catch {
      /* 釋放失敗不影響頁面 */
    }
  }, []);

  const fadeTo = (audio: HTMLAudioElement, target: number, ms: number, done?: () => void) => {
    clearFade();
    const start = audio.volume;
    const startedAt = performance.now();
    fadeRef.current = window.setInterval(() => {
      const t = Math.min(1, (performance.now() - startedAt) / ms);
      try {
        audio.volume = Math.max(0, Math.min(1, start + (target - start) * t));
      } catch {
        /* iOS 不允許改 volume 時略過 */
      }
      if (t >= 1) {
        clearFade();
        done?.();
      }
    }, 40);
  };

  // 切頁（路徑改變）或卸載：停止並釋放
  useEffect(() => {
    setPlaying(false);
    setChoice(null);
    const onPageHide = () => releaseAudio();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      releaseAudio();
    };
  }, [pathname, releaseAudio]);

  const stop = useCallback(() => {
    wantPlayRef.current = false;
    setPlaying(false);
    const audio = audioRef.current;
    if (!audio) return;
    fadeTo(audio, 0, FADE_OUT_MS, () => {
      if (!wantPlayRef.current) releaseAudio();
    });
  }, [releaseAudio]);

  const start = useCallback(async () => {
    releaseAudio();
    const next = chooseRelaxBgmTrack();
    setChoice(next);
    const audio = new Audio();
    audio.preload = 'auto';
    audio.loop = true;
    audio.src = next.url;
    try {
      audio.volume = 0;
    } catch {
      /* noop */
    }
    audioRef.current = audio;
    wantPlayRef.current = true;
    try {
      await audio.play();
      if (!wantPlayRef.current || audioRef.current !== audio) {
        audio.pause();
        return;
      }
      setPlaying(true);
      fadeTo(audio, TARGET_VOLUME, FADE_IN_MS);
    } catch {
      if (audioRef.current === audio) releaseAudio();
      setPlaying(false);
    }
  }, [releaseAudio]);

  if (!enabled) return null;

  const label = playing ? '背景音：播放中' : '背景音：靜音';
  const aria = playing
    ? `關閉舒適放鬆背景音${choice ? `（目前：${choice.title}）` : ''}`
    : '開啟舒適放鬆背景音（預設靜音）';

  return (
    <button
      type="button"
      className={styles.toggle}
      data-card-relax-bgm={playing ? 'playing' : 'muted'}
      data-card-relax-bgm-track={choice?.trackId ?? ''}
      aria-pressed={playing}
      aria-label={aria}
      title={aria}
      onClick={() => {
        if (playing || wantPlayRef.current) stop();
        else void start();
      }}
    >
      <span className={styles.icon} aria-hidden="true">
        {playing ? '♫' : '♪'}
      </span>
      <span className={styles.text}>{playing ? '背景音 開' : '背景音 關'}</span>
      <span className="sr-only">{label}</span>
    </button>
  );
}
