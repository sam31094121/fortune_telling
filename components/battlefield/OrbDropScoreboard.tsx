'use client';
/**
 * 盾牌連線掉珠：拖曳中預覽徽章＋固定計分板（業主 #B／#C）。
 * - ShieldDropBadge：拖曳中只掛在路徑最後一顆珠上方（第一排改掛下方），pointer-events:none、絕對定位，不縮珠、不跳版。
 *   條件與伺服器同源（previewShieldDrops）；放手、路徑失效或不足 9 顆立即消失。放手後一律以伺服器結果為準。
 * - DropScoreboard：棋盤正上方固定位置（敵我之間原本就留空的帶子），寶石捷連線時常駐；
 *   左「本次掉珠・本次入庫」右「全場入庫」，數字變動時翻牌＋短暫亮金（減少動態：直接換字）。不用飄字 +N。
 * - #Q（業主 2026-11-30）：畫面上只有阿拉伯數字與圖示，沒有任何文字；讀屏用 aria-label 念完整中文與精確值。
 *   數字格式 formatDropNumeral：< 10 億用完整位數＋細空格分節（2 097 152）；≥ 10 億改成 1.41×10¹⁴（三位有效數字）。
 */
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { Board } from '@/lib/beast-game/match3/board';
import type { MagicGrid } from '@/lib/beast-game/match3/drag';
import { previewShieldDrops } from '@/lib/beast-game/match3/shield-chain-preview';
import { saturatingAdd } from '@/lib/beast-game/match3/orb-drop';
import { useDragSnapshot, type DragStore } from './useDragChain';
import styles from './OrbDropScoreboard.module.css';

const exact = (n: number) => (Number.isSafeInteger(n) && n >= 0 ? n.toLocaleString('en-US') : '0');
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** 只用阿拉伯數字（＋細空格、小數點、×、上標指數），不用萬／億等文字單位。 */
export function formatDropNumeral(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '0';
  const v = Math.floor(n);
  if (v < 1e9) return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
  const e = Math.floor(Math.log10(v)); let m = Math.floor(v / 10 ** (e - 2)) / 100;
  if (m >= 10) { m = 1; }
  return `${m.toFixed(2)}×10${String(e).split('').map(d => SUP[+d]).join('')}`;
}
const Arrow = () => <svg className={styles.icon} viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1v7M2.8 5.2 6 8.6l3.2-3.4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/><circle cx="6" cy="10.6" r="1.1" fill="currentColor"/></svg>;
const Tray = () => <svg className={styles.icon} viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 7.5h2.6l.9 1.4h2l.9-1.4h2.6v3h-9z" fill="currentColor" opacity=".9"/><path d="M6 1v5M4 4.2 6 6.2l2-2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>;
const Stack = () => <svg className={styles.icon} viewBox="0 0 12 12" aria-hidden="true"><circle cx="3.6" cy="8.4" r="2.3" fill="currentColor"/><circle cx="8.4" cy="8.4" r="2.3" fill="currentColor" opacity=".85"/><circle cx="6" cy="4" r="2.3" fill="currentColor" opacity=".7"/></svg>;

export function ShieldDropBadge({ store, board, magic, mode, host }: { store: DragStore; board: Board; magic: MagicGrid; mode: string; host: RefObject<HTMLDivElement | null> }) {
  const { path } = useDragSnapshot(store);
  const preview = previewShieldDrops(board, magic, path, mode);
  const tail = path.length ? path[path.length - 1] : null;
  const [pos, setPos] = useState<{ x: number; y: number; below: boolean } | null>(null);
  const badge = useRef<HTMLDivElement>(null); const [shift, setShift] = useState(0);
  const tr = tail?.r ?? -1, tc = tail?.c ?? -1, on = !!preview;
  useLayoutEffect(() => {
    const el = host.current;
    if (!on || !el || tr < 0) { setPos(null); return; }
    const cell = el.querySelector<HTMLElement>(`[data-r="${tr}"][data-c="${tc}"]`); if (!cell) { setPos(null); return; }
    const h = el.getBoundingClientRect(), c = cell.getBoundingClientRect(), below = tr === 0;
    setPos({ x: c.left - h.left + c.width / 2, y: below ? c.bottom - h.top + 2 : c.top - h.top - 2, below });
  }, [host, on, tr, tc]);
  // 徽章不可超出棋盤左右（56 盾的長數字曾在 390 寬被切到 −18px）：量寬度後把中心往內推。
  const drops = preview?.drops ?? 0;
  useLayoutEffect(() => {
    const el = badge.current, h = host.current; if (!el || !h || !pos) { setShift(0); return; }
    const half = el.offsetWidth / 2, w = h.clientWidth;
    setShift(pos.x - half < 2 ? 2 - (pos.x - half) : pos.x + half > w - 2 ? (w - 2) - (pos.x + half) : 0);
  }, [pos, drops, host]);
  if (!preview || !pos) return null;
  return <div ref={badge} className={styles.badge} data-testid="shield-drop-preview" data-drops={preview.drops} data-shields={preview.shields} data-below={pos.below || undefined}
    style={{ left: pos.x + shift, top: pos.y }} aria-live="polite" aria-label={`放手預計掉 ${exact(preview.drops)} 顆法珠（以伺服器結果為準）`}>
    <Arrow /><span aria-hidden="true">{formatDropNumeral(preview.drops)}</span>
  </div>;
}

export interface DropScore { chainTotal: number | null; chainCredited: number; battleBase: number; chainKey: number }
export const DROP_SCORE_IDLE: DropScore = { chainTotal: null, chainCredited: 0, battleBase: 0, chainKey: 0 };

function Flip({ value, k }: { value: number | null; k: string }) {
  return <b key={k} className={styles.value} aria-hidden="true" data-exact={value ?? undefined}>{formatDropNumeral(value ?? 0)}</b>;
}

export function DropScoreboard({ score, anchor, hideCredited = false }: { score: DropScore; anchor: RefObject<HTMLDivElement | null>; hideCredited?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ top: number; left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    let board: HTMLElement | null = null, ro: ResizeObserver | null = null, raf = 0, tries = 0;
    const measure = () => {
      if (!board) return;
      const parent = (el.offsetParent as HTMLElement | null) ?? document.body;
      const b = board.getBoundingClientRect(), p = parent.getBoundingClientRect();
      const next = { top: Math.round(b.top - p.top - 30), left: Math.round(b.left - p.left), width: Math.round(b.width) };
      const asura = (el.parentElement ?? document).querySelector<HTMLElement>('[data-testid="match3-enemy"][data-asura-body="true"] [data-testid="match3-enemy-art"]')
        ?? (el.parentElement ?? document).querySelector<HTMLElement>('[data-testid="match3-enemy"][data-asura-body="true"]');
      if (asura) {
        const a = asura.getBoundingClientRect();
        const stripTop = b.top - 30, stripBottom = b.top;
        const vert = a.bottom > stripTop && a.top < stripBottom;
        const horiz = a.left < b.right && a.right > b.left;
        if (vert && horiz) {
          if (a.left - b.left >= b.right - a.right) {
            next.width = Math.max(72, Math.floor(a.left - b.left - 4));
          } else {
            next.left = Math.round(a.right - p.left + 4);
            next.width = Math.max(72, Math.floor(b.right - a.right - 4));
          }
        }
      }
      setPlace(q => (q && q.top === next.top && q.left === next.left && q.width === next.width ? q : next));
    };
    // 棋盤節點可能比計分板晚掛上：逐格找，最多 120 格（約 2 秒），找到就量一次並持續觀察尺寸。
    const find = () => {
      board = anchor.current ?? el.parentElement?.querySelector<HTMLElement>('[data-testid="match3-board"]') ?? null;
      if (!board) { if (++tries < 120) raf = requestAnimationFrame(find); return; }
      measure(); ro = new ResizeObserver(measure); ro.observe(board); if (el.offsetParent) ro.observe(el.offsetParent as Element);
      window.addEventListener('resize', measure);
    };
    find();
    return () => { cancelAnimationFrame(raf); ro?.disconnect(); window.removeEventListener('resize', measure); };
  }, [anchor]);
  const battle = saturatingAdd(score.battleBase, score.chainCredited).value;
  return <div ref={box} className={styles.board} data-testid="orb-drop-scoreboard" data-chain-total={score.chainTotal ?? undefined} data-chain-credited={score.chainCredited} data-battle={battle}
    style={place ? { top: place.top, left: place.left, width: place.width } : { visibility: 'hidden' }} role="status" aria-live="polite"
    aria-label={hideCredited ? `本次掉珠 ${score.chainTotal === null ? '無' : exact(score.chainTotal)} 顆；全場入庫 ${exact(battle)} 顆` : `本次掉珠 ${score.chainTotal === null ? '無' : exact(score.chainTotal)} 顆，入庫 ${exact(score.chainCredited)} 顆；全場入庫 ${exact(battle)} 顆`}>
    <span className={styles.cell}><Arrow /><Flip value={score.chainTotal} k={`t${score.chainKey}:${score.chainTotal}`} />{!hideCredited && <><i className={styles.sep} aria-hidden="true" /><Tray /><Flip value={score.chainTotal === null ? null : score.chainCredited} k={`c${score.chainKey}:${score.chainCredited}`} /></>}</span>
    <span className={`${styles.cell} ${styles.total}`}><Stack /><Flip value={battle} k={`b${battle}`} /></span>
  </div>;
}

/**
 * 掉珠大數字（業主 2026-11-30 23:01）：盾牌連線觸發掉珠的那一刻，在棋盤中央顯示只有阿拉伯數字的大號掉珠數（例 512），
 * 撐過掉落後縮小上移、收進上方計分板。絕對定位＋pointer-events:none（不跳版、不擋下一手拖曳）；無中文字（讀屏念 aria-label）。
 * skill 56：金色漸層字＋深色底板、無死白死黑、無 >3Hz 閃爍、無整圈外光暈、每幀縮放變化 ≤0.12；減少動態＝只淡入淡出。
 */

export function DropCreditedChip({ score }: { score: DropScore }) {
  return <span className={styles.creditedChip} data-testid="orb-drop-credited" data-chain-credited={score.chainCredited} role="status" aria-label={`入庫 ${exact(score.chainCredited)} 顆`}>
    <Tray /><Flip value={score.chainCredited} k={`hc${score.chainKey}:${score.chainCredited}`} />
  </span>;
}

export function DropBurst({ score }: { score: DropScore }) {
  const total = score.chainTotal;
  if (total === null || total <= 0) return null;
  return <div key={score.chainKey} className={styles.burst} data-testid="orb-drop-burst" data-drops={total} role="img" aria-label={`本次掉 ${exact(total)} 顆法珠`}>
    <span className={styles.burstNum} aria-hidden="true">{formatDropNumeral(total)}</span>
  </div>;
}
