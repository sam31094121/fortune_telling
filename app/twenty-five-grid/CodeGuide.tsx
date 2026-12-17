'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { buildCodeGuide, type GuideKind } from '@/lib/twenty-five-grid/life-codes';
import type { TwentyFiveGridResult } from '@/lib/twenty-five-grid/engine';
import type { LifeEvidence } from '@/lib/twenty-five-grid/life-evidence';
import s from './grid25.module.css';
import AskTeacher from './AskTeacher';
import { useLandingSound } from './useLandingSound';

const names = { birth: '出生', life: '影響', lucky: '幸運' };
const questions = {
  birth: '1/3　我的號碼怎麼來？',
  life: '2/3　我想改變什麼？',
  lucky: '3/3　誰能幫我走下一步？',
};
type Playback = { kind: GuideKind; index: number; playing: boolean; guided: boolean };
type EntryPlayback = { index: number; paused: boolean };

export function useCodeGuide(result: TwentyFiveGridResult | null) {
  const steps = useMemo(() => result && buildCodeGuide(result), [result]);
  const [play, setPlay] = useState<Playback | null>(null);
  const [entry, setEntry] = useState<EntryPlayback | null>(null);
  const sound = useLandingSound();
  const entryStep = entry && steps ? steps.entry[entry.index] : null;
  const filling = !!entryStep;
  const beginEntry = () => {
    setPlay(null);
    setTopic(null);
    setEntry({ index: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 5 : 0, paused: false });
  };
  useEffect(() => {
    if (!entry || entry.paused || !entryStep) return;
    const timer = window.setTimeout(() => {
      setEntry(current => current === entry ? { ...entry, index: entry.index + 1 } : current);
    }, entryStep.delay);
    return () => window.clearTimeout(timer);
  }, [entry, entryStep]);
  const [topic, setTopic] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const origin = useRef<HTMLButtonElement | null>(null);
  const sequence = play && steps ? steps[play.kind] : null;
  const step = sequence && play ? sequence[play.index] : null;
  const end = !!play && play.index + 1 === sequence?.length;
  const clear = () => { sound.stop(); setPlay(null); setTopic(null); setEntry(null); };
  const stop = () => {
    clear();
    origin.current?.focus();
  };
  const start = (kind: GuideKind, button?: HTMLButtonElement, guided = false) => {
    if (!steps) return;
    sound.stop();
    setEntry(null);
    if (button && guided) setTopic(null);
    if (button) origin.current = button;
    const manual = (guided && kind === 'life') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setPlay({ kind, index: 0, guided, playing: steps[kind].length > 1 && !manual });
    if (button) requestAnimationFrame(() => {
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  };
  useEffect(() => {
    if (!play?.playing || end) return;
    const timer = window.setTimeout(() => setPlay(current => current === play ? { ...play, index: play.index + 1 } : current), 1750);
    return () => window.clearTimeout(timer);
  }, [play, end]);
  useEffect(() => {
    if (!play) return;
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') stop(); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [!!play]);

  function entryControls(onReplay: () => void) {
    if (entry && steps) {
      const finish = () => { sound.stop(); setEntry({ index: steps.entry.length, paused: false }); };
      return <div className={s.entryBar} data-testid="grid25-entry" onKeyDown={e => {
        if (e.key === 'Escape') finish();
      }}>
        <button type="button" onClick={sound.toggle}>{sound.muted || !sound.ready ? '開啟音效' : '靜音'}</button>
        {entryStep && <button type="button" onClick={() => { sound.stop(); setEntry({ ...entry, paused: !entry.paused }); }}>{entry.paused ? '繼續' : '暫停'}</button>}
        {entryStep ? <button type="button" onClick={finish}>跳過</button>
          : <button type="button" onClick={() => {
            onReplay();
            if (!sound.muted) sound.unlock();
            setEntry({ index: 0, paused: false });
          }}>重播入格</button>}
      </div>;
    }
    return null;
  }
  function controls(evidence: LifeEvidence) {
    if (!sequence || !play || !step) return null;
    const move = (index: number) => setPlay({ ...play, index, playing: false });
    const { guided, kind } = play;
    const fifth = evidence?.fifthGuide;
    const line = kind === 'life';
    const change = (next: GuideKind) => {
      if (kind === 'lucky' && next === 'birth') setTopic(null);
      start(next, undefined, true);
      requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'start', behavior: 'instant' }));
    };
    return <div className={s.guide} ref={panel} tabIndex={-1} data-testid="grid25-guide" aria-label="生命三密碼演示" role="group">
      {guided ? <>
        <h3 aria-live="polite">{questions[kind]}</h3>
        <div>
          <button type="button" disabled={kind === 'birth'} onClick={() => change(line ? 'birth' : 'life')}>上一步</button>
          <button type="button" onClick={stop}>退出</button>
          {kind === 'lucky' ? <button type="button" onClick={() => change('birth')}>再看一次</button> :
            <button type="button" onClick={() => change(line ? 'lucky' : 'life')}>下一步</button>}
        </div>
      </> : <div>{(Object.keys(names) as GuideKind[]).map(kind =>
        <button type="button" key={kind} aria-pressed={play.kind === kind} onClick={() => start(kind)}>{names[kind]}</button>)}
        <button type="button" onClick={stop}>結束</button>
      </div>}
      {kind === 'lucky' && fifth && evidence ? <section className={s.fifthCard} key={fifth.code} aria-label="第五格阿修羅解說">
        <header aria-live="polite" aria-atomic="true">
          <b>{evidence.codes.luckyCode.display}<span>{evidence.codes.luckyCode.element}</span></b>
          <div><small>第五格 · 阿修羅貴人意象</small><strong>{fifth.title}</strong></div>
        </header>
        <p>{fifth.text}</p>
        <details name="grid25-fifth">
          <summary>看算式</summary>
          <p>{evidence.codes.calc.parts}</p>
          <p>{evidence.codes.calc.digits}</p>
          <small>各位數只相加一次，到這裡停止。</small>
        </details>
        <details name="grid25-fifth">
          <summary>意象出處</summary>
          <b>宮格第五格固定屬水。河圖數為「{fifth.number}」。</b>
          <a href={fifth.url} target="_blank" rel="noopener noreferrer">{fifth.source}</a>
          <strong>{fifth.label}</strong>
          <p>{fifth.provenance}</p>
          <small>{fifth.reference}</small>
        </details>
      </section> : <p aria-live="polite" aria-atomic="true"><small>{play.index + 1}/{sequence.length}</small> {step.formula}</p>}
      {kind === 'lucky' && evidence?.consultation && <AskTeacher data={evidence.consultation} topic={topic} key={topic} guided onDismiss={() => setTopic(null)} onReselect={() => { setTopic(null); change('life'); }} />}
      {kind === 'lucky' ? <details key="water"><summary>八字五行對照</summary>
        {evidence?.chart ? <>
          <p>{evidence.chart.lines.find(l => l.mode === '看')?.text}</p>
          <p>{evidence.chart.water}</p><small>{evidence.chart.voiceSource}</small>
        </> : evidence?.status ?? '暫時無法取得'}
      </details> :
        <div>
          <button type="button" disabled={!play.index} onClick={() => move(play.index - 1)}>{line ? '前一線' : '前一格'}</button>
          <button type="button" onClick={() => end ? setPlay({ ...play, index: 0, playing: true }) : setPlay({ ...play, playing: !play.playing })}>{end ? '重播' : play.playing ? '暫停' : '連播'}</button>
          <button type="button" disabled={end} onClick={() => move(play.index + 1)}>{line ? '下一線' : '下一格'}</button>
          {line && <button type="button" disabled={end} onClick={() => move(sequence.length - 1)}>快轉</button>}
        </div>}
      {kind === 'birth' && <>
        {end && <small>阿修羅 · {evidence?.arithmetic.find(l => l.mode === '心')?.text}</small>}
        <details key="pillars"><summary>八字對照</summary>
          {evidence?.chart ? <>{evidence.chart.birth}<p>{evidence.chart.ziwei}</p></> : evidence?.status ?? '暫時無法取得'}
        </details>
      </>}
      {line && evidence?.consultation && <>
        <small>阿修羅 · {evidence.arithmetic.find(l => l.mode === '快')?.text}</small>
        <p>改變人生，從這個號碼開始。</p>
        <div className={s.topics} role="group" aria-label="選擇面向">
          {evidence.consultation.topics.map(item =>
            <button type="button" key={item} aria-pressed={item === topic} onClick={() => setTopic(topic === item ? null : item)}>{item}</button>)}
        </div>
      </>}
    </div>;
  }
  return { start, step, clear, controls, topic, beginEntry, filling, entryStep, entryControls, paused: !!entry?.paused, sound };
}
