'use client';

/**
 * 【易經八字｜Customer Frontend Visual Rebuild V1】
 * 三層固定架構（不得混成一頁）：
 *   LEVEL 1 八字命工卡 → LEVEL 2 老師專業解盤 → LEVEL 3 完整傳統命盤
 * 鐵律：只呈現後端資料，前端零計算（Adapter 只做映射）。
 */

import HomeTranslatedText from '@/components/HomeTranslatedText';
import { useRef, useState } from 'react';
import { toBaziCustomerView, validateBaziCustomerViewPipeline } from './adapter';
import { BaziHeroCard } from './BaziHeroCard';
import { BaziTeacherModes } from './BaziTeacherModes';
import { ProfessionalBaziTable } from './ProfessionalBaziTable';
import { BaziBottomActions } from './BaziBottomActions';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function BaziCustomerShell({ result, hourUnknown }: { result: any; hourUnknown: boolean }) {
  // 命盤一旦通過資料驗證，就優先穩定呈現兩位老師；避免重新渲染後又回到空白收合狀態。
  const [level, setLevel] = useState<'teacher' | 'full' | null>('teacher');
  const detailRef = useRef<HTMLDivElement | null>(null);

  const view = toBaziCustomerView(result, hourUnknown);
  const pipelineIssues = validateBaziCustomerViewPipeline(result, view, hourUnknown);

  const openLevel = (next: 'teacher' | 'full') => {
    setLevel(next);
    requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: 'start' }));
  };

  if (pipelineIssues.length > 0) {
    return (
      <section className="rounded-[24px] border border-rose-300/25 bg-rose-500/[0.06] p-5 text-center sm:p-6">
        <p className="text-lg font-black text-rose-100" data-honesty-sentence="true"><span className="whitespace-nowrap" data-honesty-phrase="記載"><HomeTranslatedText text={"這段沒有古籍原典記載，"} /></span><span className="whitespace-nowrap" data-honesty-phrase="亂編"><HomeTranslatedText text={"我不亂編。"} /></span></p>
        <p className="mt-1 text-sm font-semibold text-white/55"><HomeTranslatedText text={"Final Render Gate 未通過，系統已停止顯示命盤。"} /></p>
        <p className="mt-3 text-xs font-semibold leading-5 text-white/40">{pipelineIssues.join('；')}</p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* LEVEL 1｜命工卡 */}
      <BaziHeroCard view={view} />

      {/* LEVEL 2 / 3 */}
      <div ref={detailRef} className="scroll-mt-24">
        {level === 'teacher' && (
          <div>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h3 className="whitespace-nowrap text-base font-black text-[color:var(--text-main)] sm:text-xl"><HomeTranslatedText text={view.traditionalGate.interpretationReady ? '兩位老師解盤' : '命盤資料說明'} /></h3>
              <p className="text-xs font-bold text-white/40"><HomeTranslatedText text={view.traditionalGate.interpretationReady ? '同盤鎖定，切換解讀。' : '依本次排盤逐項列示。'} /></p>
            </div>
            <BaziTeacherModes view={view} onOpenFull={() => openLevel('full')} />
          </div>
        )}
        {level === 'full' && (
          <div>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="text-xl font-black text-[color:var(--text-main)]"><HomeTranslatedText text={"完整傳統八字命盤"} /></h3>
              <p className="text-xs font-bold text-white/40"><HomeTranslatedText text={"專業核對用"} /></p>
            </div>
            <ProfessionalBaziTable result={result} hourUnknown={hourUnknown} />
          </div>
        )}
      </div>

      <BaziBottomActions active={level} onTeacher={() => openLevel('teacher')} onFull={() => openLevel('full')} />
    </div>
  );
}
