'use client';

import { useRef, useState } from 'react';
import { type LifeEvidence } from '@/lib/twenty-five-grid/life-evidence';
import s from './grid25.module.css';

type Consultation = NonNullable<NonNullable<LifeEvidence>['consultation']>;
type Step = 'start' | 'recall' | 'person' | 'hint' | 'teacher';

export default function AskTeacher({ data, topic, guided, onReselect, onDismiss }: { guided?: boolean; onDismiss?: () => void; onReselect?: () => void; data: Consultation; topic: string | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const question = useRef<HTMLTextAreaElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [path, setPath] = useState<Step[]>(['start']);
  const [choice, setChoice] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const revision = useRef(0);
  const step = path[path.length - 1];
  const choices = data.steps?.choices ?? data.genericChoices;
  const selected = choice === null ? null : choices[choice];
  const sheet = data.sheets.find(item => item.topic === topic) ?? data.sheets[0];
  const messages = choice === null ? sheet.direct : sheet.choices[choice];
  const numbers = <section className={s.askNumbers}>
    <span>影響生命密碼<b>{data.numberLabel}</b>十二線共同總和</span>
    <span>{data.title ? '貴人號碼' : '第五格號碼'}<b>{data.code}</b>第一排第五格</span>
  </section>;
  const text = step === 'person' ? messages.person : step === 'teacher' ? messages.teacher : null;
  function navigate(next: Step[]) {
    revision.current++;
    setNotice('');
    setPath(next);
    if (next.length === 1) setChoice(null);
    if (dialog.current) dialog.current.scrollTop = 0;
    requestAnimationFrame(() => {
      if (dialog.current?.open) panel.current?.focus({ preventScroll: true });
    });
  }
  const go = (to: Step) => navigate([...path, to]);
  async function copy() {
    if (!text) return;
    const id = revision.current;
    const current = dialog.current;
    try {
      await navigator.clipboard.writeText(text);
      if (current?.open && revision.current === id) setNotice('已複製，請自行貼上。');
    } catch {
      if (!current?.open || revision.current !== id) return;
      question.current?.select();
      setNotice('請長按問句或按 Ctrl+C 複製。');
    }
  }
  return <>
    <button className={s.askOpen} type="button" aria-haspopup="dialog" onClick={() => {
      navigate(['start']);
      dialog.current?.showModal();
    }}>怎麼找貴人？</button>
    {guided && <>
      {numbers}
      <button className={s.consult} type="button" aria-haspopup="dialog" onClick={() => {
        navigate(['teacher']);
        dialog.current?.showModal();
      }}>請老師為我解讀</button>
    </>}
    <dialog onClose={() => { navigate(['start']); onDismiss?.(); }} className={s.askDialog} aria-label={step === 'teacher' ? '諮詢單預覽' : '幫我找貴人'} ref={dialog} onKeyDown={e => e.stopPropagation()}>
      <header><strong>{step === 'teacher' ? '諮詢單預覽' : '幫我找貴人'}</strong><button type="button" onClick={() => dialog.current?.close()}>關閉</button></header>
      {numbers}
      <div className={s.askStep} tabIndex={-1} ref={panel} aria-live="polite">
        <strong>{[data.title, topic, selected?.label].filter(Boolean).join(' · ')}</strong>
        {step === 'start' && <>
          <p>{data.steps?.prompt ?? '你需要哪種幫忙？'}</p>
          {!data.steps && data.guide && <p>{data.guide}</p>}
          <div className={s.askChoices}>
            {choices.map((item, index) => <button type="button" key={item.label} aria-label={item.label}
              onClick={() => { setChoice(index); go('recall'); }}>{item.label}</button>)}
          </div>
        </>}
        {step === 'recall' && selected && <>
          <p>{selected.prompt}</p>
          <div className={s.askActions}>
            <button type="button" onClick={() => go('person')}>想到人了</button>
            <button type="button" onClick={() => go('hint')}>還沒想到</button>
          </div>
        </>}
        {step === 'hint' && <p>{data.steps?.hint ?? data.guide ?? data.question}</p>}
        {text && <>
          <label>{step === 'person' ? '給對方的話' : '問老師的話'}
            <textarea ref={question} readOnly rows={step === 'person' ? 3 : 4} value={text} />
          </label>
          <div className={s.askActions}>
            <button type="button" onClick={copy}>複製問句</button>
            {step === 'teacher' && <a href={data.contactUrl} rel="noopener noreferrer" target="_blank">開啟官方 LINE</a>}
          </div>
          <small role="status">{notice}</small>
        </>}
        {step === 'teacher' && <small>開啟 LINE 不會自動傳送問句。</small>}
        {step === 'hint' && data.steps && data.guide && <details><summary>找人提示</summary>{data.guide}</details>}
      </div>
      <div className={s.askNav}>
        {path.length > 1 && <button type="button" onClick={() => navigate(path.slice(0, -1))}>上一步</button>}
        {step === 'teacher' && onReselect ? <button type="button" onClick={() => {
          dialog.current?.close();
          onReselect();
        }}>重選主題</button> : step !== 'start' && <button type="button" onClick={() => navigate(['start'])}>重選</button>}
        {step !== 'teacher' && <button type="button" onClick={() => go('teacher')} className={s.consult}>請老師為我解讀</button>}
      </div>
    </dialog>
  </>;
}
