'use client';
import { useRef, type CSSProperties, type PointerEvent } from 'react';
import ShieldOrbPile, { formatTreasureCount } from './ShieldOrbPile';
export { formatTreasureCount };
import { REVIVE_ROLE_COLOR } from './Match3Revive';
import type { BeastElement } from '@/lib/beast-game/elements';
import type { treasureCatalog, TreasureUse, TreasureRole } from '@/lib/beast-game/match3/treasures';
import styles from './OrbTreasures.module.css';

const colors = { SPACE: '#d4bcff', AIR: '#7ef4ca', WATER: '#8ddcff', FIRE: '#ffb17c', EARTH: '#efce83' };
const gemColors = ['#8ee9ff','#85edb5','#d5a6ff','#ffb28d','#ffe39a'];
const roleArt: Record<TreasureRole,BeastElement> = {pierce:'SPACE',volley:'AIR',drain:'WATER',burst:'FIRE',guard:'EARTH'};
export function TreasureGlyph({ element: affinity, role }: { element: BeastElement; role?: TreasureRole }) {
  const element = role ? roleArt[role] : affinity;
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    {element === 'SPACE' && <><ellipse cx="24" cy="24" rx="17" ry="11" transform="rotate(-35 24 24)"/><path d="m24 3 4 17 17 4-17 4-4 17-4-17-17-4 17-4Z"/></>}
    {element === 'AIR' && <><path d="M5 26Q9 3 39 8 22 12 15 25ZM10 39Q35 44 43 16 30 32 17 30Z"/><path d="M9 18Q24 7 38 18M10 32Q24 41 39 28"/></>}
    {element === 'WATER' && <><path d="M24 3C22 13 8 21 10 32c2 17 30 16 29-1C38 19 28 14 24 3Z"/><path d="M5 29q10-9 19 0t19 0M9 36q8-8 15-1t16-1"/></>}
    {element === 'FIRE' && <><path d="m24 3 7 20-7-4-7 4Z"/><path d="M24 17v27M19 39l5-5 5 5M14 13C0 31 12 41 17 42M34 13c14 18 2 28-3 29"/></>}
    {role === 'guard' && affinity === 'WATER' && <><g strokeLinecap="round" strokeLinejoin="round"><path d="M14 21C9 20 6 14 4 15c-3 2 0 8 3 10-5-2-5 3-1 6 2 2 5 3 9 2m19-12c5-1 8-7 10-6 3 2 0 8-3 10 5-2 5 3 1 6-2 2-5 3-9 2M7 25l5 3m29-3-5 3"/><circle cx="24" cy="25" r="11"/><circle cx="24" cy="25" r="8"/><path d="M18 26q3-3 6 0t6 0M20 20l-1 2"/></g></>}
    {element === 'EARTH' && !(role === 'guard' && affinity === 'WATER') && <><path d="m24 5 16 10v23H8V15ZM8 15h32M15 23h18v9H15Z"/><path d="M3 43h42M18 15V8m12 7V8"/></>}
  </svg>;
}
// 手指一碰就亮（手機的 :active 要等點擊確認才套用）；只改這顆按鈕的 data 屬性，不觸發 React 重繪。
const pressOn = (e: PointerEvent<HTMLButtonElement>) => { if (!e.currentTarget.disabled) e.currentTarget.dataset.pressed = 'true'; };
const pressOff = (e: PointerEvent<HTMLButtonElement>) => { delete e.currentTarget.dataset.pressed; };
export default function OrbTreasures({ catalog, disabled, guard, onUse, sideDock=false, partyCount, pending=null }: { pending?: string | null; partyCount?: number; sideDock?: boolean; catalog: ReturnType<typeof treasureCatalog>; disabled: boolean; guard: number; onUse: (element: BeastElement, variant: number) => void }) {
  const visibleCatalog = catalog;
  const soloWeapon = sideDock && visibleCatalog.length === 1;
  const slotsRef = useRef<HTMLDivElement>(null);
  return <div className={styles.inventory} data-party-count={partyCount} data-solo-weapon={soloWeapon ? "true" : undefined} data-testid="orb-treasures" data-side-dock={sideDock?'true':undefined} data-guard={guard}>
    {!sideDock && <ShieldOrbPile slots={slotsRef} counts={visibleCatalog.map(x => x.count)} colors={visibleCatalog.map(x => colors[x.element])} />}
    <div className={styles.slots} ref={slotsRef}>{visibleCatalog.map(x => <button key={x.element+':'+x.variant} type="button" data-treasure={x.element} data-variant={x.variant} data-role={x.role} data-owner={x.ownerId} data-count={x.count} data-long={formatTreasureCount(x.count).length >= 5 ? 'true' : undefined} data-pending={pending === x.element+':'+x.variant ? 'true' : undefined} disabled={disabled || x.count < 1 || !x.available} aria-label={x.name+'，第'+x.tier+'階，'+x.count+'件，點擊釋放'} onPointerDown={pressOn} onPointerUp={pressOff} onPointerCancel={pressOff} onPointerLeave={pressOff} onClick={() => onUse(x.element,x.variant)} style={{ '--treasure-color': colors[x.element], '--affinity-color': colors[x.element], '--gem-color': gemColors[x.variant] } as CSSProperties}><small className={styles.tier}>{x.tier}</small><TreasureGlyph element={x.element} role={x.role}/><span data-testid="treasure-count">{formatTreasureCount(x.count)}</span></button>)}</div>
  </div>;
}

export interface TreasureFlight { effect: TreasureUse['effect']; x1: number; y1: number; x2: number; y2: number; chain?: number; intent?: boolean; flightMs?: number; /** #K 元素追擊落點（伺服器 signature.hits 對應的敵方卡中心）。 */ extra?: { x: number; y: number; damage: number; shattered?: number }[]; }
export function TreasureAnimation({ flight }: { flight: TreasureFlight | null }) {
  if (!flight) return null;
  const { effect: e, x1, y1, x2, y2, chain=0, intent=false, flightMs, extra=[] } = flight;
  const kelu = e.element === 'AIR' && e.variant === 4;
  return <div key={e.id} className={styles.animation} data-testid="treasure-animation" data-element={e.element} data-role={e.role} data-variant={e.variant} data-kelu={kelu?'true':undefined} data-combo={chain>0?String(chain):undefined} data-intent={intent?'true':undefined} style={{ '--treasure-color': colors[e.element], '--revive-color': REVIVE_ROLE_COLOR[e.role], '--dx': `${x2-x1}px`, '--dy': `${y2-y1}px`, ...(flightMs ? { '--flight-ms': `${flightMs}ms` } : {}) } as CSSProperties} aria-label={e.description} role="status">
    {/* 霸氣施放：施放點擴散氣環＋劍氣橫掃（顏色＝該法寶的復活功能色），命中點再爆一次氣環。純裝飾層。 */}
    <i className={styles.castAura} style={{ left:x1, top:y1 }} aria-hidden="true"/><i className={styles.castSweep} style={{ left:x1, top:y1 }} aria-hidden="true"/>
    <i className={styles.hitAura} style={{ left:x2, top:y2 }} aria-hidden="true"/>
    {/* #K 元素破壞：穿透光束／擴散環／連鎖電弧／灼燒火舌／碎裂晶片，各落點只顯示數字。 */}
    {!intent && e.signature && extra.map((p, i) => <i key={i} className={styles.sigHit} data-testid="treasure-signature" data-sig={e.signature!.key} style={{ left:p.x, top:p.y, '--sig-i': i, '--sig-dx': `${p.x-x2}px`, '--sig-dy': `${p.y-y2}px` } as CSSProperties} aria-hidden="true"><b>{p.damage > 0 ? `−${p.damage}` : ''}</b></i>)}
    {/* 拖尾（#9 放大）：兩個延遲 60／120ms 的殘影沿同一條飛行曲線，透明度 .42／.22；斷風輪不加。 */}
    {!kelu && [1,2].map(n => <div key={n} className={`${styles.source} ${styles.flight} ${styles.trail}`} data-trail={n} style={{ left:x1, top:y1 }} aria-hidden="true"><span className={`${styles.body} ${styles[roleArt[e.role]]}`}><TreasureGlyph element={e.element} role={e.role}/></span></div>)}
    <div className={`${styles.source} ${styles.flight}`} style={{ left:x1, top:y1 }}><span className={`${styles.body} ${styles[roleArt[e.role]]}`}><TreasureGlyph element={e.element} role={e.role}/></span></div>
    <div className={`${styles.target} ${styles['hit'+roleArt[e.role]]}`} style={{left:x2,top:y2}}>
      {e.role === 'pierce' && <><i/><i/></>}
      {e.role === 'volley' && e.hits.map((hit,i) => <i key={i} data-hit-damage={hit.damage}/>)}
      {e.role === 'drain' && <><i/><i/><i/></>}
      {e.role === 'burst' && <><i/><i/></>}
      {e.role === 'guard' && <><i/><i/></>}
      {!intent && <span>{e.damage > 0 ? `−${e.damage}` : e.hits.some(h => h.shieldAbsorbed > 0) ? '' : ''}</span>}
      {kelu && chain >= 2 && <b className={styles.combo} data-testid="kelu-combo" aria-label={`連擊 ${chain}`}>×{chain}</b>}
    </div>
  </div>;
}
