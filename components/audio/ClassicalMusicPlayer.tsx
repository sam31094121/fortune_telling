'use client';

import { useMemo, useState } from 'react';
import {
  CLASSICAL_CORE_AESTHETIC,
  CLASSICAL_TRACKS,
  getClassicalTrackById,
  getElementSignature,
  selectPersonalizedClassicalTrack,
  type ClassicalCategory,
  type FiveElement,
  type ListenerAgeGroup,
} from '@/lib/classical-music-library';

const ELEMENTS: FiveElement[] = ['木', '火', '土', '金', '水'];

const AGE_OPTIONS: Array<{ value: ListenerAgeGroup; label: string }> = [
  { value: 'young', label: '年輕族群' },
  { value: 'middle', label: '中壯年' },
  { value: 'senior', label: '長輩舒適' },
];

const STYLE_OPTIONS: Array<{ value: string; label: string; category: ClassicalCategory }> = [
  { value: '命盤靜心閱讀', label: '放鬆・靜心閱讀', category: 'relaxation' },
  { value: '柔和放鬆', label: '放鬆・舒緩陪伴', category: 'relaxation' },
  { value: '莊嚴開場', label: '厚實・莊嚴氣勢', category: 'epic' },
  { value: '神獸展示', label: '厚實・宏大推進', category: 'epic' },
];

interface ClassicalMusicPlayerProps {
  defaultTrackId: string;
  defaultCategory?: ClassicalCategory;
  cardLabel: string;
  compact?: boolean;
  className?: string;
  audioPreload?: 'none' | 'metadata' | 'auto';
}

export default function ClassicalMusicPlayer({
  defaultTrackId,
  defaultCategory = 'relaxation',
  cardLabel,
  compact = false,
  className = '',
  audioPreload = 'metadata',
}: ClassicalMusicPlayerProps) {
  const [element, setElement] = useState<FiveElement>('水');
  const [ageGroup, setAgeGroup] = useState<ListenerAgeGroup>('middle');
  const [style, setStyle] = useState<string>(defaultCategory === 'epic' ? '莊嚴開場' : '命盤靜心閱讀');
  const [manualTrackId, setManualTrackId] = useState<string | null>(defaultTrackId);

  const personalized = useMemo(
    () => selectPersonalizedClassicalTrack({ element, ageGroup, style }),
    [element, ageGroup, style]
  );

  const activeTrack = manualTrackId ? getClassicalTrackById(manualTrackId) : personalized.selected;
  const elementSignature = useMemo(() => getElementSignature(element), [element]);

  const applyPersonalization = (nextEl: FiveElement, nextAge: ListenerAgeGroup, nextStyle: string) => {
    setElement(nextEl);
    setAgeGroup(nextAge);
    setStyle(nextStyle);
    setManualTrackId(null);
  };

  const innerContent = (
    <div className="space-y-4 pt-3 text-sm leading-relaxed text-slate-200">
      <p className="text-sm text-amber-200/90">
        審美核心：{CLASSICAL_CORE_AESTHETIC.principle}（最終聽感以「舒服放鬆、不刺耳」為準；全曲目皆為真實公領域／自由開放授權錄音，已移除全部中繼資料與編碼器簽名）。
      </p>

      {/* 目前曲目與真實播放器 */}
      <div className="rounded-xl border border-amber-300/25 bg-[#080c1c]/90 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-amber-300/40 bg-amber-300/15 px-3 py-1 text-sm font-semibold text-amber-200">
            {activeTrack.category === 'relaxation' ? '放鬆舒緩' : '莊嚴厚實'}
          </span>
          <span className="inline-flex items-center rounded-full border border-sky-300/35 bg-sky-400/10 px-3 py-1 text-sm font-medium text-sky-200">
            {activeTrack.layerType}
          </span>
          <span className="text-sm text-slate-300">
            舒適度 {activeTrack.comfortScore}/10・{activeTrack.durationSec} 秒・{activeTrack.integratedLufs} LUFS
          </span>
        </div>

        <div>
          <h3 className="text-base font-bold text-amber-100">{activeTrack.title}</h3>
          <p className="mt-1 text-sm text-slate-300">演奏：{activeTrack.performer}</p>
        </div>

        <audio
          key={activeTrack.url}
          controls
          preload={audioPreload}
          src={activeTrack.url}
          className="w-full min-h-[44px]"
          aria-label={`播放 ${activeTrack.title}`}
        />

        <div className="space-y-1.5 text-sm text-slate-200">
          <p>
            <span className="font-semibold text-amber-200">聽感描述：</span>
            {activeTrack.listeningFeel}
          </p>
          <p>
            <span className="font-semibold text-amber-200">層次說明：</span>
            {activeTrack.layerNote}
          </p>
          <p>
            <span className="font-semibold text-amber-200">授權來源：</span>
            {activeTrack.recordingLicense}（
            <a
              href={activeTrack.sourcePage}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-amber-300/60 underline-offset-4 text-amber-200 hover:text-amber-100 inline-flex items-center min-h-[44px] py-1"
            >
              查看原始授權頁
            </a>
            ）
          </p>
        </div>
      </div>

      {/* 個人化自動選曲（八字五行＋年齡層＋情境） */}
      <div className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-amber-100">依八字五行、年齡與風格個人化選曲</p>
          {manualTrackId === null && (
            <span className="text-sm text-emerald-300">已套用個人化推薦</span>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-sm text-slate-300">1. 八字五行喜用：</p>
          <div className="flex flex-wrap gap-2">
            {ELEMENTS.map((el) => (
              <button
                key={el}
                type="button"
                onClick={() => applyPersonalization(el, ageGroup, style)}
                className={`min-h-[44px] min-w-[44px] rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                  element === el && manualTrackId === null
                    ? 'border-amber-300 bg-amber-300/20 text-amber-100'
                    : 'border-slate-600/70 bg-slate-800/70 text-slate-200 hover:border-amber-300/50'
                }`}
              >
                {el}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm text-slate-300">2. 年齡層聽感習慣：</p>
          <div className="flex flex-wrap gap-2">
            {AGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => applyPersonalization(element, opt.value, style)}
                className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                  ageGroup === opt.value && manualTrackId === null
                    ? 'border-amber-300 bg-amber-300/20 text-amber-100'
                    : 'border-slate-600/70 bg-slate-800/70 text-slate-200 hover:border-amber-300/50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm text-slate-300">3. 情境風格：</p>
          <div className="flex flex-wrap gap-2">
            {STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => applyPersonalization(element, ageGroup, opt.value)}
                className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                  style === opt.value && manualTrackId === null
                    ? 'border-amber-300 bg-amber-300/20 text-amber-100'
                    : 'border-slate-600/70 bg-slate-800/70 text-slate-200 hover:border-amber-300/50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-amber-300/20 bg-[#080c1c]/70 p-3 text-sm text-slate-200 space-y-1">
          <p className="font-semibold text-amber-100">
            {element}行專屬配樂（{elementSignature.mood}・傳統五音「{elementSignature.tone}」）
          </p>
          <p>放鬆主推薦：{elementSignature.relaxationPrimary.title}</p>
          <p>放鬆次推薦：{elementSignature.relaxationSecondary.title}</p>
          <p>厚實・莊嚴情境：{elementSignature.epicPrimary.title}</p>
        </div>

        {manualTrackId === null && (
          <p className="text-sm text-slate-300">
            推薦依據：{personalized.reasons.join('・')}
          </p>
        )}
      </div>

      {/* 全曲庫快速切換 */}
      <div className="space-y-2">
        <p className="text-sm font-semibold text-slate-300">全部 {CLASSICAL_TRACKS.length} 首公領域真實曲庫快速試聽：</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {CLASSICAL_TRACKS.map((track) => {
            const selected = track.id === activeTrack.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => setManualTrackId(track.id)}
                className={`min-h-[44px] rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                  selected
                    ? 'border-amber-300 bg-amber-300/15 text-amber-100 font-semibold'
                    : 'border-slate-700/70 bg-slate-900/60 text-slate-200 hover:border-amber-300/40'
                }`}
              >
                <span className="block">{track.title}</span>
                <span className="mt-0.5 block text-sm text-slate-400">
                  {track.category === 'relaxation' ? '放鬆類' : '震撼類'}・{track.layerType}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  if (compact) {
    return (
      <section
        aria-label={`${cardLabel}公領域古典配樂`}
        className={`mx-auto my-4 w-full max-w-4xl px-4 ${className}`}
      >
        <details className="rounded-2xl border border-amber-300/30 bg-[#0b1024]/90 px-4 py-3 text-slate-100 shadow-lg">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-amber-200">
            <span>{cardLabel}｜公領域古典配樂與個人化選曲（預設：{activeTrack.title}）</span>
            <span className="shrink-0 rounded-full border border-amber-300/40 bg-amber-300/15 px-3 py-1 text-sm font-semibold text-amber-100">
              展開試聽
            </span>
          </summary>
          {innerContent}
        </details>
      </section>
    );
  }

  return (
    <section
      aria-label={`${cardLabel}公領域古典配樂`}
      className={`mx-auto my-6 w-full max-w-4xl rounded-2xl border border-amber-300/30 bg-[#0b1024]/90 p-5 text-slate-100 shadow-lg ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-amber-100">
          {cardLabel}｜公領域古典真實配樂室（{CLASSICAL_TRACKS.length} 首護耳實錄）
        </h2>
        <span className="rounded-full border border-amber-300/40 bg-amber-300/15 px-3 py-1 text-sm font-semibold text-amber-100">
          溫柔＋厚實・一層一音
        </span>
      </div>
      {innerContent}
    </section>
  );
}
