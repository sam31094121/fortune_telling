'use client';
import { useCardWait } from '@/components/useCardWait';
import Link from 'next/link';
import styles from './DaishiCoin.module.css';
import lux from './DaishiLux.module.css';
import { useEffect, useRef, useState } from 'react';
import type { DaishiForm, DaishiResult } from '@/lib/iching-daishi';

const card = 'rounded-[26px] border border-amber-200/20 bg-[linear-gradient(145deg,rgba(10,12,18,0.98),rgba(32,26,16,0.94)_52%,rgba(8,10,16,0.98))] p-5 shadow-[0_20px_60px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.06)] sm:p-6';
const ordinal = ['一', '二', '三', '四', '五', '六'];
/**
 * 2026-12-23 CLS 修正：輸入規則要等 /api/iching-daishi 回來才出現「如何記錄六次投幣？」、「六次紀錄」銅幣區與頁尾取法，
 * 首次載入時這些區塊從無到有，把提問表單與「查看本卦與變卦」往下推（桌面 CLS 約 0.10、手機約 0.24～0.28）。
 * 等待期間先用與正式內容同結構、同文字的佔位（aria-hidden、不可操作），載入後原位換成真正內容，版面不再位移。
 * 只影響顯示，不改起卦與取辭規則；規則載入失敗時仍照舊只顯示錯誤訊息。
 */
const PENDING_STEP_LABELS = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'].map((position, index) => `第 ${index + 1} 次・${position}`);
const PENDING_TITLE = '《增刪卜易》卷一・占卦法';
export default function DaishiCard() {
  const [form, setForm] = useState<DaishiForm | null>(null);
  const [values, setValues] = useState<string[][]>(Array.from({length: 6}, () => ['', '', '']));
  const [step, setStep] = useState(0);
  const [confirmed, setConfirmed] = useState<boolean[]>(Array(6).fill(false));
  const [result, setResult] = useState<DaishiResult | null>(null);
  const [question, setQuestion] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useCardWait(busy || (!form && !error));
  const requestId = useRef(0);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (result) resultHeading.current?.focus(); }, [result]);
  const [teacherOpen, setTeacherOpen] = useState(false);
  const sourceJump = useRef(0);
  useEffect(() => {
    setTeacherOpen(false);
    if (!result && typeof window !== 'undefined' && /^#classic-\d+-\d+$/.test(window.location.hash)) {
      history.replaceState(history.state, '', window.location.pathname + window.location.search);
    }
    return () => { sourceJump.current++; };
  }, [result]);
  function openClassic(event: { preventDefault(): void }, id: string) {
    event.preventDefault(); setTeacherOpen(true);
    const jump = ++sourceJump.current;
    requestAnimationFrame(() => setTimeout(() => {
      if (jump !== sourceJump.current) return;
      const article = document.getElementById(`classic-${id}`);
      if (!article?.closest('details')?.open) return;
      article.focus({ preventScroll: true });
      article.scrollIntoView({ block: 'start' });
      history.replaceState(history.state, '', `#classic-${id}`);
    }, 0));
  }
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const control = new AbortController();
    fetch('/api/iching-daishi', { cache: 'no-store', signal: control.signal })
      .then(async response => { if (!response.ok) throw new Error(); return response.json(); })
      .then(setForm).catch(error => { if (error.name !== 'AbortError') setError('暫時無法取得輸入規則，請重新整理。'); });
    return () => { control.abort(); controller.current?.abort(); };
  }, []);
  function change(index: number, value: string[]) {
    requestId.current += 1; controller.current?.abort(); setBusy(false); setResult(null); setError('');
    setConfirmed(previous => previous.map((old, item) => item === index ? false : old));
    setValues(previous => previous.map((old, item) => item === index ? value : old));
  }
  async function submit() {
    controller.current?.abort(); controller.current = new AbortController();
    const id = ++requestId.current;
    setBusy(true); setError(''); setResult(null);
    try {
      const response = await fetch('/api/iching-daishi', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ throws: values, question }), signal: controller.current.signal });
      const data = await response.json();
      if (id !== requestId.current) return;
      if (!response.ok) { setError(data.error); return; }
      if (data.status !== 'CALCULATED' || data.ruleVersion !== form?.ruleVersion || data.reading?.status !== 'SOURCED_CLASSICAL_TEXT' || data.reading?.version !== form?.readingVersion || !Array.isArray(data.reading?.passages) || data.reading.passages.length === 0) { setError('暫時無法取得一致的卦象與經注結果，請重新整理。'); return; }
      setResult(data);
    } catch (error) {
      if (id === requestId.current && !(error instanceof Error && error.name === 'AbortError')) setError('暫時無法取得卦象，請稍後重試。');
    } finally { if (id === requestId.current) setBusy(false); }
  }
  const background = result?.asuraGuide?.background;
  return <main className={`${lux.stage} min-h-screen bg-[#080a10] px-4 py-5 text-amber-50 sm:px-6`}>
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <Link href="/" className="feature-home-link feature-home-link--cyan w-fit">返回首頁</Link>
      <section className={`${lux.intro} ${card} ${lux.panel}`}>
        <div className="flex items-start justify-between gap-4">
          <div><p className={`${lux.eyebrow} text-sm tracking-[0.18em] text-amber-200/75`}>古籍取法・六次成卦</p>
            <h1 className={`${lux.title} mt-2 font-serif text-3xl font-bold text-amber-50`}>易經八卦</h1>
            <span aria-hidden className={lux.rule} />
            <p className="sr-only">記錄真實結果，從初爻向上，呈現本卦與變卦。</p></div>
          <span aria-hidden className={lux.seal}><svg viewBox="0 0 100 100" className={lux.sealRing} fill="none" stroke="currentColor"><circle cx="50" cy="50" r="48" strokeOpacity="0.55" strokeWidth="0.6" /><circle cx="50" cy="50" r="31" strokeOpacity="0.4" strokeWidth="0.5" />{Array.from({ length: 8 }, (_, k) => <g key={k} transform={`rotate(${k * 45} 50 50)`} strokeWidth="1.6" strokeOpacity="0.8">{[0, 1, 2].map(row => ((k >> row) & 1) ? <line key={row} x1="43" x2="57" y1={8 + row * 4} y2={8 + row * 4} /> : <g key={row}><line x1="43" x2="48.5" y1={8 + row * 4} y2={8 + row * 4} /><line x1="51.5" x2="57" y1={8 + row * 4} y2={8 + row * 4} /></g>)}</g>)}{Array.from({ length: 64 }, (_, k) => <line key={'t' + k} transform={`rotate(${k * 5.625} 50 50)`} x1="50" x2="50" y1="20" y2={k % 8 === 0 ? 23.5 : 21.6} strokeWidth="0.45" strokeOpacity="0.6" />)}</svg><span className={lux.sealCore}>易</span></span>
        </div>
      </section>
      <section className={`${lux.panel} ${lux.panelCool} rounded-[26px] border border-cyan-200/20 bg-[linear-gradient(160deg,#0c0f16,#121d20,#080a10)] p-5 sm:p-6`}>
        <p className={`${lux.eyebrow} ${lux.recordLabel} text-sm tracking-widest text-cyan-100/65`}>六次紀錄</p>
        <h2 className="sr-only font-bold text-cyan-50">由下而上，逐次成爻</h2>
        {!form && !error && <details className={lux.instructions} aria-hidden="true" inert>
          <summary tabIndex={-1}>如何記錄六次投幣？</summary>
        </details>}
        {form && <details className={lux.instructions}>
          <summary>如何記錄六次投幣？</summary>
          <p>{form.instructions}</p>
          <p>投完三枚銅錢，點下方銅幣記錄實際朝上的面；再點可切換字面／背面，也可用下方選項。三枚都選好，按「確認第{ordinal[step]}次」。</p>
        </details>}
        <form onSubmit={event => { event.preventDefault(); void submit(); }}>
          <label className="mt-2 block text-amber-100">這次想問什麼？<textarea required maxLength={500} value={question} onChange={event => { change(0, values[0]); setQuestion(event.target.value); }} className={`${lux.field} mt-2 block w-full rounded-xl border border-amber-100/20 bg-[#111722] p-3 text-white`} rows={2} /></label>
          {!form && !error && <div aria-hidden="true" inert className={`${lux.tray} mt-3 rounded-2xl border border-amber-200/20 bg-black/20 p-3 sm:p-5`}>
            <div className={lux.progress}>
              {PENDING_STEP_LABELS.map((label, index) => <button key={label} type="button" tabIndex={-1} disabled className={lux.step} aria-current={index === 0 ? 'step' : undefined}><span aria-hidden>{ordinal[index]}</span></button>)}
            </div>
            <h3 className="mt-2 text-center font-serif text-xl text-amber-100">{PENDING_STEP_LABELS[0]}</h3>
            <p className="mt-1 text-center text-sm text-white/70">投完三枚銅錢，點下方銅幣記錄實際朝上的面。</p>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-5">{[0, 1, 2].map(index => <div key={index} className="text-center">
              <p className="mb-2 text-xs tracking-widest text-amber-100/70">第 {index + 1} 枚</p>
              <button type="button" tabIndex={-1} disabled className={styles.coin} data-face="unset">
                <span className={styles.bezel} /><span className={styles.dial} /><span className={styles.chapterRing} /><span className={styles.reflection} />
                <span className={styles.engraving}>？</span>
              </button>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">{['字', '背'].map(side => <button key={side} type="button" tabIndex={-1} disabled className={`min-h-11 flex-1 rounded-lg border font-serif text-base font-semibold tracking-[0.16em] ${side === '字' ? 'border-[#e2e0d6]/40 bg-[#d1d2cc] text-[#45443e]' : 'border-[#c4a76b]/30 bg-[#101115] text-[#bfa778]'}`}>{side}面</button>)}</div>
            </div>)}</div>
            <button type="button" tabIndex={-1} disabled className={`${lux.secondary} mt-5 min-h-12 w-full rounded-xl border border-amber-200/40 bg-amber-200/10 py-3 text-amber-100 disabled:opacity-40`}>確認第一次</button>
          </div>}
          {form && <div className={`${lux.tray} mt-3 rounded-2xl border border-amber-200/20 bg-black/20 p-3 sm:p-5`}>
            <div className={lux.progress} role="group" aria-label="六次紀錄進度">
              {form.fields.map((field,index) => <button key={field.label} type="button"
                aria-label={`${field.label}・${confirmed[index] ? '已確認' : '待確認'}`}
                aria-current={step === index ? 'step' : undefined} onClick={() => setStep(index)}
                className={lux.step} data-done={confirmed[index]}>
                <span aria-hidden>{ordinal[index]}</span>
              </button>)}
            </div>
            <h3 aria-live="polite" className="mt-2 text-center font-serif text-xl text-amber-100">{form.fields[step].label}</h3>
            <p className="mt-1 text-center text-sm text-white/70">投完三枚銅錢，點下方銅幣記錄實際朝上的面。</p>
            <p aria-live="polite" className="sr-only">{confirmed.map((done, index) => done ? `第${ordinal[index]}次已確認` : '').filter(Boolean).join('、')}</p>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-5">{values[step].map((face,index) => <div key={index} className="text-center">
              <p className="mb-2 text-xs tracking-widest text-amber-100/70">第 {index+1} 枚</p>
              <button type="button" className={styles.coin} data-face={face || 'unset'} aria-label={`第 ${index+1} 枚銅幣：${face ? `${face}面，點按切換` : '未選擇，點按選字面'}`} onClick={() => change(step, values[step].map((old,item) => item === index ? (face === '字' ? '背' : '字') : old))}>
                <span className={styles.bezel} />
                <span className={styles.dial} />
                <span className={styles.chapterRing} />
                <span className={styles.reflection} />
                <span className={styles.engraving}>{face || '？'}</span>
              </button>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">{['字','背'].map(side => <button key={side} type="button" aria-label={`第 ${index+1} 枚${side}面`} aria-pressed={face === side} onClick={() => change(step, values[step].map((old,item) => item === index ? side : old))} className={`min-h-11 flex-1 rounded-lg border font-serif text-base font-semibold tracking-[0.16em] ${face === side ? (side === '字' ? 'border-[#e8cb87] bg-[linear-gradient(135deg,#f3eee2,#d6d8d3)] text-[#34332e] shadow-[inset_0_0_0_1px_#f4eee0,0_0_12px_#e3be6125]' : 'border-[#e8cb87] bg-[linear-gradient(135deg,#33343a,#08090c)] text-[#e8ce94] shadow-[inset_0_0_0_1px_#d1b677,0_0_12px_#e3be6125]') : (side === '字' ? 'border-[#e2e0d6]/40 bg-[#d1d2cc] text-[#45443e]' : 'border-[#c4a76b]/30 bg-[#101115] text-[#bfa778]')}`}>{side}面</button>)}</div>
            </div>)}</div>
            <button type="button" disabled={values[step].some(face => !face) || confirmed[step]} onClick={() => { setConfirmed(previous => previous.map((old,index) => index === step ? true : old)); if(step < 5) setStep(step+1); }} className={`${lux.secondary} mt-5 min-h-12 w-full rounded-xl border border-amber-200/40 bg-amber-200/10 py-3 text-amber-100 disabled:opacity-40`}>{confirmed[step] ? `第${ordinal[step]}次已確認` : `確認第${ordinal[step]}次${step === 5 ? '・完成紀錄' : ''}`}</button>
          </div>}
          <button disabled={!form || busy || confirmed.some(value => !value)} className={`${lux.primary} mt-5 w-full rounded-2xl border border-amber-100/40 bg-gradient-to-r from-amber-200 to-yellow-600 px-5 py-4 text-lg font-bold text-stone-950 shadow-[0_6px_26px_rgba(214,164,62,0.2)] disabled:opacity-50`}>{busy ? '正在排卦' : '查看本卦與變卦'}</button>
        </form>
        {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200/20 bg-rose-500/10 p-3 text-rose-100">{error}</p>}
      </section>
      {result && <section aria-label="六爻卦象結果" aria-live="polite" className={`${card} ${lux.panel}`}>
        <h2 ref={resultHeading} tabIndex={-1} className={lux.chartHeading}>六爻成象</h2>
        <div className={lux.charts}>
          {[{ label: '本卦', hex: result.primary }, { label: '變卦', hex: result.changed }].map(({label, hex}) => (
            <div key={label} className={lux.chart}>
              <p>{label}</p>
              <strong>{hex.name}</strong>
              <div className={lux.bars} role="img" aria-label={`${label}・${hex.name}・${hex.glyph}`}>
                {hex.lines.map((yang, index) => <span key={index} data-yang={yang} />)}
              </div>
            </div>
          ))}
        </div>
        <p className={lux.changeNote}>{result.changingText}</p>
        <h2 className="font-serif text-2xl text-amber-100">阿修羅帶你讀卦</h2>
        <p className="mt-3 whitespace-pre-wrap break-words text-amber-50">你問的是：{result.question}</p>
        {result.asuraGuide && <div className="my-4 space-y-2 leading-7">
          <p>{result.asuraGuide.overview}</p>
          {(result.asuraGuide.background?.modern?.draft || result.asuraGuide.passages.some(p => p.modern?.draft)) &&
            <p className="text-sm text-amber-200">本機試讀・白話稿待審</p>}
          {background && <div>
            <p className="font-semibold">本卦怎麼看</p>
            {result.asuraGuide.background.modern?.lines?.map((line, i) => <p key={i}>{line}</p>) ??
              <p>{result.asuraGuide.background.modern?.text ?? '這卦的現代白話正在核對，你可以先看卦辭。'}</p>}
            {background.supplement === undefined
              ? <a href={background.url} target="_blank" rel="noreferrer" className="text-cyan-200 underline">{background.title}原文</a>
              : <a href={`#classic-${background.id}`} onClick={event => openClassic(event, background.id)} className="text-cyan-200 underline">
                  {background.supplement ? '本卦背景' : '本卦背景・同此次取辭'}｜{background.title}原文
                </a>}
          </div>}
          {result.asuraGuide.passages.map(passage => <div key={passage.id}>
            <p>{passage.priority === 'primary' ? '這次的重點' : '搭配這段一起看'}：<a className="text-cyan-200 underline" href={`#classic-${passage.id}`} onClick={event => openClassic(event, passage.id)}>{passage.title}</a></p>
            {passage.modern ? <><blockquote>「{passage.modern.quote}」</blockquote>{passage.id !== result.asuraGuide.background?.id &&
              (passage.modern.lines?.map((line, i) => <p key={i}>{line}</p>) ?? <p>{passage.modern.text}</p>)}</>
              : <p className="text-sm text-white/75">這一段的白話還在核對。點上面的段名，可以看老師版原文。</p>}
          </div>)}
        </div>}
        <details open={teacherOpen} onToggle={event => setTeacherOpen(event.currentTarget.open)} aria-label="老師版・卦象、經注與來源" className={`${lux.drawer} mt-5 rounded-2xl border border-amber-200/20 p-4`}>
        <summary className="cursor-pointer font-serif text-xl text-amber-100">老師版・卦象、經注與來源</summary>
        <p className="mt-4 text-sm tracking-widest text-amber-200/75">六爻成象</p>
        <div className="mt-4 grid grid-cols-6 gap-2" aria-label="六爻動靜燈帶">
          {result.lines.map(line => <div key={line.position} className={`${lux.lineCell} rounded-xl border px-1 py-3 text-center ${line.moving ? 'border-amber-200/60 bg-amber-300/15 shadow-[0_0_18px_rgba(251,191,36,0.25)]' : 'border-white/10 bg-white/[0.03]'}`}>
            <span aria-hidden className={`mx-auto mb-2 block h-2.5 w-2.5 rounded-full ${line.moving ? 'bg-amber-200 shadow-[0_0_10px_#fbbf24]' : 'bg-slate-500'}`} />
            <span className="block text-sm">{line.label}</span><span className="text-xs text-amber-100/70">{line.moving ? '動' : '靜'}</span>
          </div>)}
        </div>
        <p className="mt-4 text-center text-amber-100">{result.changingText}</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {[{ label: '本卦', hex: result.primary }, { label: '變卦', hex: result.changed }].map(item => <div key={item.label} className={`${lux.hexCard} rounded-2xl border border-amber-200/15 bg-black/20 p-4 text-center`}>
            <p className="text-sm tracking-widest text-amber-100/65">{item.label}</p><p aria-hidden className={`${lux.glyph} my-2 font-serif text-6xl text-amber-100`}>{item.hex.glyph}</p>
            <h2 className="font-serif text-xl font-bold sm:text-2xl">{item.hex.name}</h2><p className="mt-2 text-sm text-white/65">上{item.hex.upper}・下{item.hex.lower}</p>
          </div>)}
        </div>
        <section aria-label="古籍卦爻辭解說" className="mt-6 border-t border-amber-200/20 pt-5">
          <h2 className="font-serif text-2xl font-semibold text-amber-100">{result.reading.title}</h2>
          <p className="mt-2 text-sm leading-7 text-white/70">{result.reading.scope}</p>
          <p className="mt-3 rounded-xl border border-amber-200/20 bg-amber-200/5 p-3 leading-7 text-amber-100">取辭：{result.reading.selection.selection}</p>
          {result.reading.authorInferenceNote && <p className="mt-2 text-sm leading-6 text-white/65">{result.reading.authorInferenceNote}</p>}
          {[...result.reading.passages, ...(background?.supplement ? [background.supplement] : [])].map(passage => <article key={passage.id} tabIndex={-1} id={`classic-${passage.id}`} className={`${lux.passage} mt-4 rounded-2xl border border-amber-200/20 bg-black/20 p-4 sm:p-5`}>
            <p className="text-sm tracking-widest text-amber-200/70">{passage.priorityLabel}</p>
            <h3 className="mt-2 font-serif text-xl font-semibold text-amber-50">{passage.title}</h3>
            <div className="mt-3"><p className="text-sm text-amber-100/80">經文與古注原文</p>
              <div className="mt-3 whitespace-pre-wrap break-words text-base leading-8 text-white/85">{passage.text}</div>
            </div>
            <a href={passage.source.url} target="_blank" rel="noreferrer" className="mt-4 block text-sm text-cyan-200 underline">{passage.source.title}・固定版本</a>
            <p className="mt-2 text-xs leading-6 text-white/55">{passage.source.authors}</p>
            {passage.parallelEdition && <p className="mt-2 text-sm leading-6 text-white/70">
              對讀本：<a href={passage.parallelEdition.url} target="_blank" rel="noreferrer" className="text-cyan-200 underline">{passage.parallelEdition.title}</a>
              {' · '}{passage.parallelEdition.status} · Kanripo 錄文（<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="text-cyan-200 underline">CC BY-SA 4.0</a>）
            </p>}
            {passage.source.corrections.map(correction => <p key={correction.id} className="mt-2 text-xs leading-6 text-white/65">{correction.displayNote} <a href={correction.scanUrl} target="_blank" rel="noreferrer" className="text-cyan-200 underline">影印依據</a></p>)}
          </article>)}
          <a href={result.reading.selection.sourceUrl} target="_blank" rel="noreferrer" className="mt-4 block text-sm text-cyan-200 underline">取辭依據：{result.reading.selection.sourceTitle}</a>
          {result.reading.selection.diagramCommentary && <a href={result.reading.selection.diagramCommentary} target="_blank" rel="noreferrer" className="mt-2 block text-sm text-cyan-200 underline">三爻變圖序注解</a>}
          <p className="mt-3 text-xs leading-6 text-white/55">{result.reading.sourceNote}</p>
          <p className="mt-1 text-xs leading-6 text-white/55">{result.reading.attribution}</p>
        </section>
        <details className="mt-5 rounded-2xl border border-white/10 p-4"><summary className="cursor-pointer text-amber-100">核對六次紀錄與來源</summary>
          <div className="mt-3 space-y-2">{result.displayLines.map(line => <p key={line.position} className="flex justify-between gap-2 text-sm text-white/75"><span>{line.detail}</span><span>{line.inputLabel}</span></p>)}</div>
          <a className="mt-4 block text-sm text-cyan-200 underline" href={result.source.url} target="_blank" rel="noreferrer">{result.source.title}</a>
          <p className="mt-2 text-xs leading-6 text-white/55">{result.source.scope}</p>
        </details>
        </details>
      </section>}
      {!form && !error && <p aria-hidden="true" className="px-2 text-center text-sm leading-6 text-amber-100/55">取法：{PENDING_TITLE}・不使用時辰或舊評分</p>}
      {form && <p className="px-2 text-center text-sm leading-6 text-amber-100/55">取法：{form.title}・不使用時辰或舊評分</p>}
    </div>
  </main>;
}
