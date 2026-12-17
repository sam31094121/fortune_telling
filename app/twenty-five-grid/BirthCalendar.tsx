'use client';
import { useMemo, useState, type ReactNode } from 'react';
import { calendarMonth, type CalendarDraft } from '@/lib/twenty-five-grid/birth-calendar';
import s from './grid25.module.css';

export default function BirthCalendar({ draft, lunar, change, switchMode, stop, children, error }: {
  draft: CalendarDraft; lunar: boolean; switchMode: (lunar: boolean) => void;
  change: (draft: CalendarDraft, pick?: boolean) => void; stop: () => void;
  children: ReactNode; error: string;
}) {
  const [open, setOpen] = useState(false);
  const { year, month, leap } = draft;
  const info = useMemo(() => calendarMonth(lunar, { year, month, leap, day: '' }), [lunar, year, month, leap]);
  return <>
    <div className={s.calendarTabs} role="group" aria-label="出生曆法">
      {(['國曆','農曆'] as const).map((name,i) => <button type="button" key={name} aria-pressed={lunar === !!i}
        onClick={() => { if (lunar !== !!i) { setOpen(false); switchMode(!!i); } }}>{name}</button>)}
      <button type="button" aria-expanded={open} onClick={() => {
        if (!open) stop();
        setOpen(!open);
      }}>萬年曆</button>
    </div>
    {lunar && <label className={s.leap}><input type="checkbox" checked={leap} onChange={e => change({ ...draft, leap: e.target.checked })} /> 閏月</label>}
    {open && <section className={s.calendarBox} aria-label="萬年曆選日">
      <div><select aria-label="萬年曆西元年" value={year} onChange={e => change({ ...draft, year: e.target.value, day: '' })}>
        <option value="">西元年</option>{Array.from({length:lunar ? 188 : 200},(_,i) => 2099-i).map(y => <option value={y} key={y}>{y} 年</option>)}
      </select>
      <select aria-label="萬年曆月份" value={month} onChange={e => change({ ...draft, month: e.target.value, day: '' })}>
        <option value="">月份</option>{['01','02','03','04','05','06','07','08','09','10','11','12'].map(n => <option key={n} value={n}>{leap ? '閏' : ''}{n} 月</option>)}
      </select></div>
      {info.days.length ? <section className={s.days}>
        {Array.from('日一二三四五六').map(d => <span key={d}>{d}</span>)}
        {info.days.map((day,i) => <button type="button" key={day} style={!i ? {gridColumnStart: info.offset + 1} : undefined}
          aria-pressed={draft.day === day} onClick={() => { setOpen(false); change({ ...draft, day }, true); }}>{day}</button>)}
      </section> : !info.error && <small>先填西元出生年，再選月份。</small>}
    </section>}
    {(info.error || error) && <p role="alert" className={s.error}>{info.error || error}</p>}
    <div onInput={() => setOpen(false)}>{children}</div>
  </>;
}
