'use client';

/**
 * 【五行星軌 × 固定五行星體｜融合升級版 V2】
 * 兩卡合一：
 * - 星軌層（SVG）：外圈相生環＋內部相剋五角星，一次性畫線動畫後靜態
 * - 星體層（Button）：真實比例＋十神、44px+ 觸控、點擊開 Drilldown 證據面板
 * - 互動升級：點擊某元素 → 與它相關的生剋線路亮起（誰生我／我生誰／誰剋我）
 * CORE CALCULATES ONCE. UI READS MANY TIMES. 零重算、零 易經補值、零假拆分。
 */

import HomeTranslatedText from '@/components/HomeTranslatedText';
import { useMemo, useState } from 'react';
import {
  BAZI_TEN_GOD_ORDER,
  buildFiveElementClickReading,
  buildTenGodClickReading,
  buildTenGodPrintGuide,
  visualTierFromPercent,
} from '@/lib/bazi-five-element-asura-reading';
import type { FiveElementOrbitItem, FiveElementOrbitViewModel } from './adapter';
import styles from './FiveElementOrbit.module.css';

type ElementKey = FiveElementOrbitItem['element'];

/** 黃金比例正五邊形圓心（viewBox 0–100），木上、火右上、土右下、金左下、水左上。 */
const NODE_CENTER: Record<ElementKey, { x: number; y: number }> = {
  WOOD: { x: 50, y: 17 },
  FIRE: { x: 81.38, y: 39.8 },
  EARTH: { x: 69.4, y: 76.7 },
  METAL: { x: 30.6, y: 76.7 },
  WATER: { x: 18.62, y: 39.8 },
};

const ORBIT_POSITIONS: Record<ElementKey, string> = {
  WOOD: 'left:50%;top:17%',
  FIRE: 'left:81.38%;top:39.8%',
  EARTH: 'left:69.4%;top:76.7%',
  METAL: 'left:30.6%;top:76.7%',
  WATER: 'left:18.62%;top:39.8%',
};

const ELEMENT_LINE: Record<ElementKey, string> = {
  WOOD: '#3cb887',
  FIRE: '#e05a4f',
  EARTH: '#d4b05a',
  METAL: '#e0c27a',
  WATER: '#4a90c4',
};

/** 固定五元素關係（前台名稱）：相生相鄰環、相剋五角星 */
const GENERATING_PAIRS: Array<[ElementKey, ElementKey]> = [
  ['WOOD', 'FIRE'], ['FIRE', 'EARTH'], ['EARTH', 'METAL'], ['METAL', 'WATER'], ['WATER', 'WOOD'],
];
const CONTROLLING_PAIRS: Array<[ElementKey, ElementKey]> = [
  ['WOOD', 'EARTH'], ['EARTH', 'WATER'], ['WATER', 'FIRE'], ['FIRE', 'METAL'], ['METAL', 'WOOD'],
];
const GENERATES_ME: Record<string, string> = { 風: '水', 火: '風', 地: '火', 空: '地', 水: '空' };
const I_GENERATE: Record<string, string> = { 風: '火', 火: '地', 地: '空', 空: '水', 水: '風' };
const CONTROLS_ME: Record<string, string> = { 風: '空', 火: '水', 地: '風', 空: '火', 水: '地' };

const NODE_RADIUS = 11.2;

function clipToRings(a: ElementKey, b: ElementKey) {
  const from = NODE_CENTER[a];
  const to = NODE_CENTER[b];
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  return {
    x1: from.x + ux * NODE_RADIUS,
    y1: from.y + uy * NODE_RADIUS,
    x2: to.x - ux * NODE_RADIUS,
    y2: to.y - uy * NODE_RADIUS,
    mx: (from.x + to.x) / 2,
    my: (from.y + to.y) / 2,
  };
}

function generatingArc(a: ElementKey, b: ElementKey) {
  const clipped = clipToRings(a, b);
  const cx = 50;
  const cy = 50;
  const vx = clipped.mx - cx;
  const vy = clipped.my - cy;
  const bulge = 1.18;
  return {
    ...clipped,
    qx: cx + vx * bulge,
    qy: cy + vy * bulge,
  };
}

function pairEnergy(items: FiveElementOrbitItem[], a: ElementKey, b: ElementKey) {
  const left = items.find((item) => item.element === a)?.value ?? 0;
  const right = items.find((item) => item.element === b)?.value ?? 0;
  return (left + right) / 2;
}

export function FiveElementOrbit({ view, evidence, tenGodsRanked = [], tenGodsMissing = [], plaquesOnly = false, printSurface = false }: {
  view: FiveElementOrbitViewModel;
  evidence?: Array<{ element: string; percent: number | null; stems: number; branches: number; hiddenStems: number; tenGodLabels: string[] }>;
  tenGodsRanked?: Array<{ tenGod: string; score: number }>;
  tenGodsMissing?: string[];
  plaquesOnly?: boolean;
  printSurface?: boolean;
}) {
  const [activeElement, setActiveElement] = useState<ElementKey | null>(null);
  const [activeTenGod, setActiveTenGod] = useState<string | null>(null);
  const percents = view.items.map((item) => item.value ?? 0);
  const activeItem = view.items.find((item) => item.element === activeElement) ?? null;
  const activeEvidence = activeItem ? evidence?.find((entry) => entry.element === activeItem.sourceLabel) ?? null : null;

  const rankedMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of tenGodsRanked) map.set(item.tenGod, item.score);
    return map;
  }, [tenGodsRanked]);

  const relatedElementsFor = (tenGod: string) =>
    view.items.filter((item) => item.tenGodLabels.includes(tenGod)).map((item) => item.sourceLabel);

  const printGuide = useMemo(() => {
    const elementByTenGod: Record<string, string> = {};
    for (const item of view.items) {
      for (const tenGod of item.tenGodLabels) {
        if (!elementByTenGod[tenGod]) elementByTenGod[tenGod] = item.sourceLabel;
      }
    }
    return buildTenGodPrintGuide({
      dayMasterLabel: view.centerLabel,
      tenGodsRanked,
      tenGodsMissing,
      elementByTenGod,
    });
  }, [tenGodsMissing, tenGodsRanked, view.centerLabel, view.items]);

  const elementReading = activeItem
    ? buildFiveElementClickReading({
      sourceLabel: activeItem.sourceLabel,
      displayLabel: activeItem.label,
      percent: activeItem.value,
      tenGodLabels: activeItem.tenGodLabels,
      stems: activeEvidence?.stems ?? 0,
      branches: activeEvidence?.branches ?? 0,
      hiddenStems: activeEvidence?.hiddenStems ?? 0,
      generatesMe: GENERATES_ME[activeItem.label] ?? activeItem.sourceLabel,
      iGenerate: I_GENERATE[activeItem.label] ?? activeItem.sourceLabel,
      controlsMe: CONTROLS_ME[activeItem.label] ?? activeItem.sourceLabel,
      dayMasterLabel: view.centerLabel,
    }, percents)
    : null;

  const tenGodReading = activeTenGod
    ? buildTenGodClickReading({
      tenGod: activeTenGod,
      score: rankedMap.get(activeTenGod) ?? null,
      present: rankedMap.has(activeTenGod) && !tenGodsMissing.includes(activeTenGod),
      relatedElements: relatedElementsFor(activeTenGod),
      dayMasterLabel: view.centerLabel,
    })
    : null;

  const reading = tenGodReading ?? elementReading;

  return (
    <div className={styles.card} data-bazi-five-card={plaquesOnly ? 'plaques' : 'true'} data-print-surface={printSurface ? 'true' : 'false'}>
      {!plaquesOnly && <div className={styles.stage} data-bazi-five-stage="true">
        <svg viewBox="0 0 100 100" className={styles.orbitSvg} aria-hidden="true">
          <defs>
            {(['WOOD', 'FIRE', 'EARTH', 'METAL', 'WATER'] as ElementKey[]).map((key) => (
              <linearGradient key={key} id={`feoLine${key}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f7edd4" />
                <stop offset="46%" stopColor={ELEMENT_LINE[key]} />
                <stop offset="100%" stopColor={ELEMENT_LINE[key]} />
              </linearGradient>
            ))}
          </defs>
          <circle cx="50" cy="50" r="36.5" fill="none" stroke="rgba(212,179,106,0.18)" strokeWidth="0.35" />
          {GENERATING_PAIRS.map(([a, b], index) => {
            const arc = generatingArc(a, b);
            const energy = pairEnergy(view.items, a, b);
            const related = activeElement === null || a === activeElement || b === activeElement;
            return (
              <g key={`g${index}`}>
                <path
                  d={`M ${arc.x1} ${arc.y1} Q ${arc.qx} ${arc.qy} ${arc.x2} ${arc.y2}`}
                  fill="none"
                  stroke={`url(#feoLine${a})`}
                  strokeLinecap="round"
                  strokeWidth={0.55 + energy / 70}
                  opacity={related ? 0.42 + energy / 90 : 0.16}
                />
                <text
                  data-bazi-link-label="sheng"
                  x={arc.qx}
                  y={arc.qy}
                  textAnchor="middle"
                  fill={ELEMENT_LINE[a]}
                  fontSize="3.1"
                  fontWeight="700"
                >
                  生
                </text>
              </g>
            );
          })}
          {CONTROLLING_PAIRS.map(([a, b], index) => {
            const line = clipToRings(a, b);
            const energy = pairEnergy(view.items, a, b);
            const related = activeElement === null || a === activeElement || b === activeElement;
            return (
              <g key={`c${index}`}>
                <line
                  x1={line.x1}
                  y1={line.y1}
                  x2={line.x2}
                  y2={line.y2}
                  stroke={`url(#feoLine${a})`}
                  strokeLinecap="round"
                  strokeDasharray="1.6 1.3"
                  strokeWidth={0.38 + energy / 90}
                  opacity={related ? 0.34 + energy / 110 : 0.12}
                />
              </g>
            );
          })}
        </svg>

        <div className={styles.centerSeal} data-bazi-center-seal="true">
          <div>
            <p className={styles.centerKicker}><HomeTranslatedText text={"日主"} /></p>
            <p className={styles.centerValue}>{view.centerLabel}</p>
          </div>
        </div>

        {view.items.map((item) => {
          const isActive = activeElement === item.element;
          const tier = visualTierFromPercent(item.value, percents);
          return (
            <button
              key={item.element}
              type="button"
              data-bazi-orbit-node={item.sourceLabel}
              data-wuxing={item.sourceLabel}
              data-print-keep="true"
              data-tier={tier}
              data-active={isActive ? 'true' : 'false'}
              aria-label={`查看${item.label}五行詳細分析`}
              aria-expanded={isActive}
              onClick={() => {
                setActiveTenGod(null);
                setActiveElement(isActive ? null : item.element);
              }}
              className={styles.node}
              style={{
                left: `${NODE_CENTER[item.element].x}%`,
                top: `${NODE_CENTER[item.element].y}%`,
              }}
            >
              <span className={styles.nodeInner}>
                <span>
                  <p className={`${styles.nodeGlyph} font-serif text-2xl font-black leading-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.4)]`}>{item.label}</p>
                  <p className={styles.nodePercent}>{item.value == null ? '—' : `${item.value}%`}</p>
                  <p className={styles.nodeGods}>
                    {item.tenGodLabels.length > 0
                      ? item.tenGodLabels.map((god) => <span key={god}>{god}</span>)
                      : '未提供'}
                  </p>
                </span>
              </span>
            </button>
          );
        })}
      </div>}

      {!plaquesOnly && <div className={styles.legend}>
        <span className={styles.legendItem}><span className={styles.legendSheng} /><HomeTranslatedText text={"外圈相生"} /></span>
        <span className={styles.legendItem}><span className={styles.legendKe} /><HomeTranslatedText text={"內星相剋"} /></span>
        <span><HomeTranslatedText text={"點星體或十神銘牌看依據"} /></span>
      </div>}

      <div className={styles.plaqueBoard} data-bazi-tengod-board="true">
        {BAZI_TEN_GOD_ORDER.map((tenGod) => {
          const score = rankedMap.get(tenGod);
          const present = score != null && !tenGodsMissing.includes(tenGod);
          const isActive = activeTenGod === tenGod;
          return (
            <button
              key={tenGod}
              type="button"
              data-bazi-tengod-plaque={tenGod}
              data-print-keep="true"
              data-present={present ? 'true' : 'false'}
              data-active={isActive ? 'true' : 'false'}
              aria-pressed={isActive}
              className={styles.plaque}
              onClick={() => {
                setActiveElement(null);
                setActiveTenGod(isActive ? null : tenGod);
              }}
            >
              <span className={styles.plaqueName}>{tenGod}</span>
              <span className={styles.plaqueScore}>{present ? String(score) : '未列'}</span>
            </button>
          );
        })}
      </div>

      <div className={styles.printGuide} data-bazi-tengod-print-guide="true" data-print-surface={printSurface ? 'true' : 'false'}>
        <p className={styles.printGuideTitle}>{printGuide.title}</p>
        <p className={styles.printGuideLead}>{printGuide.lead}</p>
        {printGuide.items.length > 0 ? (
          <div className={styles.printGuideGrid}>
            {printGuide.items.map((item) => (
              <div
                key={item.tenGod}
                className={styles.printGuideItem}
                data-bazi-tengod-print-item={item.tenGod}
              >
                <p className={styles.printGuideHead}>{item.heading}</p>
                <p className={styles.printGuideRole}>{item.role}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className={styles.printGuideEmpty}>{printGuide.emptyStatus}</p>
        )}
        <p className={styles.printGuideMissing}>{printGuide.missingLine}</p>
        <p className={styles.printGuideSource}>{printGuide.sourceLine}</p>
      </div>

      {reading && (
        <div className={styles.panel} data-bazi-reading-panel="true" data-bazi-tengod-plain={activeTenGod ?? ''}>
          <p className={styles.panelTitle}>{reading.title}</p>
          {reading.speech.map((line) => (
            <p key={line} className={styles.panelSpeech}>{line}</p>
          ))}
          {reading.facts.map((line) => (
            <p key={line} className={styles.panelFact}>{line}</p>
          ))}
          {activeItem && (
            <p className={styles.panelFact}>
              <HomeTranslatedText text={"對應十神："} />
              {activeItem.tenGodLabels.length > 0 ? activeItem.tenGodLabels.join('、') : '目前核心未提供此五行的正式十神映射'}
            </p>
          )}
          <div className={styles.sourceBlock}>
            <p className={styles.sourceHeading}>權威古籍來源</p>
            {reading.sources.map((source) => (
              <p key={source.url} className={styles.sourceLine}>
                《{source.title}》　{source.eraAuthor}　{source.chapter}　{source.edition}　
                <a className={styles.sourceLink} href={source.url} target="_blank" rel="noreferrer">{source.url}</a>
              </p>
            ))}
            <p className={styles.panelHonesty}>{reading.honesty}</p>
          </div>
        </div>
      )}
      <span hidden>{Object.keys(ORBIT_POSITIONS).join(',')}</span>
    </div>
  );
}
