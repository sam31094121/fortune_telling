'use client';
import { useEffect, useRef } from 'react';
import type { BeastElement } from '@/lib/beast-game/elements';
import { ELEMENT_PALETTE } from '@/lib/beast-game/element-palette';
import { counterVisualPath } from '@/lib/beast-game/match3/counter-visual';
import { arcControl, quadPoint, queryAim } from '@/lib/beast-game/match3/live-aim';
import styles from './Match3Board.module.css';
import PlayerLightning from './PlayerLightning';

export interface ElementFlight { id: string; element: BeastElement; x1: number; y1: number; x2: number; y2: number; amount: number; sourceId?: string; targetId?: string; sourceName?: string; targetName?: string; hpBefore?: number; hpAfter?: number; targetAsura?: boolean; multiplier?: number }

const shapes: Record<BeastElement,string> = {
  SPACE:'M-22,-3 L10,-5 L26,0 L10,5 L-22,3 Z M-12,-9 L-12,9',
  AIR:'M-23,3 Q-12,-12 0,0 Q12,12 23,-3 M0,0 L9,-12 M9,-12 L14,-2',
  WATER:'M-22,0 Q-4,-14 24,0 Q-4,14 -22,0 Z',
  FIRE:'M-22,7 Q-6,4 -10,-12 Q4,-5 24,0 Q8,13 -22,7 Z',
  EARTH:'M-16,-11 L8,-14 L22,-3 L16,12 L-8,14 L-22,3 Z',
};

function hostOf(svg: SVGSVGElement | null | undefined): Element | null {
  return svg?.closest('section[data-mode], [data-mode]') ?? svg?.parentElement ?? null;
}

function FlightPath({ f, side, refinedLightning }: { f: ElementFlight; side: 'ally'|'enemy'; refinedLightning: boolean }) {
  const svgRef = useRef<SVGGElement>(null);
  const weaponRef = useRef<SVGGElement>(null);
  const trailRef = useRef<SVGPathElement>(null);
  const impactRef = useRef<SVGGElement>(null);
  const enemy = side === 'enemy';
  const character = counterVisualPath(f.sourceId ?? '', f.element, f.x1, f.y1, f.x2, f.y2);
  const visual = enemy || character.lightning ? character : null;
  const refined = refinedLightning && !enemy && character.lightning && f.amount > 0;

  useEffect(() => {
    const svg = svgRef.current?.ownerSVGElement;
    const host = () => hostOf(svg);
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const dur = reduce ? 0 : (enemy ? 400 : 650);
    const start = performance.now();
    let raf = 0;
    let settle = 0; // GB-13：尺寸改變後多畫幾幀，等棋盤／側欄重新量測完成
    const samples: { x: number; y: number }[] = [];
    const sourceSel = enemy
      ? `[data-testid="match3-enemy"][data-id="${f.sourceId}"]`
      : `[data-testid="match3-ready-energy-orb"][data-source-id="${f.sourceId}"], [data-testid="match3-ally"][data-id="${f.sourceId}"]`;
    const targetSel = enemy
      ? `[data-testid="match3-ally"][data-id="${f.targetId}"]`
      : `[data-testid="match3-enemy"][data-id="${f.targetId}"]`;

    const readEnds = () => {
      const h = host();
      if (!h) return { x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2 };
      const a = queryAim(h, sourceSel);
      const b = queryAim(h, targetSel);
      return {
        x1: a?.x ?? f.x1,
        y1: a?.y ?? f.y1,
        x2: b?.x ?? f.x2,
        y2: b?.y ?? f.y2,
      };
    };

    const paint = (now: number) => {
      const { x1, y1, x2, y2 } = readEnds();
      const { cx, cy } = arcControl(x1, y1, x2, y2);
      const t = dur <= 0 ? 1 : Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      const p = quadPoint(x1, y1, cx, cy, x2, y2, e);
      samples.push(p);
      if (samples.length > 20) samples.shift();
      if (weaponRef.current) weaponRef.current.setAttribute('transform', `translate(${p.x} ${p.y})`);
      if (trailRef.current) {
        const arc = `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
        trailRef.current.setAttribute('d', arc);
      }
      if (impactRef.current) {
        impactRef.current.setAttribute('transform', `translate(${x2} ${y2})`);
        impactRef.current.setAttribute('data-impact-x', String(Math.round(x2 * 10) / 10));
        impactRef.current.setAttribute('data-impact-y', String(Math.round(y2 * 10) / 10));
        impactRef.current.setAttribute('opacity', t >= 0.82 || reduce ? '1' : String(Math.max(0, (t - 0.55) / 0.27)));
      }
      if (t < 1 || settle-- > 0) raf = requestAnimationFrame(paint);
    };
    raf = requestAnimationFrame(paint);
    // GB-13：飛行結束後（t≥1 已停 rAF）視窗尺寸改變時再畫一幀，命中點跟著重讀的 live rect 走（分欄版面改高度會移動目標）。
    const relayout = () => { settle = 4; cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); };
    window.addEventListener('resize', relayout);
    window.addEventListener('orientationchange', relayout);
    window.addEventListener('scroll', relayout, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', relayout);
      window.removeEventListener('orientationchange', relayout);
      window.removeEventListener('scroll', relayout, true);
    };
  }, [f.id, f.x1, f.y1, f.x2, f.y2, f.sourceId, f.targetId, enemy]);

  const peak = f.targetAsura && !enemy ? 1.55 : 1.28;

  return <g ref={svgRef} className={enemy ? styles.enemyEnergy : undefined} style={{color:ELEMENT_PALETTE[f.element]}} data-element={f.element} data-source-id={f.sourceId} data-target-id={f.targetId} data-actual-damage={f.amount} data-hp-before={f.hpBefore} data-hp-after={f.hpAfter} data-flight-id={f.id} data-lightning={visual?.lightning || undefined}>
    <title>{`${f.sourceName ?? ''} ${f.targetName ?? ''} ${f.amount}`}</title>
    <path ref={trailRef} className={styles.weaponTrail} data-testid="weapon-trail" data-flight-id={f.id} data-target-id={f.targetId} d={`M ${f.x1} ${f.y1} Q ${(f.x1+f.x2)/2} ${(f.y1+f.y2)/2} ${f.x2} ${f.y2}`} fill="none" stroke="currentColor" strokeWidth={enemy ? 3.2 : 4} strokeLinecap="round" opacity=".92" pathLength="1" />
    {refined && <PlayerLightning x1={f.x1} y1={f.y1} x2={f.x2} y2={f.y2} />}
    <g ref={impactRef} className={styles.weaponImpact} data-testid="weapon-impact" data-flight-id={f.id} data-target-id={f.targetId} data-target-asura={f.targetAsura ? 'true' : undefined} transform={`translate(${f.x2} ${f.y2})`} opacity="0">
      <path d="M-22-14h8M-22-14v8M22-14h-8M22-14v8M-22 14h8M-22 14v-8M22 14h-8M22 14v-8" fill="none" stroke="#f3d27a" strokeWidth="2" strokeLinecap="square"/>
      <circle r="15" fill="none" stroke="currentColor" strokeWidth="1.6" opacity=".85"/>
    </g>
    <g ref={weaponRef} data-testid="flying-weapon" data-flight-id={f.id}>
      <g className={styles.flyingWeapon}>
        {enemy && <path d="M-30,-11 L-19,0 L-30,11 M-19,-11 L-8,0 L-19,11" fill="none" stroke="currentColor" strokeWidth="3" />}
        <path d={shapes[f.element]} fill={enemy ? '#171e2b' : 'currentColor'} stroke={enemy ? 'currentColor' : '#fff4d2'} strokeWidth={enemy ? 2 : 1.5}/>
        {enemy && <path d={shapes[f.element]} transform="scale(.48)" fill="currentColor" stroke="#fff2d2" strokeWidth="1.2"/>}
        <animateTransform attributeName="transform" type="scale" from="0.32" to={String(peak)} dur={enemy ? '.4s' : '.65s'} fill="freeze"/>
      </g>
    </g>
  </g>;
}


export default function OrbElementAttack({ flights, side, refinedLightning = false }: { flights: ElementFlight[]; side: 'ally'|'enemy'; refinedLightning?: boolean }) {
  if (!flights.length) return null;
  return <svg className={styles.elementAttack} aria-hidden="true" data-side={side} data-testid={`orb-${side}-weapons`}>
    {flights.map(f => <FlightPath key={f.id} f={f} side={side} refinedLightning={refinedLightning} />)}
  </svg>;
}
