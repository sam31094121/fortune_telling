'use client';
/** 敗部復活的畫面層：只表現伺服端已確認的復活（response.revive），不自行判定。全部絕對定位，不佔版面（CLS 0）。 */
import type { CSSProperties } from 'react';
import type { ReviveEvent, ReviveMember } from '@/lib/beast-game/match3/revive';
import type { TreasureRole } from '@/lib/beast-game/match3/treasures';
import styles from './Match3Revive.module.css';

/** 每種復活功能一個主色（法寶施放光也用同一色，見 OrbTreasures）。避開純白／純黑。 */
export const REVIVE_ROLE_COLOR: Record<TreasureRole, string> = { guard: '#f2c46b', volley: '#5fe8bf', drain: '#6cc0ff', burst: '#ff7f50', pierce: '#c39bff' };
const ELEMENT_TINT = { SPACE: '#d4bcff', AIR: '#7ef4ca', WATER: '#8ddcff', FIRE: '#ffb17c', EARTH: '#efce83' } as const;
export type RevivePhase = 'pending' | 'down' | 'rise';

export function ReviveCardFx({ member, phase }: { member: ReviveMember; phase: RevivePhase }) {
  if (phase === 'pending') return null;
  const style = { '--rv': REVIVE_ROLE_COLOR[member.role], '--rv-tint': ELEMENT_TINT[member.element], '--rv-delay': `${member.delayMs}ms` } as CSSProperties;
  return <span className={styles.card} data-testid="match3-revive-fx" data-phase={phase} data-role={member.role} data-element={member.element} data-variant={member.variant} style={style} aria-hidden="true">
    <i className={styles.ring} /><i className={styles.ring} /><i className={styles.pillar} />
    <b className={styles.label} aria-hidden="true"></b>
  </span>;
}

export function ReviveBanner({ ev, phase }: { ev: ReviveEvent; phase: RevivePhase }) {
  if (phase === 'pending') return null;
  const lead = ev.members[0];
  const style = { '--rv': lead ? REVIVE_ROLE_COLOR[lead.role] : '#f2c46b', '--rv-delay': `${ev.delayMs}ms` } as CSSProperties;
  const names = [...new Set(ev.members.map(m => `${m.weapon}・${m.func}`))].join('、');
  return <div className={styles.banner} data-testid="match3-revive-banner" data-phase={phase} role="status" style={style}>
    <strong className={styles.srOnly}>敗部復活</strong>
    <span className={styles.srOnly}>{phase === 'down' ? `全員瀕死，${(ev.delayMs / 1000).toFixed(1)} 秒後復甦` : names}</span>
    <em data-testid="match3-revive-left" aria-label={`剩餘 ${ev.left} 次`}>{(ev.delayMs / 1000).toFixed(1)}:{ev.left}</em>
    <i className={styles.timer} />
  </div>;
}

export function ReviveChip({ left, cap }: { left: number; cap: number }) {
  return <span className={styles.chip} data-testid="match3-revive-chip" data-left={left} aria-label={`敗部復活剩餘 ${left} 次，共 ${cap} 次`}>{left}/{cap}</span>;
}
