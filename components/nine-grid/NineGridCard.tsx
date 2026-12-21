'use client';

/**
 * 九宮格靈動數字：九宮格卡片（結果）
 * 後端運算、前端只顯示：所有解說、算出來的事實與來源說明都來自 /api/nine-grid 的 study
 * （lib/nine-grid-numbers.ts，解說全部來自技能檔案），這裡只負責排版、配色、連線畫面與選取狀態，不組任何結論句子。
 */
import { useCardWait } from '@/components/useCardWait';
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
// Keep the new card's scoped CSS available when its lazy module mounts or hot reloads.
import './WesternLifeCode.module.css';
import type { NineGridStudy } from '@/lib/nine-grid-numbers';
import LuoshuCard from './LuoshuCard';
import FiveStarLink, { ELEMENT_GEM } from './FiveStarLink';
import gem from './NineGridGem.module.css';
import { NAME_OVERLAY_LABEL, NINE_GRID_DROP_HINT, NINE_GRID_LAYOUT_LINE, NINE_GRID_SITE_ONLY, NINE_GRID_SOURCE_NOTES, type NineGridNameOverlay, type NineGridSourceKey } from '@/lib/nine-grid-name-overlay';
import { playLuoshuClink, playLuoshuPluck, playLuoshuResonance } from './LuoshuAudio';

import { useDropPlayback } from './useDropPlayback';
import { usePlaybackFinish } from './usePlaybackFinish';
import { PlaybackControls, PlaybackResult, PlaybackSource } from './PlaybackPresentation';
import { usePlaybackViewport } from './usePlaybackViewport';
import motion from './LuoshuMystic.module.css';
const WesternLifeCode = dynamic(() => import('./WesternLifeCode'), { loading: () => <p role="status" className="p-4 text-center text-violet-100">正在載入西方生命密碼…</p> });

/** 「來源」小標：預設只露一個小字，點開才顯示這一則出處（一次一則）；可點範圍向外擴到 44px */
function SourceTip({ k, open, onToggle }: { k: NineGridSourceKey; open: boolean; onToggle: (k: NineGridSourceKey) => void }) {
  const note = NINE_GRID_SOURCE_NOTES[k];
  return (
    <button type="button" aria-expanded={open} aria-label={`${note.title}的來源`} onClick={(e) => { e.stopPropagation(); onToggle(k); }}
      className={`relative ml-1 inline-flex h-5 shrink-0 items-center rounded-full border px-1.5 align-middle text-[10px] font-bold leading-none tracking-[0.08em] before:absolute before:-inset-x-2 before:-inset-y-3 before:content-[''] focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-200 ${open ? 'border-amber-200/70 bg-amber-200/15 text-amber-50' : 'border-white/20 text-white/60'}`}>
      {note.tier === 'site' ? '本站' : '來源'}
    </button>
  );
}

function SourcePanel({ k }: { k: NineGridSourceKey }) {
  const note = NINE_GRID_SOURCE_NOTES[k];
  return (
    <div role="note" className="mt-1.5 rounded-lg border border-amber-200/30 bg-black/35 px-2.5 py-2 text-left">
      <p className="break-words text-[11px] font-semibold leading-5 text-violet-50/90">{note.text}</p>
      {note.cites.length ? note.cites.map((c) => (
        <p key={c.id} className="mt-0.5 break-words text-[10px] font-bold leading-4 text-amber-100/80">— {c.label}（{c.trust} 級）</p>
      )) : <p className="mt-0.5 text-[10px] font-bold text-fuchsia-100/85">{NINE_GRID_SITE_ONLY}</p>}
    </div>
  );
}


const CELL = 100;

type Selection = { kind: 'digit'; digit: number } | { kind: 'line'; id: string };

function cellCenter(study: NineGridStudy, digit: number) {
  const cell = study.cells.find((item) => item.digit === digit);
  return cell ? { x: cell.col * CELL + CELL / 2, y: cell.row * CELL + CELL / 2 } : { x: 150, y: 150 };
}

function levelClass(count: number) {
  if (count === 0) return gem.porcelain;
  if (count === 1) return gem.indigo;
  if (count === 2) return gem.gold;
  return gem.ruby;
}

function cellStyle(study: NineGridStudy, cell: { digit: number; count: number }): CSSProperties | undefined {
  if (!study.fiveStar || cell.count === 0) return undefined;
  const g = ELEMENT_GEM[study.fiveStar.elementOfDigit[cell.digit]];
  const strength = Math.min(cell.count, 3);
  return {
    border: `2px solid ${g.light}`,
    background: `radial-gradient(circle at 35% 25%, rgba(255,255,255,0.38), transparent 28%), linear-gradient(135deg, ${g.light}33, ${g.fill}${strength === 1 ? '88' : strength === 2 ? 'bb' : 'ee'})`,
    boxShadow: `0 0 0 1px rgba(255,255,255,0.22) inset, inset 1px 2px 4px rgba(0,0,0,0.35), 0 10px ${14 + strength * 6}px -6px ${g.glow}`,
    color: '#ffffff',
  };
}

export default function NineGridCard({ study, birthDate, onNameApplied }: { study: NineGridStudy; birthDate?: string; onNameApplied?: (name: string) => void }) {
  return <NineGridResult key={study?.input?.birthDate} study={study} birthDate={birthDate ?? study.input.birthDate} onNameApplied={onNameApplied} />;
}

function NineGridResult({ study, birthDate, onNameApplied }: { study: NineGridStudy; birthDate: string; onNameApplied?: (name: string) => void }) {
  const uid = useId().replace(/:/g, '');
  const [edition, setEdition] = useState<'luoshu' | 'shengming' | 'western'>('luoshu');
  const [showControl, setShowControl] = useState(false);
  const [selection, setSelection] = useState<Selection | null>(null);
  // B：靈動數字＋姓名學（姓名五格由後端姓名學引擎算出；前端只播放後端給的落點與亮線）
  const [nameInput, setNameInput] = useState('');
  const [overlay, setOverlay] = useState<NineGridNameOverlay | null>(null);
  const [nameBusy, setNameBusy] = useState(false);
  useCardWait(nameBusy, false);
  const [nameError, setNameError] = useState('');
  const nameStage = useRef<HTMLDivElement>(null);
  const playbackRegion = useRef<HTMLDivElement>(null);
  const [playRequest, setPlayRequest] = useState(0);
  const inView = usePlaybackViewport(playbackRegion, playRequest, Boolean(overlay) && edition === 'shengming', nameStage);
  const player = useDropPlayback(overlay?.drop.length ?? 0, edition === 'shengming' && inView);
  const { step: nameStep, setStep: setNameStep, shown: nameShown, landed: nameLanded, flightVisible: nameDropping } = player;
  const [lineNote, setLineNote] = useState<string | null>(null);
  const [openSource, setOpenSource] = useState<NineGridSourceKey | null>(null);
  const [showLinks, setShowLinks] = useState(false);
  const toggleSource = (k: NineGridSourceKey) => setOpenSource((cur) => (cur === k ? null : k));
  useEffect(() => {
    if (!overlay || !nameLanded) return;
    const step = overlay.drop[nameStep];
    if (step.digit > 0) playLuoshuClink();
    if (step.linesLit.length) {
      playLuoshuResonance();
      setLineNote(step.linesLit[step.linesLit.length - 1]);
    }
  }, [overlay, nameStep, nameLanded]);
  const nameSource = useRef<HTMLSpanElement>(null);

  const nameCells = useRef(new Map<number, HTMLButtonElement>());
  const [flightPath, setFlightPath] = useState({ sx: 0, sy: -40, tx: 0, ty: -40 });
  useLayoutEffect(() => {
    const measure = () => {
      const source = nameSource.current?.getBoundingClientRect();
      const stage = nameStage.current?.getBoundingClientRect();
      const digit = overlay?.drop[nameStep]?.digit;
      const target = digit ? nameCells.current.get(digit)?.getBoundingClientRect() : source;
      if (source && stage && target) setFlightPath({
        sx: source.left + source.width / 2 - stage.left,
        sy: source.top + source.height / 2 - stage.top,
        tx: target.left + target.width / 2 - stage.left,
        ty: target.top + target.height / 2 - stage.top,
      });
    };
    measure(); window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [overlay, nameStep, edition, inView]);
  async function submitName(event: FormEvent) {
    event.preventDefault();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setNameBusy(true); setNameError('');
    try {
      const res = await fetch('/api/nine-grid', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ birthDate: study.input.birthDate, name: nameInput }) });
      const json = await res.json();
      if (!json.ok || !json.nameOverlay) { setNameError(json.message || '姓名對照暫時無法使用'); return; }
      setOverlay(json.nameOverlay); onNameApplied?.(nameInput); player.setMode('auto'); setNameStep(0); setLineNote(null); setPlayRequest((n) => n + 1);
    } catch { setNameError('連線中斷 請再試一次'); } finally { setNameBusy(false); }
  }
  // 瀏覽器可能留著舊版格式的結果：格式不符就不顯示，不讓整頁當掉
  const ending = usePlaybackFinish(Boolean(overlay) && nameStep >= (overlay?.drop.length ?? 0), player.animateFinish, player.run);
  const compatible = study?.ruleVersion === 'nine-grid-v2' && Array.isArray(study.cells) && study.cells.length === 9 && Array.isArray(study.digits) && Array.isArray(study.lines) && Boolean(study.credibility);
  if (!compatible) return null;

  const selectedDigit = selection?.kind === 'digit' ? study.digits.find((item) => item.digit === selection.digit) : undefined;
  const selectedLine = selection?.kind === 'line' ? study.lines.find((item) => item.id === selection.id) : undefined;
  const shownSteps = overlay ? overlay.drop.slice(0, nameShown) : [];
  const nameLitIds = new Set(shownSteps.flatMap((step) => step.linesLit));
  const isLineLit = (line: { id: string; lit: boolean }) => line.lit || nameLitIds.has(line.id);
  const litLines = study.lines.filter(isLineLit);
  const shownCells = overlay?.playback?.states[nameShown];
  const nameCountShown = (digit: number) => shownCells?.find((cell) => cell.digit === digit)?.added ?? 0;
  const nameDone = Boolean(overlay) && nameStep >= (overlay?.drop.length ?? 0);
  const frame = overlay?.playback?.frames[Math.min(nameStep, (overlay?.drop.length ?? 1) - 1)];
  const flying = overlay && nameDropping ? overlay.drop[nameStep] : undefined;
  const noteLine = lineNote ? study.lines.find((line) => line.id === lineNote) : undefined;

  const tabs = [{ id: 'luoshu' as const, label: '洛書九宮・古籍版' }, { id: 'shengming' as const, label: '靈動數字＋姓名學' }, { id: 'western' as const, label: '西方生命密碼' }];
  const tabBar = (
    <div className="mb-3 flex flex-wrap justify-center gap-2" role="tablist" aria-label="版本">
      {tabs.map((tab) => (
        <button key={tab.id} type="button" role="tab" aria-selected={edition === tab.id} onClick={() => { if (edition !== tab.id) playLuoshuPluck(); setEdition(tab.id); }} className={`min-h-[44px] rounded-full border px-4 text-[13px] font-black tracking-[0.06em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 ${edition === tab.id ? 'border-amber-200/80 bg-amber-300/20 text-amber-50' : 'border-white/20 bg-white/[0.03] text-white/60'}`}>{tab.label}</button>
      ))}
    </div>
  );
  if (edition === 'western') return <div>{tabBar}<WesternLifeCode birthDate={birthDate} initialName={nameInput} /></div>;
  if (edition === 'luoshu' && study.luoshu) return <div>{tabBar}<LuoshuCard luoshu={study.luoshu} birthDigits={study.input.digits} /></div>;

  return (
    <div>
    {tabBar}
    <section className={`fortune-card ${motion.playbackCard} ${gem.inkwash} overflow-hidden border-violet-300/25 p-4 sm:p-6`} aria-label="九宮格靈動數字結果">
      <style>{`
        @keyframes ${uid}-flow { to { stroke-dashoffset: -24; } }
        @keyframes ${uid}-breath { 0%,100% { opacity: .75; } 50% { opacity: 1; } }
        @media (prefers-reduced-motion: no-preference) {
          .${uid}-flow { animation: ${uid}-flow 1.8s linear infinite; }
          .${uid}-breath { animation: ${uid}-breath 3s ease-in-out infinite; }
        }
      `}</style>

      <header className="text-center">
        <p className="text-[11px] font-black tracking-[0.3em] text-amber-200/90">{study.input.label}</p>
        <h2 className="mt-1 font-serif text-2xl font-black tracking-[0.12em] text-violet-50">{study.input.birthDate}</h2>
        <p className="mt-1 text-[12px] font-bold tracking-[0.12em] text-amber-100/80">
          → {study.input.digits.join('·')}{study.input.zeroCount > 0 ? `（${study.input.zeroCount} 個 0 不計）` : ''}
          <SourceTip k="birthDigits" open={openSource === 'birthDigits'} onToggle={toggleSource} />
        </p>
        {openSource === 'birthDigits' && <div className="mx-auto max-w-[380px]"><SourcePanel k="birthDigits" /></div>}
        <div className="mx-auto mt-2 h-px w-24 bg-gradient-to-r from-transparent via-amber-300/70 to-transparent" />
      </header>

      <form onSubmit={submitName} className="mx-auto mt-4 w-full max-w-[380px] rounded-2xl border border-violet-300/30 bg-violet-950/40 p-3" aria-label="加入姓名對照">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={`${uid}-name`} className="text-[13px] font-black tracking-[0.08em] text-violet-50">姓名五格（選填）</label>
          <span className="rounded-full border border-violet-200/50 px-2 py-0.5 text-[11px] font-bold text-violet-100">{NAME_OVERLAY_LABEL}</span>
        </div>
        <div className="mt-2 flex gap-2">
          <input id={`${uid}-name`} value={nameInput} onChange={(e) => setNameInput(e.target.value)} maxLength={6} autoComplete="off" placeholder="例如：王小明" className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-white/25 bg-[#0d0b1f] px-3 text-[15px] text-white placeholder:text-white/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-200" />
          <button type="submit" disabled={nameBusy || !nameInput.trim()} className="min-h-[44px] shrink-0 rounded-xl border border-violet-200/70 bg-violet-400/25 px-3 text-[13px] font-black text-violet-50 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200">{nameBusy ? '對照中…' : '落入九宮'}</button>
        </div>
        {nameError && <p role="alert" className="mt-2 text-[12px] font-bold text-rose-200">{nameError}</p>}
      </form>

      <div ref={playbackRegion} className={`${motion.playbackArena} ${motion.namePalette}`} data-testid="name-playback">
        {overlay && <div className={motion.playbackSource}>
          <div className="flex items-center justify-between gap-2 text-xs text-violet-100">
            <strong>{overlay.name} · 姓名五格</strong><span>{nameShown} / {overlay.drop.length}</span>
          </div>
          {frame ? <>
            <div className="mt-2 flex h-9 items-center justify-center gap-2 font-serif text-violet-50" aria-label="目前姓名數字來源">
              <span className="text-sm font-bold">{frame.source}</span><span>→</span>
              {frame.digits.map((d, i) => <span key={i} ref={i === frame.position ? nameSource : undefined} data-cue-source={i === frame.position && !nameDone && !nameLanded ? d : undefined} className={`${i === frame.position && !nameDone && !nameLanded ? motion.cueSource : ''} inline-flex h-8 w-8 items-center justify-center rounded-full border text-lg font-black ${i === frame.position && !nameDone ? 'border-violet-100 bg-violet-500/70' : 'border-violet-200/30'}`}>{d}</span>)}
            </div>
          </> : <p role="status">暫時無法取得</p>}

        </div>}
      <div ref={nameStage} className="relative mx-auto mt-3 w-full">
        {ending.closing && <span aria-hidden="true" data-playback-closing="name" className={motion.finishFrame} />}
        <div className="relative z-10 grid aspect-square grid-cols-3 gap-2 sm:gap-3" role="group" aria-label="九宮格">
          {study.cells.map((cell) => {
            const playbackCell = shownCells?.find((item) => item.digit === cell.digit);
            const active = selection?.kind === 'digit' && selection.digit === cell.digit;
            const reading = study.digits.find((item) => item.digit === cell.digit);
            return (
              <button
                key={cell.digit} ref={(node) => { if (node) nameCells.current.set(cell.digit, node); else nameCells.current.delete(cell.digit); }}
                type="button"
                aria-pressed={active}
                data-cue-target={!nameDone && !nameLanded && frame?.digit === cell.digit ? cell.digit : undefined}
                aria-label={playbackCell?.note ?? (reading ? `${cell.title} ${cell.digit} ${reading.countNote}` : String(cell.digit))}
                onClick={() => { player.setPaused(true); setSelection({ kind: 'digit', digit: cell.digit }); }}
                style={overlay ? undefined : cellStyle(study, cell)}
                className={`${gem.tile} ${gem.ripple} ${playbackCell ? motion[playbackCell.state] : ''} ${!nameDone && frame?.digit === cell.digit ? (nameLanded ? (nameDropping ? motion.landing : '') : motion.target) : ''} relative flex min-h-[44px] flex-col items-center justify-center px-1 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 ${study.fiveStar ? (cell.count === 0 ? gem.porcelain : '') : levelClass(cell.count)} ${active ? `${gem.selected} ring-2 ring-amber-200/90` : ''} ${cell.count > 0 ? `${uid}-breath` : ''} ${nameDone && overlay?.doubleEmphasis.includes(cell.digit) ? 'ring-[3px] ring-fuchsia-200 shadow-[0_0_22px_rgba(232,121,249,0.75)]' : ''}`}
              >
                <span data-digit={cell.digit} className="sr-only">{cell.digit}</span>
                <span className="mt-1 text-[11px] font-bold tracking-[0.1em] opacity-90">{playbackCell ? (playbackCell.state === 'original' ? '原有' : playbackCell.state === 'added' ? '新補' : '尚缺') : cell.title}</span>
                {cell.count > 0 && (
                  <span className="mt-1 flex flex-wrap items-center justify-center gap-0.5" aria-hidden="true">
                    {Array.from({ length: Math.min(cell.count, 6) }).map((_, index) => (
                      <span key={index} className="inline-block h-1.5 w-1.5 rounded-full bg-amber-200 shadow-[0_0_6px_rgba(253,230,138,0.9)]" />
                    ))}
                  </span>
                )}
                {study.fiveStar && (
                  <span aria-hidden="true" className="absolute bottom-1.5 left-1.5 text-[11px] font-black" style={{ color: ELEMENT_GEM[study.fiveStar.elementOfDigit[cell.digit]].text }}>{study.fiveStar.elementOfDigit[cell.digit]}</span>
                )}
                {false && study.fiveStar && (
                  <span aria-hidden="true" className="absolute bottom-1.5 left-1.5 inline-block h-2.5 w-2.5 rounded-full" style={{ background: ELEMENT_GEM[study.fiveStar.elementOfDigit[cell.digit]].light, boxShadow: `0 0 8px ${ELEMENT_GEM[study.fiveStar.elementOfDigit[cell.digit]].glow}` }} />
                )}
                {(playbackCell ? playbackCell.count > 0 : cell.count > 0) && (
                  <span key={playbackCell?.count ?? cell.count} aria-hidden="true" className={`${nameLanded && flying?.digit === cell.digit ? motion.tick : ''} absolute right-1.5 top-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full border border-amber-200/70 bg-[#14102a] px-1 text-[10px] font-black text-amber-100`}>{playbackCell?.count ?? cell.count}</span>
                )}
                {!playbackCell && nameCountShown(cell.digit) > 0 && (
                  <span aria-label={`姓名數字 ${nameCountShown(cell.digit)} 次`} className="absolute bottom-1.5 right-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full border border-violet-200 bg-[#24104a] px-1 text-[10px] font-black text-violet-50">名{nameCountShown(cell.digit)}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className={motion.fixedLabels} aria-hidden="true">{study.cells.map((cell) => <span key={cell.digit}><b data-fixed-digit={cell.digit}>{cell.digit}</b></span>)}</div>
        <svg viewBox="0 0 300 300" className="pointer-events-none absolute inset-0 z-0 h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
            <filter id={`${uid}-glow`} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
            <marker id={`${uid}-gen`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#7be0b5" /></marker>
            <marker id={`${uid}-ctl`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#ff9aa8" /></marker>
          </defs>
          {showLinks && study.fiveStar?.cellLinks.filter((link) => showControl || link.kind === '生').map((link) => {
            const a = cellCenter(study, link.fromDigit);
            const b = cellCenter(study, link.toDigit);
            const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
            const ux = (b.x - a.x) / length; const uy = (b.y - a.y) / length;
            const gen = link.kind === '生';
            return (
              <g key={`${link.fromElement}-${link.toElement}-${link.kind}`}>
                <line
                  className={`${uid}-flow`}
                  x1={a.x + ux * 30} y1={a.y + uy * 30} x2={b.x - ux * 30} y2={b.y - uy * 30}
                  stroke={gen ? '#7be0b5' : '#ff9aa8'}
                  strokeWidth="2.6"
                  strokeDasharray={gen ? '10 6' : '4 5'}
                  strokeLinecap="round"
                  markerEnd={`url(#${uid}-${gen ? 'gen' : 'ctl'})`}
                />
              </g>
            );
          })}
          {litLines.map((line) => {
            const a = cellCenter(study, line.digits[0]);
            const b = cellCenter(study, line.digits[2]);
            const chosen = selection?.kind === 'line' && selection.id === line.id;
            return (
              <g key={line.id}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="rgba(253,230,138,.22)" strokeWidth={chosen ? 14 : 9} strokeLinecap="round" />
                <line
                  className={`${uid}-flow`}
                  x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                  stroke={chosen ? '#ffffff' : `url(#${uid}-gold)`}
                  strokeWidth={chosen ? 5 : 3.2}
                  strokeLinecap="round"
                  strokeDasharray="10 8"
                  filter={`url(#${uid}-glow)`}
                />
              </g>
            );
          })}
        </svg>
        {flying && (() => {
          const vars = { '--sx': `${flightPath.sx}px`, '--sy': `${flightPath.sy}px`, '--tx': `${flightPath.tx}px`, '--ty': `${flightPath.ty}px` } as CSSProperties;
          return (
            <><span key={nameStep} data-flight="name" data-flight-step={nameStep} data-phase={nameLanded ? 'landed' : 'flying'} aria-hidden="true" className={`${motion.drop} ${motion.nameDrop} ${flying.digit === 0 ? motion.dropZero : ''}`} style={{ ...vars, animationPlayState: player.playing ? 'running' : 'paused' }}>{flying.digit}</span>{nameLanded && player.playing && flying.digit !== 0 && <span aria-hidden="true" data-landing-halo="name" className={`${motion.landingHalo} ${motion.nameHalo}`} style={vars} />}</>
          );
        })()}
      </div>
        {overlay && <div className="mt-3 flex items-center gap-2">
 <button type="button" onClick={() => { setNameStep(0); setPlayRequest((n) => n + 1); setLineNote(null); }} className="min-h-[48px] flex-1 rounded-xl border border-amber-100 bg-amber-200 px-4 text-base font-black text-slate-950">再看一次</button>
 {!nameDone && <button type="button" onClick={() => setNameStep(overlay.drop.length)} className="min-h-[48px] rounded-xl border border-white/30 px-3 text-sm font-bold text-white">略過動畫</button>}
 </div>}
 {overlay && <PlaybackControls player={player} done={nameDone} onPosition={() => setPlayRequest((n) => n + 1)} />}
 {overlay && frame && <div className={motion.playbackExplanation}>
            <div className="mt-2 h-[64px] text-center text-xs leading-5 text-violet-50" aria-live="polite">
              <p>{nameDone ? '姓名數字已逐位對照完成' : frame.cue}</p>
              <p className="text-amber-100">{!nameDone && !nameLanded ? '落地後：' : ''}{frame.landing}</p>
            </div>
          <progress aria-label="姓名落格進度" max={overlay.drop.length} value={nameShown} className={`${motion.dropProgress} mt-1 h-1 w-full`} />
        </div>}
        {overlay && ending.showResult && <PlaybackResult guide={overlay.playback} />}
        {selection?.kind === 'digit' && <PlaybackSource guide={overlay?.playback ?? study.luoshu?.birthOverlay?.playback} digit={selection.digit} onClose={() => setSelection(null)} />}

      </div>
      <p className="mx-auto mt-2 flex w-full max-w-[380px] flex-wrap items-center justify-center text-center text-[11px] font-bold tracking-[0.06em] text-violet-100/70">
        {NINE_GRID_LAYOUT_LINE}
        <SourceTip k="layout" open={openSource === 'layout'} onToggle={toggleSource} />
      </p>
      {openSource === 'layout' && <div className="mx-auto w-full max-w-[380px]"><SourcePanel k="layout" /></div>}
      {overlay && (<details className="mx-auto mt-4 max-w-[380px] rounded-xl border border-white/15 p-3"><summary className="min-h-[44px] cursor-pointer text-sm font-bold text-violet-100">姓名五格計算與來源</summary>
            <ol className="space-y-1.5" aria-label="姓名落格流程">
              <li className="flex flex-wrap items-center gap-1.5 text-[12px] font-bold text-violet-100/90">
                <span className="w-[4.5em] shrink-0 text-[11px] tracking-[0.1em] text-violet-200/70">一・名字</span>
                <span className="font-serif text-[15px] font-black tracking-[0.2em] text-white">{overlay.name}</span>
              </li>
              {overlay.chars.length > 0 && (
                <li className="flex flex-wrap items-center gap-1.5 text-[12px] font-bold text-violet-100/90">
                  <span className="w-[4.5em] shrink-0 text-[11px] tracking-[0.1em] text-violet-200/70">二・筆畫</span>
                  {overlay.chars.map((c, i) => <span key={i} className="rounded-md bg-white/[0.06] px-1.5 py-0.5">{c.char}<span className="ml-0.5 font-black text-white">{c.strokes}</span></span>)}
                  <SourceTip k="strokes" open={openSource === 'strokes'} onToggle={toggleSource} />
                </li>
              )}
              {openSource === 'strokes' && <SourcePanel k="strokes" />}
              <li className="flex flex-wrap items-center gap-1.5 text-[12px] font-bold text-violet-100/90">
                <span className="w-[4.5em] shrink-0 text-[11px] tracking-[0.1em] text-violet-200/70">三・五格</span>
                {overlay.grids.map((g) => <span key={g.key} className="rounded-md border border-violet-200/30 bg-violet-400/10 px-1.5 py-0.5">{g.label}<span className="ml-0.5 font-black text-white">{g.value}</span></span>)}
                <SourceTip k="grids" open={openSource === 'grids'} onToggle={toggleSource} />
              </li>
              {openSource === 'grids' && <SourcePanel k="grids" />}
              <li className="flex flex-wrap items-center gap-1.5 text-[12px] font-bold text-violet-100/90">
                <span className="w-[4.5em] shrink-0 text-[11px] tracking-[0.1em] text-violet-200/70">四・拆數</span>
                {overlay.split.map((g) => <span key={g.key} className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-black text-violet-50">{g.label} {g.value} → {g.digits.join('·')}</span>)}
                <SourceTip k="split" open={openSource === 'split'} onToggle={toggleSource} />
              </li>
              {openSource === 'split' && <SourcePanel k="split" />}
              <li className="flex flex-wrap items-center gap-1.5 text-[12px] font-bold text-violet-100/90">
                <span className="w-[4.5em] shrink-0 text-[11px] tracking-[0.1em] text-violet-200/70">五・落格</span>
                <span>{NINE_GRID_DROP_HINT}</span>
              </li>
            </ol>
</details>)}
      {noteLine && (
        <div role="status" className="mx-auto mt-3 w-full max-w-[380px] rounded-xl border border-amber-200/50 bg-amber-300/10 p-3">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-black text-amber-50">{noteLine.digits.join('-')} {noteLine.name} 連起來了</p>
            <button type="button" aria-label="關閉" onClick={() => setLineNote(null)} className="-m-2 h-11 w-11 shrink-0 text-lg font-black text-amber-50">×</button>
          </div>
          <p className="text-[12px] leading-relaxed text-amber-50/90">{noteLine.text}</p>
          <p className="mt-1 text-[11px] font-bold text-amber-100/85">{noteLine.provenanceLabel}・{NAME_OVERLAY_LABEL}</p>
        </div>
      )}

      {study.fiveStar && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <button type="button" aria-pressed={showLinks} onClick={() => setShowLinks((v) => !v)} className={`min-h-[44px] rounded-full border px-3.5 text-[12px] font-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 ${showLinks ? 'border-emerald-300/70 bg-emerald-300/15 text-emerald-50' : 'border-white/20 bg-white/[0.03] text-white/60'}`}>{showLinks ? '收起相生相剋' : '顯示相生相剋'}</button>
          {showLinks && <span className="text-[11px] font-bold text-violet-100/80">{study.fiveStar.legend.generate}</span>}
          {showLinks && <button type="button" aria-pressed={showControl} onClick={() => setShowControl((v) => !v)} className={`min-h-[44px] rounded-full border px-3.5 text-[12px] font-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 ${showControl ? 'border-rose-300/70 bg-rose-300/15 text-rose-50' : 'border-white/20 bg-white/[0.03] text-white/60'}`}>{study.fiveStar.legend.control}</button>}
        </div>
      )}

      <div className="mt-4 flex flex-wrap justify-center gap-2" role="group" aria-label="靈動連線">
        {study.lines.map((line) => {
          const chosen = selection?.kind === 'line' && selection.id === line.id;
          return (
            <button
              key={line.id}
              type="button"
              aria-pressed={chosen}
              onClick={() => setSelection({ kind: 'line', id: line.id })}
              className={`min-h-[44px] rounded-full border px-3.5 py-1.5 text-[12px] font-black tracking-[0.06em] transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 ${isLineLit(line) ? 'border-amber-300/70 bg-amber-300/15 text-amber-50 shadow-[0_0_14px_rgba(251,191,36,0.3)]' : 'border-dashed border-white/20 bg-white/[0.03] text-white/45'} ${chosen ? 'ring-2 ring-amber-200/90' : ''}`}
            >
              {line.digits.join('-')}　{line.name}
            </button>
          );
        })}
      </div>

      {selection && <article className="mt-4 rounded-2xl border border-violet-200/25 bg-gradient-to-br from-violet-400/10 to-black/40 p-4" aria-live="polite">
        {selectedDigit && (
          <>
            <p className="text-[11px] font-black tracking-[0.2em] text-amber-200/90">{selectedDigit.title}　{selectedDigit.keywords}</p>
            <p className="mt-1 break-words text-sm font-black leading-7 text-violet-50">{selectedDigit.countNote}</p>
            {selectedDigit.count > 0 && <p className="break-words text-[12px] font-bold leading-6 text-amber-100/90">生日 {study.input.birthDate} 給了 {selectedDigit.count} 個 {selectedDigit.digit}</p>}
            {nameDone && overlay?.contributors.find((c) => c.digit === selectedDigit.digit)?.text && (
              <p className="break-words text-[12px] font-bold leading-6 text-violet-100">
                <span className="mr-1 rounded border border-violet-200/50 px-1 text-[10px]">名</span>{overlay.contributors.find((c) => c.digit === selectedDigit.digit)?.text}
              </p>
            )}
            <p className="mt-2 break-words text-sm font-semibold leading-7 text-violet-50/95">{selectedDigit.trait}</p>
            <details className="mt-3 rounded-xl border border-white/10 bg-black/25 p-3">
              <summary className="min-h-[44px] cursor-pointer list-none text-[12px] font-black leading-[44px] text-amber-200/90">小提醒</summary>
              <p className="break-words text-xs font-semibold leading-6 text-violet-100/90">{selectedDigit.caution}</p>
            </details>
            <p className="mt-2 text-[10px] font-bold text-amber-100/70">{selectedDigit.provenanceLabel}</p>
          </>
        )}
        {selectedLine && (
          <>
            {overlay && <p className="mb-1 text-xs font-bold text-amber-100">生日原有連線</p>}
            <p className="text-[11px] font-black tracking-[0.2em] text-amber-200/90">{selectedLine.digits.join('-')}　{selectedLine.name}</p>
            <p className="mt-1 break-words text-sm font-black leading-7 text-violet-50">{selectedLine.fact}</p>
            <p className="mt-2 break-words text-sm font-semibold leading-7 text-violet-50/95">{selectedLine.text}</p>
            <p className="mt-2 text-[10px] font-bold text-amber-100/70">{selectedLine.provenanceLabel}</p>
          </>
        )}
      </article>}

      <details className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-3">
        <summary className="min-h-[44px] cursor-pointer list-none text-xs font-black leading-[44px] text-violet-100">讀法說明</summary>
        <p className="mb-2 break-words text-xs font-bold leading-6 text-violet-100">{study.summary.text}</p>
      <div className="space-y-2">
        <div>
          <p className="break-words text-[11px] font-semibold leading-5 text-violet-100/85">{study.reading.countRule.text}</p>
          <p className="text-[10px] font-bold text-amber-100/70">{study.reading.countRule.provenanceLabel}</p>
        </div>
        <div>
          <p className="break-words text-[11px] font-semibold leading-5 text-violet-100/85">{study.reading.lineRule.text}</p>
          <p className="text-[10px] font-bold text-amber-100/70">{study.reading.lineRule.provenanceLabel}</p>
        </div>
        <div>
          <p className="break-words text-[11px] font-semibold leading-5 text-violet-100/85">{study.layout.note.text}</p>
          <p className="text-[10px] font-bold text-amber-100/70">{study.layout.note.provenanceLabel}</p>
        </div>
      </div>
      </details>

      {study.fiveStar && <FiveStarLink fiveStar={study.fiveStar} />}

      <details className="mt-5 rounded-2xl border border-white/10 bg-black/25 p-3">
        <summary className="min-h-[44px] cursor-pointer list-none text-xs font-black leading-6 text-violet-100">
          <span className="mr-2 inline-block rounded-full border border-amber-200/40 bg-amber-200/10 px-2 py-0.5 text-[10px] font-black text-amber-100">來源</span>
          {study.credibility.headline}
        </summary>
        <ul className="mt-2 space-y-1.5">
          {study.credibility.lines.map((line) => (
            <li key={line} className="break-words text-[11px] font-semibold leading-5 text-violet-100/80">{line}</li>
          ))}
        </ul>
        <ul className="mt-3 space-y-2">
          {study.evidence.map((item) => (
            <li key={item.topic} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
              <p className="text-[11px] font-black text-violet-50">{item.topic}</p>
              <p className="mt-0.5 break-words text-[11px] font-semibold leading-5 text-violet-100/85">{item.basis}</p>
              <p className="mt-1 text-[10.5px] font-bold text-amber-100/80">{item.provenanceLabel}</p>
            </li>
          ))}
        </ul>
        <ul className="mt-3 space-y-2">
          {study.credibility.sources.map((source) => (
            <li key={source.id} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
              <p className="break-words text-[11px] font-black leading-5 text-violet-50">{source.label}<span className="ml-2 rounded border border-white/15 px-1 text-[10px] text-amber-100">{source.trust} 級</span></p>
              <p className="mt-0.5 break-words text-[10.5px] font-semibold leading-5 text-violet-200/70">{source.citation}</p>
            </li>
          ))}
        </ul>
      </details>
    </section>
    </div>
  );
}
