'use client';

/**
 * 分區收合：標題列一直在、內容預設收起，一次只把一個焦點攤開在客人眼前。
 * 只是顯示結構：內容仍然掛在畫面上（收合時 inert），不改任何文字、資料與計算。
 */
import type { ReactNode, Ref } from 'react';
import s from './grid25.module.css';

export default function Zone({ title, open, onToggle, className, testId, variant, innerRef, children }: {
  title: string; open: boolean; onToggle: () => void; className?: string; testId?: string; variant?: 'asura'; innerRef?: Ref<HTMLElement>; children: ReactNode;
}) {
  return (
    <section ref={innerRef} className={(variant === 'asura' ? s.asuraPanel + ' ' + s.zoneAsura : s.card) + ' ' + s.zone + (className ? ' ' + className : '')} data-testid={testId}>
      <h2 className={s.zoneHead}>
        <button type="button" className={s.zoneBtn} aria-expanded={open} data-testid={testId ? testId + '-toggle' : undefined} onClick={onToggle}>
          <span>{title}</span><i aria-hidden="true">▾</i>
        </button>
      </h2>
      <div className={s.fold + (open ? ' ' + s.foldOpen : '')} inert={!open}>
        <div className={s.foldInner}><div className={s.zoneBody}>{children}</div></div>
      </div>
    </section>
  );
}
