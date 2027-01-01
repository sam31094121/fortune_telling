'use client';

import HomeTranslatedText from '@/components/HomeTranslatedText';
import { useEffect, useMemo, useState } from 'react';
import type { BaziCustomerView } from './adapter';
import { BasicChartReading } from './BasicChartReading';
import ScoreExplainCard from '@/components/ScoreExplainCard';
import { noClassicExplainCard } from '@/lib/asura-score-explain';
import { CustomerEvidenceDrawer } from './CustomerAccordion';
import { WaterTreasureOrb, type ProductElement } from './WaterTreasureOrb';
import { getProductElementNameFromTraditional } from '@/lib/five-element-engine';
import { ElementUnsealSoundToggle } from '@/components/ElementUnsealSound';
import { useElementTreasureRitual } from '@/components/five-elements/useElementTreasureRitual';

type TeacherMode = 'CHART' | 'HORROR_GHOST';

const TEACHERS: Array<{ id: TeacherMode; title: string; subtitle: string }> = [
  { id: 'CHART', title: '易經老師解盤', subtitle: '交叉白話解說・結構、用神、運勢' },
  { id: 'HORROR_GHOST', title: '鬼魅老師解盤', subtitle: '壓力訊號、象徵意境與當下時間' },
];

/**
 * A tap must never feel like nothing happened. These stages rotate while the
 * reading is in flight so the wait always reads as "the system is working",
 * never as a frozen screen — even when the API answers in under a second.
 */
const GOOGLE_RITUAL_STAGES = [
  '正在核對本次出生資料，請稍候…',
];
const HORROR_RITUAL_STAGES = [
  '正在核對本次出生資料，請稍候…',
];
const GHOST_READING_MARKERS = ['第一道・磁場：', '第二道・詭異：', '第三道・因果：', '五元素封印：'] as const;
const GHOST_READING_SECTIONS = [
  { label: '第一道・磁場', sub: '干擾判讀', num: '01', wrap: 'border-white/10 bg-black/25', tone: 'text-rose-100', mark: 'text-rose-100/10' },
  { label: '第二道・詭異', sub: '異象顯跡', num: '02', wrap: 'border-rose-200/25 bg-rose-950/30 shadow-[inset_0_0_28px_rgba(127,29,29,0.18)]', tone: 'text-rose-100', mark: 'text-rose-100/15' },
  { label: '第三道・因果', sub: '因果鏈拆解', num: '03', wrap: 'border-violet-200/20 bg-violet-950/30 shadow-[inset_0_0_28px_rgba(76,29,149,0.16)]', tone: 'text-violet-100', mark: 'text-violet-100/15' },
] as const;

// 三道論述由後端運算輸出；前端只負責把整段文字拆成開場低語＋三道卡片＋封印卡美化呈現。拆不出固定標籤時退回整段顯示。
function splitGhostReading(reading: string) {
  const positions = GHOST_READING_MARKERS.map((marker) => reading.indexOf(marker));
  if (positions.some((index) => index < 0)) return null;
  for (let i = 1; i < positions.length; i += 1) if (positions[i] <= positions[i - 1]) return null;
  const bodies = GHOST_READING_MARKERS.map((marker, i) =>
    reading.slice(positions[i] + marker.length, i + 1 < positions.length ? positions[i + 1] : undefined).trim());
  return { intro: reading.slice(0, positions[0]).trim(), sections: bodies.slice(0, 3), seal: bodies[3] };
}

const MIN_RITUAL_MS = 3200;
const RITUAL_STAGE_INTERVAL_MS = 1100;

function delay(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms));
}

/**
 * Customer-facing five-element vocabulary is permanently the product system:
 * 空、風、水、火、地. Bazi can still calculate with traditional 五行 internally,
 * but no teacher or treasure may expose a competing 金、木、土 reward system.
 */
const ELEMENT_TREASURES: Record<'空' | '風' | '水' | '火' | '地', { name: string; power: string }> = {
  空: { name: '星界定軸環', power: '提醒你先騰出空間，讓真正重要的選擇回到中心。' },
  風: { name: '迴風續行符', power: '提醒你把卡住的事拆成下一個可執行的小步。' },
  水: { name: '潮汐回聲珠', power: '提醒你先接住感受，再決定如何回應。' },
  火: { name: '燼火定心燈', power: '提醒你把衝動收成清楚的表達與行動。' },
  地: { name: '地脈守界印', power: '提醒你先守住作息、界線與能承擔的承諾。' },
};

const BAZI_TREASURE_RITUALS: Record<'空' | '風' | '水' | '火' | '地', { title: string; scenes: [string, string, string, string] }> = {
  空: { title: '星淵虛空珠・解封儀式', scenes: ['第一幕・黑暗把雜訊吞沒，封印中央只剩一個安靜的空位。', '第二幕・細微光點開始校正漂移的方向，混亂慢慢退到邊緣。', '第三幕・空位化成定軸，讓真正重要的選擇重新對焦。', '終幕・虛空珠入背包；下一步，留給你親自踏出去。'] },
  風: { title: '蒼嵐御風珠・解封儀式', scenes: ['第一幕・封印裡的風停在原地，像一句沒有說完的話。', '第二幕・第一道氣流穿過裂縫，卡住的節奏開始有了出口。', '第三幕・風把雜亂吹成一條可走的路，只留下最小的一步。', '終幕・御風珠入背包；今天，先完成那一步。'] },
  水: { title: '深海潮汐珠・解封儀式', scenes: ['第一幕・潮聲被封在珠心，表面安靜得不自然。', '第二幕・深淺水紋開始推移，沒有說出口的感受逐漸浮起。', '第三幕・潮汐把混亂帶回節奏，讓回應不再只是衝動。', '終幕・潮汐珠入背包；先接住感受，再做選擇。'] },
  火: { title: '燼星業火珠・解封儀式', scenes: ['第一幕・火光被壓在封印下，只有微弱餘溫還在呼吸。', '第二幕・火線穿過裂縫，猶豫與衝動被照得無處可藏。', '第三幕・火焰收束成穩定的光，照出清楚的一句行動。', '終幕・業火珠入背包；把熱度放在真正要做的事上。'] },
  地: { title: '地脈琥珀珠・解封儀式', scenes: ['第一幕・地脈沉睡在琥珀深處，封印仍緊緊壓住核心。', '第二幕・金色紋理開始流動，散掉的節奏重新沉回地面。', '第三幕・琥珀裂開一道光，讓承諾與界線重新站穩。', '終幕・地脈珠入背包；下一步，真正落地。'] },
};

const PRODUCT_ORB_ORDER: readonly ProductElement[] = ['空', '風', '水', '火', '地'];

/** Shared by both teacher modes: exactly four sealed, comparison-only orbs. */
function BaziSealedComparisonOrbs({ primaryElement }: { primaryElement: ProductElement }) {
  return (
    <section className="mt-4 overflow-hidden rounded-2xl border-2 border-amber-100/30 bg-black/25 p-4 shadow-[inset_0_0_24px_rgba(251,191,36,0.06)]" aria-label="其餘四顆封印元素對照">
      <p className="text-xs font-black tracking-[0.14em] text-amber-100/90"><HomeTranslatedText text={"其餘四顆・封印對照"} /></p>
      <p className="mt-1 text-xs font-semibold leading-5 text-amber-50/70"><HomeTranslatedText text={"命盤只解封上方的主珠——它是你命盤的第一補強（用神）；其餘四顆維持封咒，作為完整元素對照。"} /></p>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {PRODUCT_ORB_ORDER.filter((element) => element !== primaryElement).map((element) => (
          <div key={element} className="relative flex min-h-[116px] flex-col items-center justify-center overflow-hidden rounded-xl border border-amber-100/20 bg-black/20 px-2 py-3 text-center">
            <span className="treasure-reveal-stage treasure-reveal-stage--sealed scale-[0.82]" aria-hidden="true"><WaterTreasureOrb element={element} released={false} preview /></span>
            <p className="mt-1 text-xs font-black text-amber-50">{element}<HomeTranslatedText text={"元素"} /></p>
            <p className="mt-0.5 text-[11px] font-semibold text-amber-100/65"><HomeTranslatedText text={"封印中・僅供對照"} /></p>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * 主珠照印後端的「第一補強」（八字引擎 elementPriority 第一名＝用神），前端不自己挑。
 * 2026-09-21 修正：舊版在前端挑「最弱的五行」，最弱不等於最需要——林佩君最弱的是土，
 * 土卻是她的仇神（剋用神水），同一頁「用神／忌神：水／金」旁邊叫她先補土。
 */
function getBaziElementTreasure(view: BaziCustomerView) {
  const firstReinforcement = view.reinforcement.priorityOrder[0]?.displayName?.replace('元素', '');
  const sourceElement = firstReinforcement || view.dayMaster.element;
  const element = ['空', '風', '水', '火', '地'].includes(sourceElement)
    ? sourceElement as '空' | '風' | '水' | '火' | '地'
    : getProductElementNameFromTraditional(sourceElement);
  return { element, ...ELEMENT_TREASURES[element] };
}

function currentLuck(view: BaziCustomerView) {
  return view.timeContext.activeDaYun ?? view.teacher.daYun[0] ?? null;
}

export function BaziTeacherModes({ view, onOpenFull }: { view: BaziCustomerView; onOpenFull: () => void }) {
  if (!view.traditionalGate.interpretationReady) {
    return (
      <section className="rounded-[20px] border border-amber-200/25 bg-amber-100/[0.05] p-5" aria-label="命盤資料說明">
        <ScoreExplainCard view={noClassicExplainCard()} />
        <BasicChartReading view={view} />
        <button type="button" onClick={onOpenFull} className="mt-3 min-h-[44px] rounded-xl border border-white/20 bg-white/[0.04] px-4 py-2 text-sm font-black text-white/80">查看已核對的基礎命盤</button>
      </section>
    );
  }
  return <VerifiedBaziTeacherModes key={JSON.stringify(view.birthInput)} view={view} onOpenFull={onOpenFull} />;
}

/**
 * 兩位老師只讀同一張 BaziCustomerView；不重算四柱、不改動既有核心。
 * 目前先提供可驗證的本地解讀模組，底層獨立 易經服務會在後續任務另行接入。
 */
function VerifiedBaziTeacherModes({ view, onOpenFull }: { view: BaziCustomerView; onOpenFull: () => void }) {
  const [active, setActive] = useState<TeacherMode>('CHART');
  const [treasurePulse, setTreasurePulse] = useState(0);
  const [googleReading, setGoogleReading] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [googleNotice, setGoogleNotice] = useState<string | null>(null);
  const [googleRun, setGoogleRun] = useState(0);
  const [googleStage, setGoogleStage] = useState(0);
  const [horrorReading, setHorrorReading] = useState<string | null>(null);
  const [horrorLoading, setHorrorLoading] = useState(false);
  const [horrorError, setHorrorError] = useState<string | null>(null);
  const [horrorNotice, setHorrorNotice] = useState<string | null>(null);
  const [horrorRun, setHorrorRun] = useState(0);
  const evidence = useMemo(() => {
    const luck = currentLuck(view);
    const timing = view.timeContext;
    return [
      { label: '日主', value: `${view.dayMaster.stem}${view.dayMaster.element}（${view.dayMaster.level}）` },
      { label: '格局', value: view.structurePattern.primaryPattern },
      { label: '用神／忌神', value: `${view.gods.usefulGod}／${view.gods.avoidGod}` },
      { label: '當前大運', value: luck ? `${luck.ageRange}｜${luck.pillar}` : '核心未提供可對應的大運' },
      { label: '流年', value: view.teacher.annual[0] ? `${view.teacher.annual[0].year}｜${view.teacher.annual[0].pillar}` : '核心未提供流年資料' },
      { label: '當下情境', value: `${timing.age === null ? '年齡未能換算' : `${timing.age} 歲`}｜${timing.currentYear}｜${timing.dayNight}` },
    ];
  }, [view]);

  const [horrorStage, setHorrorStage] = useState(0);
  const primaryLuck = currentLuck(view);
  const shortName = view.name.trim().slice(-2) || '你';
  const ageLabel = view.timeContext.age === null ? '年齡待確認' : `${view.timeContext.age} 歲`;
  const previousAgeLabel = view.timeContext.age === null ? '前一歲' : `${view.timeContext.age - 1} 歲`;
  const nextAgeLabel = view.timeContext.age === null ? '下一歲' : `${view.timeContext.age + 1} 歲`;
  const elementTreasure = useMemo(() => getBaziElementTreasure(view), [view]);
  const treasureRitual = BAZI_TREASURE_RITUALS[elementTreasure.element];
  const { released: treasureCollected, opening: treasureOpening, stage: ritualStage, start: startTreasureRitual, reseal: resealTreasure } = useElementTreasureRitual(elementTreasure.element);
  const ghostReply = `「${shortName}，以前沒有回答完的問題沒有消失；它只是變成你現在的慣性，等你看見它、替它做一個新的決定。」`;
  const episodeTitle = '鬼魅老師解封暗示提醒';

  const collectTreasure = () => {
    if (treasureOpening) return;
    setTreasurePulse((value) => value + 1);
    startTreasureRitual();
  };
  const googleRequest = useMemo(() => ({
    shortName,
    birthInput: view.birthInput,
  }), [shortName, view.birthInput]);
  const googleRequestKey = JSON.stringify(googleRequest);

  useEffect(() => {
    if (active !== 'CHART') return;
    const controller = new AbortController();
    let cancelled = false;
    setGoogleNotice(null);
    setGoogleReading(null);
    setGoogleLoading(true);
    setGoogleError(null);
    setGoogleStage(0);
    const stageTimer = window.setInterval(() => {
      setGoogleStage((stage) => (stage + 1) % GOOGLE_RITUAL_STAGES.length);
    }, RITUAL_STAGE_INTERVAL_MS);
    const request = fetch('/api/bazi/google-reading', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: googleRequestKey,
      signal: controller.signal,
    }).then(async (response) => {
      const json = await response.json() as { ok?: boolean; reading?: string; message?: string; notice?: string; source?: string };
      if (!response.ok || !json.ok || !json.reading) throw new Error(json.message || '易經老師解盤未返回內容。');
      return { reading: json.reading, notice: json.notice ?? (json.source === 'local-fallback' ? '雲端老師忙碌，已改用本機易經後備解盤（手機可正常閱讀）。' : null) };
    });
    // A tap must always visibly "run" for at least MIN_RITUAL_MS, even when
    // the API answers instantly — otherwise a fast reply reads as no reaction at all.
    Promise.allSettled([request, delay(MIN_RITUAL_MS)]).then(([result]) => {
      window.clearInterval(stageTimer);
      if (cancelled) return;
      if (result.status === 'fulfilled') {
        setGoogleReading(result.value.reading);
        setGoogleNotice(result.value.notice);
        setGoogleError(null);
      } else if (!(result.reason instanceof DOMException && result.reason.name === 'AbortError')) {
        setGoogleReading(null);
        setGoogleError(result.reason instanceof Error ? result.reason.message : '這段沒有古籍原典記載，我不亂編。');
      }
      setGoogleLoading(false);
    });
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(stageTimer);
    };
  }, [active, googleRequestKey, googleRun]);

  useEffect(() => {
    if (active !== 'HORROR_GHOST') return;
    const controller = new AbortController();
    let cancelled = false;
    setHorrorNotice(null);
    setHorrorReading(null);
    setHorrorLoading(true);
    setHorrorError(null);
    setHorrorStage(0);
    const stageTimer = window.setInterval(() => {
      setHorrorStage((stage) => (stage + 1) % HORROR_RITUAL_STAGES.length);
    }, RITUAL_STAGE_INTERVAL_MS);
    const request = fetch('/api/bazi/horror-reading', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: googleRequestKey,
      signal: controller.signal,
    }).then(async (response) => {
      const json = await response.json() as { ok?: boolean; reading?: string; message?: string; notice?: string; source?: string };
      if (!response.ok || !json.ok || !json.reading) throw new Error(json.message || '鬼魅解盤未返回內容。');
      return { reading: json.reading, notice: json.notice ?? (json.source === 'local-fallback' ? '雲端老師忙碌，已改用本機鬼魅後備解盤（手機可正常閱讀）。' : null) };
    });
    Promise.allSettled([request, delay(MIN_RITUAL_MS)]).then(([result]) => {
      window.clearInterval(stageTimer);
      if (cancelled) return;
      if (result.status === 'fulfilled') {
        setHorrorReading(result.value.reading);
        setHorrorNotice(result.value.notice);
        setHorrorError(null);
      } else if (!(result.reason instanceof DOMException && result.reason.name === 'AbortError')) {
        setHorrorReading(null);
        setHorrorError(result.reason instanceof Error ? result.reason.message : '這段沒有古籍原典記載，我不亂編。');
      }
      setHorrorLoading(false);
    });
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(stageTimer);
    };
  }, [active, googleRequestKey, horrorRun]);

  return (
    <section className="space-y-4 overflow-x-hidden" aria-label="易經八字老師解盤">
      <ScoreExplainCard view={noClassicExplainCard()} />
      <div className="rounded-[22px] border-2 border-amber-200/60 bg-[linear-gradient(135deg,rgba(120,53,15,0.28),rgba(2,6,23,0.68))] p-3.5 shadow-[0_0_28px_rgba(251,191,36,0.18)]">
        <p className="rounded-xl border-2 border-amber-100/60 bg-amber-300/12 px-3 py-2.5 text-xs font-black tracking-[0.14em] text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.12)]"><HomeTranslatedText text={"友善引導・先選一位老師開始解盤"} /></p>
        <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
          {TEACHERS.map((teacher) => {
            const selected = active === teacher.id;
            return (
              <button
                key={teacher.id}
                type="button"
                onClick={() => {
                  setActive(teacher.id);
                  // The 易經老師 card is intentionally never collapsible. A tap is an
                  // explicit request for a fresh reading, including when it is already selected.
                  if (teacher.id === 'CHART') setGoogleRun((value) => value + 1);
                  if (teacher.id === 'HORROR_GHOST') setHorrorRun((value) => value + 1);
                }}
                aria-pressed={selected}
                className={`min-h-[52px] touch-manipulation rounded-2xl border-2 px-4 py-3.5 text-left transition active:scale-[0.99] ${selected ? 'border-amber-100/90 bg-amber-300/[0.16] text-amber-50 shadow-[0_0_22px_rgba(251,191,36,0.2)] ring-1 ring-amber-100/35' : 'border-violet-200/45 bg-white/[0.05] text-white/80 shadow-[0_0_12px_rgba(139,92,246,0.08)] hover:border-violet-100/75 hover:bg-violet-400/[0.1]'}`}
              >
                <span className="block text-sm font-black">{teacher.title}</span>
                <span className="mt-1 block text-xs font-semibold opacity-65">{teacher.subtitle}</span>
              </button>
            );
          })}
        </div>
      </div>

      <section className="rounded-[20px] border border-cyan-200/20 bg-cyan-950/20 px-4 py-3">
        <p className="text-xs font-black tracking-[0.14em] text-cyan-100"><HomeTranslatedText text={"當下時間層・不改本命盤"} /></p>
        <p className="mt-1 text-sm font-semibold leading-6 text-white/75">
          {view.timeContext.age === null ? '年齡資料待確認' : `目前 ${view.timeContext.age} 歲`}・{view.timeContext.currentYear} 年・{view.timeContext.dayNight}<HomeTranslatedText text={"閱讀"} />{view.timeContext.activeDaYun ? `・正在走 ${view.timeContext.activeDaYun.ageRange} 的 ${view.timeContext.activeDaYun.pillar} 大運` : '・大運區間未能對應'}
          {view.timeContext.annualLuck ? `・流年 ${view.timeContext.annualLuck.pillar}` : ''}
        </p>
      </section>

      {active === 'CHART' && (
        <>
          <article className="flex flex-col rounded-[20px] border-2 border-cyan-200/55 bg-[linear-gradient(135deg,rgba(8,47,73,0.54),rgba(15,23,42,0.78))] p-4 shadow-[0_0_22px_rgba(34,211,238,0.12)]" aria-label="易經老師解盤">
            <div className="order-1 flex items-center justify-between gap-3">
              <p className="text-xs font-black tracking-[0.14em] text-cyan-100"><HomeTranslatedText text={"易經老師解盤・全盤白話翻譯"} /></p>
              <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-black ${googleLoading ? 'border-amber-100/55 bg-amber-300/10 text-amber-50' : googleReading ? 'border-emerald-100/55 bg-emerald-300/10 text-emerald-50' : 'border-cyan-100/35 bg-cyan-300/10 text-cyan-50/80'}`}>
                {googleLoading ? '正在生成' : googleReading ? '易經老師已完成' : '等待解盤'}
              </span>
            </div>
            <p className="order-2 mt-2 rounded-xl border border-cyan-100/20 bg-cyan-950/35 px-3 py-2 text-xs font-bold leading-5 text-cyan-50/75"><HomeTranslatedText text={"先核對本次出生資料與命盤，再依生辰卦提供文化解讀；核對未完成時暫不提供。"} /></p>
            {googleLoading && (
              <div className="order-3 mt-3 rounded-xl border border-cyan-100/25 bg-cyan-950/40 px-3 py-3" aria-live="polite">
                <div className="flex items-center gap-2">
                  <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-cyan-100/25 border-t-cyan-100" />
                  <p className="text-sm font-semibold leading-6 text-cyan-50/90">{GOOGLE_RITUAL_STAGES[googleStage]}</p>
                </div>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-black/40">
                  <div className="ritual-progress-sweep h-full w-1/3 rounded-full bg-gradient-to-r from-transparent via-cyan-100 to-transparent" />
                </div>
              </div>
            )}
            {googleNotice && (
              <p role="status" aria-live="polite" className="order-3 mt-3 w-full rounded-2xl border border-amber-200/35 bg-amber-950/50 px-3 py-2.5 text-[13px] leading-6 text-amber-50 shadow-[inset_0_0_12px_rgba(251,191,36,0.08)]">
                {googleNotice}
              </p>
            )}
      {googleError && (
              <div className="order-3 mt-2">
                <p className="text-sm font-semibold leading-6 text-rose-100"><HomeTranslatedText text={"易經老師解盤暫時未完成："} />{googleError}</p>
                <button type="button" onClick={() => setGoogleRun((value) => value + 1)} className="mt-2 min-h-[44px] w-full touch-manipulation rounded-xl border-2 border-cyan-100/70 bg-cyan-300/12 px-3 py-2.5 text-sm font-black text-cyan-50"><HomeTranslatedText text={"重新請 易經老師解盤"} /></button>
              </div>
            )}
            {googleReading && <p className="order-5 mt-4 rounded-2xl border border-cyan-100/30 bg-black/20 p-3 text-sm font-semibold leading-7 text-cyan-50/90">{googleReading}</p>}
            {googleReading && (
              <section className="five-element-treasure-card order-4 mt-4 overflow-hidden rounded-[1.45rem] border-2 border-amber-200/70 p-5" aria-label="今日五元素寶物行動">
                <p className="text-[11px] font-black tracking-[0.16em] text-amber-100"><HomeTranslatedText text={"依老師提醒・解開五元素寶石"} /></p>
                <div className="mt-3 grid grid-cols-1 items-center gap-5 rounded-2xl border-2 border-amber-100/55 bg-black/25 p-5 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
                  <div key={`google-treasure-${treasurePulse}`} className={`treasure-reveal-stage treasure-reveal-stage--${elementTreasure.element === '水' ? 'water' : 'standard'} treasure-reveal-stage--hero justify-self-center scale-[1.35] sm:scale-[1.78] ${treasureCollected ? 'treasure-reveal-stage--collected' : ''} ${treasureOpening ? 'treasure-reveal-stage--opening' : ''}`} aria-hidden="true">
                    <WaterTreasureOrb element={elementTreasure.element} released={treasureCollected || treasureOpening} burnSealOnRelease animating={treasureOpening} />
                  </div>
                  <div className="min-w-0 text-center sm:text-left">
                    <p className="text-[11px] font-black tracking-[0.16em] text-cyan-100/80"><HomeTranslatedText text={"命盤專屬補強方向"} /></p>
                    <h5 className="mt-1 font-serif text-2xl font-black leading-8 text-amber-50">{elementTreasure.element}<HomeTranslatedText text={"元素・"} />{elementTreasure.name}</h5>
                    <p className="mt-2 text-sm font-bold leading-6 text-amber-50/80">{elementTreasure.power}</p>
                    <p className={`mt-2 text-xs font-black tracking-[0.1em] ${treasureCollected ? 'text-emerald-100' : 'text-amber-100'}`}>{treasureOpening ? '封印正在鬆動・寶物即將入背包' : treasureCollected ? '已收下・今天的練習已啟動' : '未收下也可以直接執行這項練習'}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={treasureCollected ? resealTreasure : collectTreasure}
                  aria-pressed={treasureCollected}
                  disabled={treasureOpening}
                  className={`mt-3 w-full touch-manipulation rounded-xl border-2 px-3 py-3.5 text-sm font-black transition disabled:cursor-default disabled:opacity-90 ${treasureCollected ? 'border-emerald-200/75 bg-emerald-400/15 text-emerald-50' : 'border-amber-100/85 bg-amber-300/20 text-amber-50 shadow-[0_0_20px_rgba(251,191,36,0.2)]'}`}
                >
                  {treasureOpening ? '寶石正在解封・能量釋放中…' : treasureCollected ? '還原封印・再次進行完整儀式' : `依提醒解開${elementTreasure.element}元素寶石`}
                </button>
                <div className="mt-2 flex justify-end"><ElementUnsealSoundToggle /></div>
                <BaziSealedComparisonOrbs primaryElement={elementTreasure.element} />
              </section>
            )}
          </article>
        </>
      )}

      {active === 'HORROR_GHOST' && (
        <article className="relative overflow-hidden rounded-[24px] border border-rose-300/35 bg-[radial-gradient(circle_at_82%_6%,rgba(190,24,93,0.28),transparent_31%),linear-gradient(145deg,rgba(69,10,10,0.58),rgba(46,16,101,0.42),rgba(2,6,23,0.82))] p-5 shadow-[0_0_50px_rgba(190,24,93,0.14)]">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 top-10 h-36 w-36 animate-pulse rounded-full border border-rose-200/15 bg-rose-500/5 blur-[1px]" />
          <div aria-hidden="true" className="pointer-events-none absolute -left-16 bottom-16 h-52 w-52 rounded-full bg-violet-500/10 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-rose-100/60 to-transparent" />
          <div className="relative flex items-center justify-between gap-3">
            <p className="text-xs font-black tracking-[0.18em] text-rose-200"><HomeTranslatedText text={"恐怖鬼魅解命盤・集數式沉浸劇情"} /></p>
            <span className="rounded-full border border-rose-200/25 bg-rose-500/10 px-2 py-1 text-[10px] font-black tracking-[0.12em] text-rose-100"><HomeTranslatedText text={"原創恐怖遊戲"} /></span>
          </div>
          {/* 戲劇化情境提示卡依需求隱藏（2026-08-28）；「不代表真實事件」的界線已由後端提示詞強制寫進解盤內容本身 */}
          {false && (
            <p className="mt-2 rounded-xl border border-violet-200/15 bg-black/25 px-3 py-2 text-xs font-bold leading-5 text-violet-100/80"><HomeTranslatedText text={"戲劇化命盤遊戲情境：以同一張八字盤與當下時間層創作，不代表已發生的真實事件。"} /></p>
          )}
          <h4 className="relative mt-3 font-serif text-[1.38rem] font-black leading-8 text-white">{episodeTitle}</h4>
          <p className="relative mt-1 text-sm font-black leading-6 text-rose-100/90">{shortName}<HomeTranslatedText text={"，你現在"} />{ageLabel}<HomeTranslatedText text={"。這次解盤會用以前、現在、未來的生活節奏，陪你看懂眼前的訊號。"} /></p>
          {/* 「劇情壓力正在累積」跑馬提示依需求永久隱藏（2026-08-28），以後不再顯示 */}
          {false && (
            <div className="relative mt-3 flex items-center gap-2 rounded-xl border border-rose-200/30 bg-black/35 px-3 py-2 shadow-[inset_0_0_20px_rgba(190,24,93,0.08)]">
              <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-rose-300 shadow-[0_0_12px_rgba(253,164,175,0.95)]" />
              <p className="text-xs font-black tracking-[0.12em] text-rose-100"><HomeTranslatedText text={"劇情壓力正在累積・每一幕都比前一幕更靠近"} /></p>
            </div>
          )}
          {/* 流程說明段依需求隱藏（2026-08-28）；「非事件預言」的免責聲明由上方戲劇化情境提示卡保留，要恢復移除 false && 即可 */}
          {false && (
            <p className="relative mt-2 text-sm font-bold leading-6 text-rose-100/80"><HomeTranslatedText text={"這是原創虛構的恐怖遊戲，不是事件預言。本集先讓異常出現，再讓壓力逼近，最後由鬼魅回應前面留下的八字線索；每一段都能回到同一張盤核對。"} /></p>
          )}
          <div className="relative mt-4 grid grid-cols-3 gap-2" aria-label="恐怖鬼魅劇情結構">
            {[
              ['功能 01', '磁場', '干擾判讀・說中你當下的感受'],
              ['功能 02', '詭異', '異象顯跡・還沒散場的舊迴聲'],
              ['功能 03', '因果', '因果鏈拆解・封印決定下一幕'],
            ].map(([time, title, detail], index) => (
              <div key={time} className={`rounded-xl border p-3 ${index === 1 ? 'border-rose-200/35 bg-rose-500/10' : 'border-white/10 bg-black/20'}`}>
                <p className="text-[10px] font-black tracking-[0.16em] text-rose-200/80">{time}</p>
                <p className="mt-1 text-sm font-black text-white">{title}</p>
                <p className="mt-1 text-[11px] font-semibold leading-4 text-white/55">{detail}</p>
              </div>
            ))}
          </div>
          {/* 「本集命盤腳本」說明卡依需求隱藏（2026-08-28）：後端運作方式客戶沒必要看到；要恢復移除 false && 即可 */}
          {false && (
            <div className="relative mt-3 rounded-2xl border border-rose-200/15 bg-black/25 p-3" aria-label="劇情因果鏈">
              <p className="text-[10px] font-black tracking-[0.16em] text-rose-200/80"><HomeTranslatedText text={"本集命盤腳本・不是隨機故事"} /></p>
              <p className="mt-1 text-sm font-bold leading-6 text-white/75"><HomeTranslatedText text={"後端會用已鎖定的八字資料建立伏筆；客戶端只看以前的你留下的殘影、"} />{shortName}<HomeTranslatedText text={"現在的警報與未來的你面前的門縫。你不必先懂術語，照著這三段就能走完本集。"} /></p>
            </div>
          )}
          <section className="relative mt-3 rounded-2xl border-2 border-violet-200/35 bg-[linear-gradient(135deg,rgba(76,5,25,0.42),rgba(30,27,75,0.52))] p-4" aria-label="正式恐怖鬼魅八字解盤">
            <div className="flex items-center justify-between gap-3">
              <p className="ghost-reply-title"><HomeTranslatedText text={"鬼魅正式解盤・同盤回應"} /></p>
              <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-black ${horrorLoading ? 'border-amber-100/55 bg-amber-300/10 text-amber-50' : horrorReading ? 'border-emerald-100/55 bg-emerald-300/10 text-emerald-50' : 'border-rose-100/35 bg-rose-300/10 text-rose-100/80'}`}>{horrorLoading ? '正在生成' : horrorReading ? '鬼魅已回應' : '等待回應'}</span>
            </div>
            {/* 同盤說明卡依需求隱藏（2026-08-28）：又是講後端運作的說明，客戶不需要 */}
            {false && (
              <p className="mt-2 text-xs font-bold leading-5 text-violet-100/75"><HomeTranslatedText text={"和 易經老師解盤使用完全相同的八字資料與五元素寶石；鬼魅老師會用故事給你一個暗示提醒，最後引導你解開對應的寶石，不會塞進看不懂的術語。"} /></p>
            )}
            {/* 「第一步・解開寶石」按鈕依需求隱藏（2026-08-28）：所有隱藏元素一律不得再顯示，除非明確叫醒／顯示；解封入口保留下方鬼魅回應後的封印儀式 */}
            {false && (
              <button
                type="button"
                onClick={treasureCollected ? resealTreasure : collectTreasure}
                disabled={treasureOpening}
                className={`mt-3 w-full rounded-xl border-2 px-3 py-3 text-sm font-black transition disabled:cursor-default disabled:opacity-90 ${treasureCollected ? 'border-emerald-200/75 bg-emerald-400/15 text-emerald-50' : 'border-amber-100/85 bg-amber-300/20 text-amber-50 shadow-[0_0_20px_rgba(251,191,36,0.2)]'}`}
              >
                {treasureOpening ? '寶石正在解封・能量釋放中…' : treasureCollected ? '還原封印・再次進行完整儀式' : `第一步・解開${elementTreasure.element}元素寶石`}
              </button>
            )}
            {horrorLoading && (
              <div className="mt-3 rounded-xl border border-rose-100/25 bg-black/35 px-3 py-3" aria-live="polite">
                <div className="flex items-center gap-2">
                  <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-rose-100/25 border-t-rose-200" />
                  <p className="text-sm font-semibold leading-6 text-rose-100/90">{HORROR_RITUAL_STAGES[horrorStage]}</p>
                </div>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-black/40">
                  <div className="ritual-progress-sweep h-full w-1/3 rounded-full bg-gradient-to-r from-transparent via-rose-200 to-transparent" />
                </div>
              </div>
            )}
            {horrorNotice && (
              <p role="status" aria-live="polite" className="mt-3 w-full rounded-2xl border border-rose-200/35 bg-rose-950/50 px-3 py-2.5 text-[13px] leading-6 text-rose-50 shadow-[inset_0_0_12px_rgba(244,63,94,0.08)]">
                {horrorNotice}
              </p>
            )}
      {horrorError && <div className="mt-3"><p className="text-sm font-semibold leading-6 text-rose-100"><HomeTranslatedText text={"鬼魅回應暫時未完成："} />{horrorError}</p><button type="button" onClick={() => setHorrorRun((value) => value + 1)} className="mt-2 min-h-[44px] w-full touch-manipulation rounded-xl border-2 border-rose-100/70 bg-rose-300/10 px-3 py-2.5 text-sm font-black text-rose-50"><HomeTranslatedText text={"重新請鬼魅回應"} /></button></div>}
            {horrorReading && (() => {
              const parsed = splitGhostReading(horrorReading);
              if (!parsed) return <p className="ghost-reply-copy mt-3 rounded-xl border border-rose-100/20 bg-black/25 p-3">{horrorReading}</p>;
              return (
                <div className="mt-3 space-y-3">
                  <div className="relative overflow-hidden rounded-2xl border border-rose-100/25 bg-black/30 p-4">
                    <span aria-hidden="true" className="absolute right-3 top-1 font-serif text-5xl font-black text-rose-100/[0.08]">卦</span>
                    <p className="text-[11px] font-black tracking-[0.16em] text-rose-200/80"><HomeTranslatedText text={"隔門卜卦・開場低語"} /></p>
                    <p className="ghost-reply-copy relative mt-2">{parsed.intro}</p>
                  </div>
                  {GHOST_READING_SECTIONS.map((section, index) => (
                    <section key={section.label} className={`relative overflow-hidden rounded-2xl border p-4 ${section.wrap}`}>
                      <span aria-hidden="true" className={`absolute right-3 top-2 text-3xl font-black ${section.mark}`}>{section.num}</span>
                      <p className={`text-xs font-black tracking-[0.14em] ${section.tone}`}>{section.label}・{section.sub}</p>
                      <p className="mt-2 text-sm font-semibold leading-7 text-white/85">{parsed.sections[index]}</p>
                    </section>
                  ))}
                  <div className="relative overflow-hidden rounded-2xl border-2 border-amber-200/60 bg-amber-950/25 p-4 shadow-[inset_0_0_24px_rgba(251,191,36,0.1)]">
                    <span aria-hidden="true" className="absolute right-3 top-1 font-serif text-5xl font-black text-amber-100/[0.08]">封</span>
                    <p className="text-xs font-black tracking-[0.14em] text-amber-100"><HomeTranslatedText text={"五元素封印・今天就能做的一小步"} /></p>
                    <p className="relative mt-2 text-sm font-semibold leading-7 text-amber-50/90">{parsed.seal}</p>
                  </div>
                </div>
              );
            })()}
          </section>
          {horrorReading && <><section className="five-element-treasure-card five-element-treasure-card--horror relative mt-3 overflow-hidden rounded-2xl border-2 border-amber-200/70 p-5" aria-label="五元素寶物關卡">
            <p className="text-[10px] font-black tracking-[0.18em] text-amber-100"><HomeTranslatedText text={"依鬼魅老師提醒・解開五元素寶石"} /></p>
            <div className="mt-3 grid grid-cols-1 items-center gap-5 rounded-2xl border-2 border-amber-100/50 bg-black/25 p-5 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
              <div key={`horror-treasure-${treasurePulse}`} className={`treasure-reveal-stage treasure-reveal-stage--${elementTreasure.element === '水' ? 'water' : 'standard'} treasure-reveal-stage--hero justify-self-center scale-[1.78] ${treasureCollected ? 'treasure-reveal-stage--collected' : ''} ${treasureOpening ? 'treasure-reveal-stage--opening' : ''}`} aria-hidden="true">
                <WaterTreasureOrb element={elementTreasure.element} released={treasureCollected || treasureOpening} burnSealOnRelease animating={treasureOpening} />
              </div>
              <div className="min-w-0 text-center sm:text-left">
                <p className="text-[10px] font-black tracking-[0.2em] text-cyan-100/80"><HomeTranslatedText text={"命盤專屬補強方向"} /></p>
                <h5 className="mt-1 font-serif text-2xl font-black text-amber-50">{elementTreasure.element}<HomeTranslatedText text={"元素・"} />{elementTreasure.name}</h5>
                <p className={`mt-1 text-xs font-black tracking-[0.12em] ${treasureCollected ? 'text-emerald-100' : 'text-amber-100'}`}>{treasureOpening ? '魔珠正在裂開・寶珠正在釋放' : treasureCollected ? '魔珠已破・寶珠已入背包' : '這段沒有古籍原典記載，我不亂編。'}</p>
              </div>
            </div>
            <p className="mt-3 text-sm font-semibold leading-6 text-amber-50/85">{elementTreasure.power}<HomeTranslatedText text={"這是依命盤五行強弱得到的遊戲線索；收下它代表你願意練習這個方向，不是保證任何結果。"} /></p>
            <button
              type="button"
                onClick={treasureCollected ? resealTreasure : collectTreasure}
              aria-pressed={treasureCollected}
              disabled={treasureOpening}
              className={`mt-3 w-full rounded-xl border-2 px-3 py-2 text-sm font-black transition disabled:cursor-default disabled:opacity-90 ${treasureCollected ? 'border-emerald-200/75 bg-emerald-400/15 text-emerald-50' : 'border-amber-100/80 bg-amber-300/15 text-amber-50 shadow-[0_0_18px_rgba(251,191,36,0.18)]'}`}
            >
              {treasureOpening ? `封印儀式進行中・${ritualStage! + 1}/4` : treasureCollected ? '還原封印・再次進行完整儀式' : '解開封印・開始十二秒儀式'}
            </button>
            <div className="mt-2 flex justify-end"><ElementUnsealSoundToggle /></div>
            <BaziSealedComparisonOrbs primaryElement={elementTreasure.element} />
            {treasureOpening && ritualStage !== null && (
              <section className="mt-3 rounded-xl border border-amber-100/25 bg-black/25 px-3 py-3" aria-live="polite">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-black tracking-[0.12em] text-amber-100">{treasureRitual.title}</p>
                  <p className="text-[10px] font-bold text-amber-50/65"><HomeTranslatedText text={"十二秒儀式"} /></p>
                </div>
                <p className="mt-2 text-sm font-semibold leading-6 text-amber-50">{treasureRitual.scenes[ritualStage]}</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/40"><div className="h-full rounded-full bg-gradient-to-r from-amber-200 via-amber-50 to-cyan-100 transition-[width] duration-[2800ms] ease-linear" style={{ width: `${(ritualStage + 1) * 25}%` }} /></div>
              </section>
            )}
            {treasureCollected && (
              <div className="mt-3 rounded-xl border-2 border-cyan-100/50 bg-cyan-950/35 p-3">
              <p className="text-xs font-black tracking-[0.14em] text-cyan-100"><HomeTranslatedText text={"寶石已解封・選擇下一步"} /></p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <button type="button" onClick={() => setActive('CHART')} className="rounded-xl border-2 border-violet-100/50 bg-violet-300/10 px-3 py-2 text-sm font-black text-violet-50"><HomeTranslatedText text={"回到老師解盤"} /></button>
                  <button type="button" onClick={onOpenFull} className="rounded-xl border-2 border-amber-100/70 bg-amber-300/14 px-3 py-2 text-sm font-black text-amber-50"><HomeTranslatedText text={"進入完整命盤"} /></button>
                </div>
              </div>
            )}
          </section>
          <div className="mt-4 space-y-3 text-base font-semibold leading-7 text-white/75">
            <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/25 p-4">
              <span aria-hidden="true" className="absolute right-3 top-2 text-3xl font-black text-rose-100/10">01</span>
              <p className="text-xs font-black tracking-[0.14em] text-rose-100"><HomeTranslatedText text={"第一道・磁場・干擾判讀"} /></p>
              <p className="mt-2">{shortName}<HomeTranslatedText text={"，先不談玄的——談你的身體。最近是不是常常肩頸先僵、胃先縮，事情都還沒發生，警覺就先開機了？易經卜卦判定：你的雷達替太多人開著，訊號全往你這裡灌，所以你會累，不是因為你弱，是因為你接收得太多。磁場說的就是這件事：外面的壓力場，正在用你的身體先說話。"} /></p>
            </section>
            <section className="relative overflow-hidden rounded-2xl border border-rose-200/25 bg-rose-950/30 p-4 shadow-[inset_0_0_28px_rgba(127,29,29,0.18)]">
              <span aria-hidden="true" className="absolute right-3 top-2 text-3xl font-black text-rose-100/15">02</span>
              <p className="text-xs font-black tracking-[0.14em] text-rose-100"><HomeTranslatedText text={"第二道・詭異・異象顯跡"} /></p>
              <p className="mt-2">{shortName}<HomeTranslatedText text={"，那些反覆出現的老感覺——明明想拒絕卻先答應、明明累了卻先照顧別人——不是這幾天才長出來的。它們是還沒散場的舊迴聲：你很早就學會察言觀色、先扛起期待，因為當年那樣做最安全。詭異的不是有什麼跟著你，而是一套學來的慣性還在替過去的你做決定。"} /></p>
              <p className="mt-2"><HomeTranslatedText text={"被說中不用害怕。看見它從哪裡來，它就管不動你了。"} /></p>
            </section>
            <section className="relative overflow-hidden rounded-2xl border border-violet-200/20 bg-violet-950/30 p-4 shadow-[inset_0_0_28px_rgba(76,29,149,0.16)]">
              <span aria-hidden="true" className="absolute right-3 top-2 text-3xl font-black text-violet-100/15">03</span>
              <p className="text-xs font-black tracking-[0.14em] text-violet-100"><HomeTranslatedText text={"第三道・因果・因果鏈拆解"} /></p>
              <p className="mt-2">{shortName}<HomeTranslatedText text={"，卦把邏輯鏈攤開：當年學會的自保，變成今天的慣性；今天的慣性，累積成此刻身體的訊號。若照舊，代價會繼續往身上疊；若今天先做一件該做卻一直放著的小事，鏈條就從這一環鬆開。這不是命定，是條件式——下一幕由你選。"} /></p>
              <p className="mt-2 border-t border-violet-100/10 pt-2 text-sm font-black text-violet-100/85"><HomeTranslatedText text={"還有一句要說在前面：會長成這樣，那不是你的錯。那是當年最聰明的自保，只是現在的你，已經不需要付這麼大的代價了。"} /></p>
            </section>
          </div>
          <CustomerEvidenceDrawer items={evidence} />
          <section className="relative mt-3 overflow-hidden rounded-2xl border-2 border-rose-100/65 bg-[radial-gradient(circle_at_78%_16%,rgba(190,24,93,0.3),transparent_30%),linear-gradient(135deg,rgba(76,5,25,0.78),rgba(30,27,75,0.66),rgba(2,6,23,0.94))] p-5 shadow-[0_0_34px_rgba(190,24,93,0.23),inset_0_0_30px_rgba(190,24,93,0.16)]" aria-label="鬼魅回應">
            <span aria-hidden="true" className="absolute right-3 top-1 font-serif text-6xl font-black text-rose-100/[0.08]">答</span>
            <div className="relative flex items-center justify-between gap-2">
            <p className="ghost-reply-title"><HomeTranslatedText text={"鬼魅老師解封暗示提醒"} /></p>
              <span className="ghost-reply-status"><HomeTranslatedText text={"不要回頭"} /></span>
            </div>
            <p className="ghost-reply-lead relative mt-4">「{shortName}<HomeTranslatedText text={"，門外的聲音停了。不是它離開，而是它已經站在封印的另一邊，等你開口。」"} /></p>
            <p className="ghost-reply-copy relative mt-2">{ghostReply}</p>
            <p className="relative mt-5 border-l-2 border-rose-200/80 pl-3 text-sm font-black leading-6 text-rose-50"><HomeTranslatedText text={"這不是預言，而是鬼魅老師給你的暗示提醒：現在解開五元素寶石，帶著它的行動方向往下一步走。"} /></p>
          </section>
          </>}
        </article>
      )}
    </section>
  );
}
