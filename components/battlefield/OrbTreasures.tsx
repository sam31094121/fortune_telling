'use client';
import { useLayoutEffect, useRef, type CSSProperties, type PointerEvent } from 'react';
import { TREASURE_IMPACT_MS } from '@/lib/beast-game/match3/treasure-rapid-fire';
import { formatTreasureCount } from './ShieldOrbPile';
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
// r9：每按一下切換 data-tap（a／b 兩組同樣的關鍵影格），連點時每一下都重播一次按壓波紋，不靠 React 重繪。
const pressOn = (e: PointerEvent<HTMLButtonElement>) => { const b = e.currentTarget; if (b.disabled) return; b.dataset.pressed = 'true'; b.dataset.tap = b.dataset.tap === 'a' ? 'b' : 'a'; };
const pressOff = (e: PointerEvent<HTMLButtonElement>) => { delete e.currentTarget.dataset.pressed; };
export default function OrbTreasures({ catalog, disabled, guard, onUse, sideDock=false, partyCount, pending=null, selected=null }: { pending?: string | null; /** r9：目前選中（排隊中或飛行中）的那一把，element:variant。 */ selected?: string | null; partyCount?: number; sideDock?: boolean; catalog: ReturnType<typeof treasureCatalog>; disabled: boolean; guard: number; onUse: (element: BeastElement, variant: number) => void }) {
  const visibleCatalog = catalog;
  const soloWeapon = sideDock && visibleCatalog.length === 1;
  const slotsRef = useRef<HTMLDivElement>(null);
  return <div className={styles.inventory} data-party-count={partyCount} data-solo-weapon={soloWeapon ? "true" : undefined} data-testid="orb-treasures" data-has-selected={selected ? "true" : undefined} data-side-dock={sideDock?'true':undefined} data-guard={guard}>
    {/* 項目4（業主 12-01）：卡片上的法珠堆（ShieldOrbPile，含 ×N）與下方法寶鈕的件數重複，拿掉上方這層；件數只看下方原本的數字。 */}
    <div className={styles.slots} ref={slotsRef}>{visibleCatalog.map(x => <button key={x.element+':'+x.variant} type="button" data-treasure={x.element} data-variant={x.variant} data-role={x.role} data-owner={x.ownerId} data-count={x.count} data-long={formatTreasureCount(x.count).length >= 5 ? 'true' : undefined} data-pending={pending === x.element+':'+x.variant ? 'true' : undefined} data-selected={selected === x.element+':'+x.variant ? 'true' : undefined} disabled={disabled || x.count < 1 || !x.available} aria-label={x.name+'，第'+x.tier+'階，'+x.count+'件，點擊釋放'} onPointerDown={pressOn} onPointerUp={pressOff} onPointerCancel={pressOff} onPointerLeave={pressOff} onClick={() => onUse(x.element,x.variant)} style={{ '--treasure-color': colors[x.element], '--affinity-color': colors[x.element], '--gem-color': gemColors[x.variant] } as CSSProperties}><small className={styles.tier}>{x.tier}</small><TreasureGlyph element={x.element} role={x.role}/><span data-testid="treasure-count">{formatTreasureCount(x.count)}</span></button>)}</div>
  </div>;
}

export interface TreasureFlight { effect: TreasureUse['effect']; x1: number; y1: number; x2: number; y2: number; chain?: number; intent?: boolean; flightMs?: number; /** #K 元素追擊落點（伺服器 signature.hits 對應的敵方卡中心）。 */ extra?: { x: number; y: number; damage: number; shattered?: number }[]; }
/** r9：同一隻敵人可能同時被好幾發鎖定，用計數決定何時拿掉標記（只動 data 屬性，React 不管這些屬性）。 */
const markCounts = new WeakMap<HTMLElement, Record<string, number>>();
function addMark(node: HTMLElement | null, key: 'treasureLock' | 'treasureHit') {
  if (!node) return;
  const c = markCounts.get(node) ?? {}; c[key] = (c[key] ?? 0) + 1; markCounts.set(node, c);
  node.dataset[key] = 'true';
}
function dropMark(node: HTMLElement | null, key: 'treasureLock' | 'treasureHit') {
  if (!node) return;
  const c = markCounts.get(node) ?? {}; c[key] = Math.max(0, (c[key] ?? 1) - 1); markCounts.set(node, c);
  if (!c[key]) delete node.dataset[key];
}
const cssId = (v: string) => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(v) : v.replace(/["\\]/g, '\\$&'));

export function TreasureAnimation({ flight, onImpact }: { flight: TreasureFlight | null; /** r9：飛行體抵達目標當下呼叫一次（只對伺服端已確認的一般寶器）。 */ onImpact?: (id: string) => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const hitRef = useRef<HTMLElement>(null);
  const landRef = useRef<HTMLElement>(null);
  const impactCb = useRef(onImpact);
  impactCb.current = onImpact;
  const id = flight?.effect.id ?? '';
  const targetId = flight?.effect.targetId ?? '';
  const isIntent = !!flight?.intent;
  const keluFlight = !!flight && flight.effect.element === 'AIR' && flight.effect.variant === 4;
  // r9 即時瞄準：飛行中每一幀重讀目標卡的 bounding rect（前一發擊倒造成換位時也追得上），命中當幀定住落點。
  useLayoutEffect(() => {
    const el = rootRef.current;
    const host = el?.parentElement;
    if (!el || !host || !id) return;
    const sel = `[data-testid="match3-enemy"][data-id="${cssId(targetId)}"]`;
    const foe = () => host.querySelector<HTMLElement>(sel);
    const impactAt = keluFlight ? Math.round((flight?.flightMs ?? 560) * 0.22) : TREASURE_IMPACT_MS;
    const x1 = flight?.x1 ?? 0, y1 = flight?.y1 ?? 0;
    const start = performance.now();
    el.dataset.launchedAt = String(Math.round(start));
    el.dataset.impactMs = String(impactAt);
    let locked = foe();
    addMark(locked, 'treasureLock');
    let hitNode: HTMLElement | null = null;
    let raf = 0, hitTimer = 0, impacted = false;
    const aim = () => {
      const node = foe();
      if (!node) return;
      const b = el.getBoundingClientRect(), r = node.getBoundingClientRect();
      if (!r.width && !r.height) return;
      const x = r.left + r.width / 2 - b.left, y = r.top + r.height / 2 - b.top;
      el.style.setProperty('--dx', `${x - x1}px`);
      el.style.setProperty('--dy', `${y - y1}px`);
      for (const n of [targetRef.current, hitRef.current, landRef.current]) if (n) { n.style.left = `${x}px`; n.style.top = `${y}px`; }
      if (landRef.current) { landRef.current.style.width = `${Math.max(36, r.width + 6)}px`; landRef.current.style.height = `${Math.max(36, r.height + 6)}px`; }
      el.dataset.impactX = x.toFixed(1); el.dataset.impactY = y.toFixed(1);
      el.dataset.targetW = r.width.toFixed(1); el.dataset.targetH = r.height.toFixed(1);
      if (node !== locked) { dropMark(locked, 'treasureLock'); locked = node; addMark(locked, 'treasureLock'); }
    };
    aim();
    const tick = (now: number) => {
      if (impacted) return;
      aim();
      if (now - start >= impactAt) {
        impacted = true;
        el.dataset.impactFrame = String(Math.round(now));
        el.dataset.impactedAt = String(Math.round(performance.now()));
        el.dataset.impacted = 'true';
        dropMark(locked, 'treasureLock'); locked = null;
        hitNode = foe(); addMark(hitNode, 'treasureHit');
        hitTimer = window.setTimeout(() => { dropMark(hitNode, 'treasureHit'); hitNode = null; }, 420);
        if (!isIntent && !keluFlight) impactCb.current?.(id);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(hitTimer); dropMark(locked, 'treasureLock'); dropMark(hitNode, 'treasureHit'); };
    // 只在這一發掛上時跑一次；斷風輪補上伺服端結果（同 id）不重開。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  if (!flight) return null;
  const { effect: e, x1, y1, x2, y2, chain=0, intent=false, flightMs, extra=[] } = flight;
  const kelu = e.element === 'AIR' && e.variant === 4;
  return <div key={e.id} ref={rootRef} className={styles.animation} data-testid="treasure-animation" data-flight-id={e.id} data-target-id={e.targetId} data-damage={intent ? undefined : e.damage} data-element={e.element} data-role={e.role} data-variant={e.variant} data-kelu={kelu?'true':undefined} data-combo={chain>0?String(chain):undefined} data-intent={intent?'true':undefined} style={{ '--treasure-color': colors[e.element], '--revive-color': REVIVE_ROLE_COLOR[e.role], '--dx': `${x2-x1}px`, '--dy': `${y2-y1}px`, ...(flightMs ? { '--flight-ms': `${flightMs}ms` } : {}), '--impact-ms': `${TREASURE_IMPACT_MS}ms` } as CSSProperties} aria-label={e.description} role="status">
    {/* 霸氣施放：施放點擴散氣環＋劍氣橫掃（顏色＝該法寶的復活功能色），命中點再爆一次氣環。純裝飾層。 */}
    <i className={styles.castAura} style={{ left:x1, top:y1 }} aria-hidden="true"/><i className={styles.castSweep} style={{ left:x1, top:y1 }} aria-hidden="true"/>
    <i ref={hitRef} className={styles.hitAura} style={{ left:x2, top:y2 }} aria-hidden="true"/>
    {/* r9 落點標記：起飛即出現在被鎖定那隻身上（四角，不加整圈光），命中當下收緊一次。 */}
    <i ref={landRef} className={styles.landMark} data-testid="treasure-landing" style={{ left:x2, top:y2 }} aria-hidden="true"/>
    {/* #K 元素破壞：穿透光束／擴散環／連鎖電弧／灼燒火舌／碎裂晶片，各落點只顯示數字。 */}
    {!intent && e.signature && extra.map((p, i) => <i key={i} className={styles.sigHit} data-testid="treasure-signature" data-sig={e.signature!.key} style={{ left:p.x, top:p.y, '--sig-i': i, '--sig-dx': `${p.x-x2}px`, '--sig-dy': `${p.y-y2}px` } as CSSProperties} aria-hidden="true"><b>{p.damage > 0 ? `−${p.damage}` : ''}</b></i>)}
    {/* 拖尾（#9 放大）：兩個延遲 60／120ms 的殘影沿同一條飛行曲線，透明度 .42／.22；斷風輪不加。 */}
    {!kelu && [1,2].map(n => <div key={n} className={`${styles.source} ${styles.flight} ${styles.trail}`} data-trail={n} style={{ left:x1, top:y1 }} aria-hidden="true"><span className={`${styles.body} ${styles[roleArt[e.role]]}`}><TreasureGlyph element={e.element} role={e.role}/></span></div>)}
    <div className={`${styles.source} ${styles.flight}`} style={{ left:x1, top:y1 }}><span className={`${styles.body} ${styles[roleArt[e.role]]}`}><TreasureGlyph element={e.element} role={e.role}/></span></div>
    <div ref={targetRef} className={`${styles.target} ${styles['hit'+roleArt[e.role]]}`} style={{left:x2,top:y2}}>
      {e.role === 'pierce' && <><i/><i/></>}
      {e.role === 'volley' && e.hits.map((hit,i) => <i key={i} data-hit-damage={hit.damage}/>)}
      {e.role === 'drain' && <><i/><i/><i/></>}
      {e.role === 'burst' && <><i/><i/></>}
      {e.role === 'guard' && <><i/><i/></>}
      {!intent && <span data-testid="treasure-damage">{e.damage > 0 ? `−${e.damage}` : e.hits.some(h => h.shieldAbsorbed > 0) ? '' : ''}</span>}
      {kelu && chain >= 2 && <b className={styles.combo} data-testid="kelu-combo" aria-label={`連擊 ${chain}`}>×{chain}</b>}
    </div>
  </div>;
}
