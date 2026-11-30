'use client';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ORB_MATERIAL } from '@/components/bazi/customer/elementOrbPalette';
import { ElementTreasureOrb } from '@/components/bazi/customer/ElementTreasureOrb';
import { getProductOrbFromBrand } from '@/lib/five-element-orb-map';
import { DROP_FIELD, dropDividers, dropNails, saturatingAdd, type OrbDrop, type DropCatch, type DropTally } from '@/lib/beast-game/match3/orb-drop';
import { formatDropNumeral } from './OrbDropScoreboard';
import { useShakeSway } from './useShakeSway';
import styles from './OrbDropAnimation.module.css';

/**
 * Plays server points only; neither hit testing nor inventory changes happen here.
 * 2026-11-30：
 * - 釘陣改成規則格子（見 orb-drop.ts DROP_FIELD），分隔改畫成與物理同形的楔形，不再用火珠造型。
 * - 每個存活卡口下方固定只顯示數字 N（#Q：畫面不出文字，讀屏念「掉進 N 顆」）（N＝伺服器樣本珠權重累加；全部落地後對齊 tally.perSlot 精確值）。
 * - 最下排釘子（18:11 業主定案）：只在存活卡之間的縫＋左右外緣（存活隻數＋1 根，dropNails），每張卡＝兩根釘子之間一格。
 * - 落空珠（伺服器 ownerId=null：落點不在任何存活卡的格子內（例如倒下卡在外側）、或物理逾時）
 *   在落點原地淡出，不入庫、不計分。不再顯示飄字 +1。
 * - 手機搖晃：整個落珠層依 useShakeSway 位移（左右被畫面裁切在場地內），純畫面。
 */
/** #S：放開後第一顆珠的「誕生光」立刻出現（誕生動畫 260ms 就是第一顆的前導），不再多等 140ms。 */
const DROP_LEAD_MS = 260;
export default function OrbDropAnimation({ drops, catches, tally, onDone, onSound, onCredit }: {
  drops: OrbDrop[]; catches: DropCatch[]; tally?: DropTally | null; onDone: () => void; onSound: (kind: 'drop' | 'merge') => void; onCredit?: (drop: OrbDrop) => void;
}) {
  const root = useRef<HTMLDivElement>(null), done = useRef(onDone), sound = useRef(onSound);
  done.current = onDone; sound.current = onSound;
  const credit = useRef(onCredit); credit.current = onCredit;
  const [bounds, setBounds] = useState<{left:number;top:number;width:number;height:number;dividerY:number} | null>(null);
  const [birthSites,setBirthSites]=useState<{x:number;y:number}[]>([]);
  const [slotCounts, setSlotCounts] = useState<Record<number, number>>({});
  useShakeSway(sw => { const el = root.current; if (!el) return; el.style.setProperty('--sway-x', sw.x.toFixed(2) + 'px'); el.style.setProperty('--sway-y', sw.y.toFixed(2) + 'px'); el.dataset.sway = `${sw.x.toFixed(2)},${sw.y.toFixed(2)}`; });
  useLayoutEffect(() => {
    const parent = root.current?.parentElement, board = parent?.querySelector('[data-testid="match3-board"]');
    const team = parent?.querySelector('[data-testid="match3-ally"]')?.parentElement;
    if (!parent || !board || !team) return;
    const measure = () => {
      const p = parent.getBoundingClientRect(), b = board.getBoundingClientRect(), t = team.getBoundingClientRect();
      const single = team.getAttribute('data-last-ally') === 'true' ? Array.from(team.querySelectorAll<HTMLElement>('[data-testid="match3-ally"]')).find(c => Number(c.dataset.hp) > 0)?.getBoundingClientRect() : undefined;
      const bottom = single ? single.top - 10 : t.bottom + 12;
      setBirthSites(drops.map(d=>{const cell=d.source?board.querySelector('[data-r="'+d.source.r+'"][data-c="'+d.source.c+'"]'):null;const c=cell?.getBoundingClientRect();return {x:c?c.left+c.width/2-t.left:t.width/2,y:c?c.top+c.height/2-b.top:16};}));
      setBounds({left:t.left-p.left,top:b.top-p.top,width:t.width,height:Math.max(1,bottom-b.top),dividerY:Math.max(b.bottom-b.top+10,bottom-b.top-(DROP_FIELD.height-555)*t.width/DROP_FIELD.width)});
    };
    measure(); const observer = new ResizeObserver(measure); observer.observe(parent); observer.observe(team);
    return () => observer.disconnect();
  }, []);
  const pathY = (y:number) => y<=555 ? `calc(var(--drop-divider-y) * ${y/555})` : `calc(var(--drop-divider-y) + (100% - var(--drop-divider-y)) * ${(y-555)/(DROP_FIELD.height-555)})`;
  useEffect(() => {
    if (!bounds || !root.current) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const playbackScale = 1;
    // These keyed nodes remain mounted for this drop sequence.
    const orbNodes = drops.map(drop => root.current!.querySelector<HTMLElement>(`[data-drop-index="${drop.index}"]`)!);
    const birthNodes = drops.map(drop => root.current!.querySelector<HTMLElement>(`[data-birth-index="${drop.index}"]`));
    const animations = drops.map((drop, i) => {
      const el = orbNodes[i];
      return el.animate(drop.points.map(p => ({ offset:p.t/drop.durationMs, left:`${p.x/10}%`, top:pathY(p.y) })),
        {duration: reduced ? 1 : drop.durationMs * playbackScale, delay: reduced ? 0 : DROP_LEAD_MS + drop.delayMs * playbackScale, fill:'both', easing:'linear'});
    });
    let raf = 0, ended = false, receiptAt: number | null = null;
    const lastImpact = drops.map(() => -1), landed = new Set<number>(), birthed=new Set<number>();
    const cardGlows: Animation[] = [];
    let sinking = 0;
    const visibility = () => [...animations,...cardGlows].forEach(a => {
        if (document.hidden && a.playState === 'running') a.pause();
        else if (!document.hidden && a.playState === 'paused') a.play();
      });
    visibility(); document.addEventListener('visibilitychange', visibility);
    const tick = () => {
      if (ended) return;
      animations.forEach((a,i) => {
        const drop=drops[i], time=(Number(a.currentTime ?? 0)-(reduced?0:DROP_LEAD_MS))/playbackScale-drop.delayMs;
        // Future waves and completed balls have no per-frame DOM work.
        if(landed.has(i) || (!reduced && time < -260)) return;
        const birth=birthNodes[i], active=time>=-260&&time<0?'true':'false';
        if(birth && birth.dataset.active!==active)birth.dataset.active=active;
        if((time>=0 || reduced) && orbNodes[i].dataset.born!=='true')orbNodes[i].dataset.born='true';
        if(time>=-260&&!birthed.has(i)){
          birthed.add(i);
          const cell=drop.source?root.current?.parentElement?.querySelector<HTMLElement>('[data-testid="match3-board"] [data-r="'+drop.source.r+'"][data-c="'+drop.source.c+'"]'):null;
          if(cell)cardGlows.push(cell.animate([{filter:'brightness(1)'},{filter:'brightness(1.7)',offset:.5},{filter:'brightness(1)'}],{duration:reduced?1:300}));
        }
        if (!document.hidden && !reduced) {
          let impact=-1; drop.impacts.forEach((t,j)=>{if(t<=time)impact=j;});
          if (impact>lastImpact[i]) { sound.current('drop'); lastImpact[i]=impact; }
        }
        if (a.playState==='finished' && !landed.has(i)) {
          landed.add(i);
          const el=orbNodes[i];
          if(drop.ownerId) {
            const card=Array.from(root.current?.parentElement?.querySelectorAll<HTMLElement>('[data-testid="match3-ally"]') ?? []).find(c=>c.dataset.id===drop.ownerId);
            if(card) cardGlows.push(card.animate([
              {boxShadow:'0 0 0 0 transparent'},
              {boxShadow:'0 0 18px 5px #ffda68',offset:.35},
              {boxShadow:'0 0 0 0 transparent'}
            ],{duration:reduced?1:550,easing:'ease-out'}));
            const weapon=Array.from(root.current?.parentElement?.querySelectorAll<HTMLElement>('[data-treasure][data-owner]') ?? []).find(w=>w.dataset.owner===drop.ownerId && (!drop.reward || (w.dataset.treasure===drop.reward.element && Number(w.dataset.variant)===drop.reward.variant)) && w.getBoundingClientRect().width>0 && w.getBoundingClientRect().height>0);
            const destination = weapon ?? card;
            if(destination && root.current && el) {
              const w=destination.getBoundingClientRect(), r=root.current.getBoundingClientRect(), e=el.getBoundingClientRect();
              const x=e.left+e.width/2-r.left, y=e.top+e.height/2-r.top;
              const tx=w.left+w.width/2-r.left, ty=(weapon ? w.top+w.height/2 : w.bottom-10)-r.top;
              sinking++;
              const sink=el.animate([
                {left:x+'px',top:y+'px',transform:'translate(-50%,-50%) scale(1)'},
                {left:x+'px',top:(y-9)+'px',transform:'translate(-50%,-50%) scale(.96)',offset:.18},
                {left:x+'px',top:y+'px',transform:'translate(-50%,-50%) scale(.9)',offset:.35},
                {left:tx+'px',top:ty+'px',transform:'translate(-50%,-50%) scale(.7)'}
              ],{duration:reduced?1:1100,fill:'forwards',easing:'ease-in-out'});
              cardGlows.push(sink);
              sink.onfinish=()=>{
                if(ended)return;
                sinking--; el.dataset.landed='true';
                credit.current?.(drop);
                if (drop.slot !== null) { const slot = drop.slot; setSlotCounts(m => ({ ...m, [slot]: saturatingAdd(m[slot] ?? 0, drop.weight ?? 1).value })); }
                cardGlows.push(destination.animate([{filter:'brightness(1)',transform:'scale(1)'},{filter:'brightness(1.8)',transform:'scale(1.12)',offset:.3},{filter:'brightness(1)',transform:'scale(1)'}],{duration:reduced?1:850}));
                if(!document.hidden)sound.current('merge');
              };
            } else if(el) el.dataset.landed='true';
          }
          else if(el) {
            // 落空：在落點原地淡出（380ms），不飛向法寶、不入庫、不計分。
            sinking++; el.dataset.miss='true';
            const miss=el.animate([
              {opacity:1,transform:'translate(-50%,-50%) scale(1)'},
              {opacity:0,transform:'translate(-50%,-50%) scale(.6)'}
            ],{duration:reduced?1:380,fill:'forwards',easing:'ease-out'});
            cardGlows.push(miss);
            miss.onfinish=()=>{if(ended)return;sinking--;el.dataset.landed='true';if(!document.hidden)sound.current('drop');};
          }
        }
      });
      if (landed.size===drops.length && sinking===0 && !document.hidden) {
        if (receiptAt === null && tally) setSlotCounts(Object.fromEntries(tally.perSlot.map(r => [r.slot, r.count])));
        receiptAt ??= performance.now();
        if(performance.now()-receiptAt >= (reduced ? 0 : 900)) { ended=true; done.current(); return; }
      }
      raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
    return () => { ended=true;cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',visibility);animations.forEach(a=>a.cancel());cardGlows.forEach(a=>a.cancel()); };
    // A resize rescales the same path; it does not reroll or restart the timeline.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!bounds, drops]);
  return <div ref={root} className={styles.stage} style={bounds ? {left:bounds.left,top:bounds.top,width:bounds.width,height:bounds.height,'--drop-divider-y':bounds.dividerY+'px'} as CSSProperties : {visibility:'hidden'}} data-testid="orb-drop-stage" aria-label="法珠掉落" role="status">
    {DROP_FIELD.pegs.map(p=><span key={p.x+":"+p.y} className={styles.peg} style={{left:`${p.x/10}%`,top:pathY(p.y),width:`${DROP_FIELD.pegRadius*2/10}%`}} aria-hidden="true"/>)}
    {dropDividers(catches).map(p=><svg key={p.x} data-testid="orb-card-divider" className={styles.divider} viewBox="0 0 96 100" preserveAspectRatio="none" style={{width:"9.6%",height:"calc(100% - var(--drop-divider-y))",left:`${p.x/10}%`,top:pathY(p.y)}} aria-hidden="true"><path d="M48 1 L95 99 L1 99 Z"/></svg>)}
    {dropNails(catches).map(x=><span key={'n'+x} className={styles.bottomNail} data-testid="orb-bottom-nail" data-x={x} style={{left:`${x/10}%`,top:pathY(555)}} aria-hidden="true"/>)}
    {catches.map(c=>{const n=slotCounts[c.slot]??0;return <span key={c.slot} className={styles.slotCount} data-testid="orb-slot-count" data-slot={c.slot} data-count={n} style={{left:`${(c.left+c.right)/20}%`,top:pathY(515)}} aria-label={`掉進 ${n.toLocaleString('en-US')} 顆`}>{formatDropNumeral(n)}</span>;})}
    {drops.map((d,i)=><span key={d.index} className={styles.birth} data-birth-index={d.index} style={{left:birthSites[i]?.x??0,top:birthSites[i]?.y??0,color:ORB_MATERIAL[getProductOrbFromBrand(d.element.toLowerCase() as 'space'|'air'|'water'|'fire'|'earth')].light}} aria-hidden="true"><svg viewBox="0 0 40 70"><path d="M23 0L12 22L25 19L13 43L24 38L18 65"/></svg></span>)}
    {drops.map(d=><div key={d.index} className={styles.orb} data-drop-index={d.index} data-owner={d.ownerId ?? ''}>
      <ElementTreasureOrb element={getProductOrbFromBrand(d.element.toLowerCase() as 'space'|'air'|'water'|'fire'|'earth')} released animated={false} visualScale={0.85}/>
    </div>)}
  </div>;
}
