'use client';
import { createPortal } from 'react-dom';
import type { OrbOutcome } from '@/lib/beast-game/match3/battle-outcome';
import { ElementTreasureOrb as SharedEnergyOrb } from '@/components/bazi/customer/ElementTreasureOrb';
import { getProductOrbFromBrand } from '@/lib/five-element-orb-map';
import type { resolveOrbTurn } from '@/lib/beast-game/match3/resolve-turn';
import BattleSettleTaiji from './BattleSettleTaiji';
import OrbTreasures, { TreasureAnimation, type TreasureFlight } from './OrbTreasures';
import { ReviveBanner, ReviveCardFx, ReviveChip, type RevivePhase } from './Match3Revive';
import { ElementAffinityTint } from './ElementAffinityTint';
import { ShieldDropBadge, DropBurst, DROP_SCORE_IDLE, type DropScore } from './OrbDropScoreboard';
import { createTapQueue, queryAim } from '@/lib/beast-game/match3/live-aim';
import { requestShakeSway } from './useShakeSway';
import { saturatingAdd } from '@/lib/beast-game/match3/orb-drop';
import reviveStyles from './Match3Revive.module.css';
import type { ReviveEvent } from '@/lib/beast-game/match3/revive';
import { orbHasActed } from '@/lib/beast-game/match3/forfeit';
import { REVIVE_CAP, reviveLeft } from '@/lib/beast-game/match3/revive-state';
import { isKeluWeapon, advanceKeluCombo, emptyKeluCombo } from '@/lib/beast-game/match3/kelu-combo';
import { canAcceptTreasurePress, decrementTreasureCatalog, upsertTreasureFlight, removeTreasureFlight, deathWarmTargets, createImpactLedger, TREASURE_IMPACT_FALLBACK_MS, TREASURE_CLEAR_MS } from '@/lib/beast-game/match3/treasure-rapid-fire';
import OrbDropAnimation from './OrbDropAnimation';
import type { TreasureBook, TreasureUse, treasureCatalog } from '@/lib/beast-game/match3/treasures';
import Match3ReplayLines from './Match3ReplayLines';
import type { OrbReplayFrame } from '@/lib/beast-game/match3/replay';
import { predictOrbBoard } from '@/lib/beast-game/match3/board-prediction';
import { replayDigest, type RefereeRuling } from '@/lib/beast-game/match3/referee';
import OrbElementAttack, { type ElementFlight } from './OrbElementAttack';
import BattleHudIcon from './BattleHudIcon';
import EnemyActionIndicator from './EnemyActionIndicator';
import Link from 'next/link';
/**
 * 神獸戰隊 v0.9｜五元素寶珠戰 5v5（寶珠戰卡片 → /beast-game/match3-preview → 自選出陣 → 本元件）
 * 10/30 鈺勝定案：功能＋版面以 5v5 截圖為準（敵方五隻、各自 ⏳ 反擊倒數、點選指定目標、我方五張點卡設優先、
 * 滿能量點「技能」、7×5 盤、回合＋靜音、底部「連線模式／清除連線／發動連線攻擊」常駐）；寶珠只沿用目前形狀寶石樣式（不降級）。
 * 規則不變：拖過相鄰同色 ≥3 放開發動、普通威力上限 10、≥4 生成魔法珠、剛好 5 顆魔法珠＋五珠技、每顆 +10 能量、
 * 每 3 步反擊、只有主屬性相同的卡出手、克制表 elements.ts、同屬性輔助拿一半能量。卡面只讀 .v2 新卡與 card-face-stats。
 */
import { memo, startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { BeastCardFace, cardArt480 } from './BeastCardTile';
import { useBannerQueue } from './bead/useBannerQueue';
import { getCard, playableCards } from '@/lib/beast-game/registry';
import { CARD_FACE_STATS } from '@/lib/beast-game/card-face-stats';
import { getSkill } from '@/cards/skills';
import { ELEMENT_COUNTER, ELEMENT_ADVANTAGE_MULTIPLIER, ELEMENT_DISADVANTAGE_MULTIPLIER, type BeastElement } from '@/lib/beast-game/elements';
import { fighterCanAct, fighterEffectiveAttack, endPlayerSkillTurn } from '@/lib/beast-game/match3/damage';
import { initializePlayerSkills, runPlayerTurnSkills, orderPlayerHits, recalculatePlayerHit } from '@/lib/beast-game/match3/player-skills';
import { orbSkillDisplay, type OrbSkillEvent } from '@/lib/beast-game/match3/skill-runtime';
import type { CardAttackResult } from '@/lib/beast-game/match3/card-attack';
import {
  ENERGY_MAX, MAGIC_ORB_MIN_LENGTH, MATCH3_ORB_ELEMENTS, MATCH3_ORB_LABEL, NORMAL_POWER_CAP, SKILL5_LENGTH,
  computeHits, dragIntent, effectiveDragCount, isShieldFusionPath, emptyMagic, generateDragBoard, resolveDrag, seededRng, skillAmount,
  DEFAULT_SAME_ELEMENT_RULE, attackingTeam, leadIds, chooseLead, type LeadChoice, shareEnergy, validTeamIds, type SameElementRule,
  MATCH3_ENEMY_NAMES, enemyNamesFor, makeFoe, availableFoeTarget, foeAvailable, initializeAvailableFoes, damageFoe, counterPhase, linkDamage, linkProblem, LINK_ENERGY_COST, LINK_MIN_CARDS,
  progressionStage, nextProgressionWins, selectProgressionEnemies, progressionLineupStats,
  match3Mode, type Match3ModeConfig, type Match3ModeId,
  type Board, type Cell, type MagicGrid, type Match3Fighter, type Match3Foe, type Rng,
} from '@/lib/beast-game/match3';
import { DragPathSvg, dragHint, useDragChain, useDragSelected, useDragSnapshot, type DragStore } from './useDragChain';
import styles from './Match3Board.module.css';
import Match3ElementGlyph from './Match3ElementGlyph';
import { RIG_IMPACT_MS, RIG_STRIKE_MS, rigFor, rigFrameUrl } from '@/lib/beast-game/beast-rig';
import AsuraDeathHost from './asura-death/AsuraDeathHost';
import { deriveServerKnockouts, reservedGuardianBossRule, type FinalBossRule, type KnockoutEvent, type KnockoutSource } from '@/lib/beast-game/match3/knockout-events';
import BattleResultBanner from './BattleResultBanner';
import BattleRewardReveal from './BattleRewardReveal';
import Match3RigAttack, { Match3TargetArt, useBattleArtUrl, match3RigAttackers, type Match3Strike } from './Match3RigAttack';
import { fusedRimVars, fusedRimState, fusedShieldVars, FUSED_HIDE_READY_ORB } from './fused-rim';

/** 決戰神獸框：依各獸透明底邊補 --pad，並鎖定圖框寬高比 --ar（動效助手 v4 量測）。鍵用名稱，不寫死卡片 ID。 */
const ElementTreasureOrb = memo(SharedEnergyOrb);
/** 命中後仍保留反擊可讀時間，但比舊的 420ms 更快交還操作。 */
const MATCH3_COUNTER_HOLD_MS = 280;
/** 咬合命中後的短緩衝；舊值 +100。 */
const MATCH3_IMPACT_BUFFER_MS = 40;
/** 無骨骼演出時，伺服端已確認攻擊後的可讀停留。 */
const MATCH3_PLAIN_ATTACK_HOLD_MS = 520;
const DUEL_ART_TRIM: Record<string, { pad: number; ar: number }> = {
  '白虎': { pad: 0.0041, ar: 1.4257 },
  '青龍': { pad: 0.0041, ar: 1.3234 },
  '朱雀': { pad: 0.0137, ar: 1.5 },
  '玄武': { pad: 0.0615, ar: 1.5 },
};
function duelArtVars(name: string): Record<string, string> {
  const t = DUEL_ART_TRIM[name];
  return t ? { '--pad': String(t.pad), '--ar': String(t.ar) } : {};
}

import { readMatch3Progress, saveMatch3Progress, type Match3ProgressOwner } from '@/lib/beast-game/match3/progress-store';
import { readCampaign, settleWin, transactTreasures, saveGuestOrbProfile, saveSelfLocalOrbProfile, type CampaignSettlement } from '@/lib/beast-game/match3/hard-campaign-store';
import { postOrbTurn, orbTurnNeedsResync } from '@/lib/beast-game/match3/orb-request';
import { useOrbDiagnostics } from './useOrbDiagnostics';
import { sharedRequest, sharedWalletHeaders, selfSharedLibraryReady, isSharedLibraryUnavailable } from '@/lib/beast-cultivation-client';
import { validateCampaignTeam, campaignAttack, campaignCardAttack, type HardCampaign } from '@/lib/beast-game/match3/hard-campaign';
import EnhanceAura, { type EnhanceInfo } from './EnhanceAura';
import { createMatch3Sound, type Match3SoundCue } from './match3Sound';
import { runRefillPlayback } from '@/lib/beast-game/match3/refill-runner';
import GuardianFusionTrace from './GuardianFusionTrace';
import { feedShortcutFor, enhanceHref } from '@/lib/beast-food-chain-client';
import { stepGuardianFusion, fusionStrikers, guardianFusionLabel, GUARDIAN_FUSION_MS, GUARDIAN_FUSION_START, type GuardianFusion, type GuardianFusionState } from '@/lib/beast-game/match3/guardian-fusion';
import { REFILL_TIMING, refillPresentation, refillLandingTimes, fusionShieldLayout, fusionDischarge, FUSION_CLEAR_AT_MS, FUSION_DISPLAY_MS, type RefillMotion } from '@/lib/beast-game/match3/refill-presentation';

interface Unit extends Match3Fighter { name: string; thumbnail: string; maxHp: number; energy: number; skillName?: string; description?: string }
/** 全滅後等死亡特效的上限（從分出勝負起算）：一般＝命中延遲 1.12s＋6 倍降速 arm＋1.9s 動畫；魔王＝1.12s＋arm 3.4s＋4.2s 爆炸。 */
const RESULT_HOLD_MAX_MS = 6500;
const RESULT_HOLD_BOSS_MAX_MS = 12000;
const SETTLE_MIN_MS = 900;
interface Foe extends Match3Foe { name: string; thumbnail: string }
/** 分出勝負前一刻的版面（放大狀態、我方放大卡、仍在場上的敵卡），撐到下一局。 */
interface HeldBattleLayout { guardianDuel: boolean; lastFoe: boolean; lastAlly: boolean; lastAllyId: string | null; foeIds: readonly string[] }
import { appendMatch3Event, type Match3BusEvent } from '@/lib/beast-game/match3/event-bus';

function nonGuardianBattleArt(id: string, thumbnail: string): string {
  return cardArt480(id) || thumbnail;
}
function battleArtFallback(id: string, thumbnail: string): string {
  return getCard(id)?.art.thumbnail || thumbnail;
}
function FoeBattleArt({ name, src, fallback, rigEnabled, rigSrc }: { name: string; src: string; fallback: string; rigEnabled: boolean; rigSrc: string }) {
  const url = useBattleArtUrl(src, fallback);
  return (
    <div className={styles.foeArt} role="img" aria-label={name} data-testid="match3-enemy-art" data-rig-target={rigEnabled || undefined} style={rigEnabled ? undefined : { backgroundImage: `url(${url})` }}>
      {rigEnabled && <Match3TargetArt src={rigSrc} fallback={fallback} />}
    </div>
  );
}


export const ORB_COLOR: Record<BeastElement, string> = { AIR: '#2f9e7e', SPACE: '#8d6fd1', WATER: '#2c74d0', FIRE: '#e0532c', EARTH: '#c39324' };

/** 我方：外部 teamIds 合法照選的順序，否則五元素各一張（風空水火地）。敵方：固定五隻正式卡（enemies.json）。 */
export function pickLineup(rng: Rng, teamIds?: readonly string[] | null, mode: Match3ModeConfig = match3Mode(), wins = 0, campaign?: HardCampaign | null): { team: Unit[]; enemies: Foe[]; playerSkillEvents?: OrbSkillEvent[] } {
  const pool = playableCards().filter((c) => CARD_FACE_STATS[c.id]);
  const shuffled = pool.slice().sort(() => rng() - 0.5);
  const team: Unit[] = [];
  const foeNames = enemyNamesFor(mode.id);
  const unit = (c: (typeof pool)[number]): Unit => { const s = CARD_FACE_STATS[c.id]; const skill = getSkill(c.skills[0]); return { skillName: skill?.name, description: skill?.description, id: c.id, name: c.name, element: c.element, thumbnail: nonGuardianBattleArt(c.id, c.art.thumbnail), attack: campaign ? campaignAttack(campaign, c.id) : s.attack, attackExact:campaign?.shared?.stats[c.id]?.attackExact, hp: s.hp, maxHp: s.hp, energy: 0 }; };
  if (validTeamIds(teamIds, pool.map((c) => c.id), mode.id === 'hard45')) for (const id of teamIds) team.push(unit(pool.find((c) => c.id === id)!));
  else for (const el of MATCH3_ORB_ELEMENTS) {
    const c = shuffled.find((x) => x.element === el && !foeNames.includes(x.name)); if (c) team.push(unit(c));
  }
  const enemies: Foe[] = [];
  if (mode.id === 'hard45' || mode.id === 'hard45b') {
    const selected = selectProgressionEnemies(pool, rng, wins);
    const stats = progressionLineupStats(selected, wins, pool);
    for (const [index, c] of selected.entries()) {
      const s = stats[index];
      const enemy = { id: c.id, element: c.element, hp: s.hp, maxHp: s.hp, attack: s.attack, cd: 1, name: c.name, thumbnail: nonGuardianBattleArt(c.id, c.art.thumbnail) };
      enemies.push(enemy);
    }
    const player = initializePlayerSkills(team);
    return { team: player.team, playerSkillEvents: player.skillEvents, enemies: initializeAvailableFoes(enemies, wins + 1) };
  }
  for (const nm of foeNames) { const c = pool.find((x) => x.name === nm); if (c) enemies.push({ ...makeFoe(c.id, c.element, mode), name: c.name, thumbnail: nonGuardianBattleArt(c.id, c.art.thumbnail) }); }
  return { team, enemies };
}

const ORB_CLASS: Record<BeastElement, string> = { AIR: styles.air, SPACE: styles.space, WATER: styles.water, FIRE: styles.fire, EARTH: styles.earth };
const k = (r: number, c: number) => r * 1000 + c;
/** 可斜連模式（config diagonal:true）的提示字。 */
const DIAG_TIP = '相鄰同色珠三顆起可消除（可斜連）；攻擊須達本關門檻';
/** 盤面拖曳教學：新手一眼就能看到，不必先點說明鈕。 */
const DRAG_COACH_GUIDE = '按住拖過 3 顆以上相鄰同色珠（可斜連）';
const DRAG_COACH_NUDGE = '請按住手指拖曳相鄰 3 顆同色珠，不是單點喔！';
const DRAG_COACH_SETTLED = '按住拖曳相鄰同色珠';
const DRAG_COACH_NUDGE_MS = 2800;

type CoachBox = { top: number; left: number; width: number; height: number };
function coachOverlap(a: CoachBox, b: DOMRectReadOnly, pad = 1) {
  const x = Math.max(0, Math.min(a.left + a.width, b.right) - Math.max(a.left, b.left));
  const y = Math.max(0, Math.min(a.top + a.height, b.bottom) - Math.max(a.top, b.top));
  return x > pad && y > pad;
}
function coachHitsForbidden(box: CoachBox, nodes: Iterable<Element>) {
  for (const node of nodes) {
    const r = (node as HTMLElement).getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (coachOverlap(box, r)) return true;
  }
  return false;
}
const COACH_LANE_PX = 24;
function coachPortraitPlay() {
  return window.innerWidth <= 900 && window.innerHeight >= window.innerWidth;
}
function coachBelowBoardBox(wrap: HTMLElement): CoachBox | null {
  const board = wrap.querySelector<HTMLElement>('[data-testid="match3-board"]');
  const wrapBox = wrap.getBoundingClientRect();
  if (!board) return null;
  const boardBox = board.getBoundingClientRect();
  const allyTop = Math.min(...Array.from(wrap.querySelectorAll<HTMLElement>('[data-testid="match3-ally"]')).map(el => el.getBoundingClientRect().top), Number.POSITIVE_INFINITY);
  const energyTop = Math.min(...Array.from(wrap.querySelectorAll<HTMLElement>('[data-testid="match3-ready-energy-orb"]')).map(el => el.getBoundingClientRect().top), Number.POSITIVE_INFINITY);
  const belowBoardLimit = Math.min(allyTop, energyTop);
  const inset = 8;
  const slotH = Math.min(26, Math.max(0, belowBoardLimit - boardBox.bottom - 4));
  if (slotH < 16 || !Number.isFinite(belowBoardLimit)) return null;
  return {
    top: boardBox.bottom + 2,
    left: wrapBox.left + inset,
    width: wrapBox.width - inset * 2,
    height: slotH,
  };
}
/** 把提示放進寶珠、按鈕、頂列以外的空帶；直向優先留在盤面下方，能量珠出現也不改跳頂列。 */
function placeDragCoach(wrap: HTMLElement): CoachBox | null {
  const wrapBox = wrap.getBoundingClientRect();
  const board = wrap.querySelector<HTMLElement>('[data-testid="match3-board"]');
  const header = wrap.querySelector<HTMLElement>('header');
  const help = wrap.querySelector<HTMLElement>('[data-testid="match3-help"]');
  const round = wrap.querySelector<HTMLElement>('[data-testid="match3-attack-threshold"]');
  if (!board || !header) return null;
  const forbidden = wrap.querySelectorAll('[data-testid="match3-board"] [data-r], button, a, [data-testid="match3-help"], [data-testid="match3-home"], [data-testid="match3-attack-threshold"], [data-testid="match3-ally"], [data-testid="match3-enemy"], [data-testid="orb-treasures"] button, [data-testid="match3-ready-energy-orb"], [data-testid="match3-forfeit"], [data-testid="open-picker"]');
  const boardBox = board.getBoundingClientRect();
  const headerBox = header.getBoundingClientRect();
  const inset = 8;
  const candidates: CoachBox[] = [];
  const below = coachBelowBoardBox(wrap);
  if (below) candidates.push(below);
  const portrait = coachPortraitPlay();
  if (!portrait && round && help) {
    const roundBox = round.getBoundingClientRect();
    const helpBox = help.getBoundingClientRect();
    const left = roundBox.right + 4;
    const width = helpBox.left - 4 - left;
    if (width >= 96) {
      candidates.push({ top: headerBox.top, left, width, height: Math.min(44, headerBox.height) });
    }
  }
  const foeBottom = Math.max(...Array.from(wrap.querySelectorAll<HTMLElement>('[data-testid="match3-enemy"]')).map(el => el.getBoundingClientRect().bottom), headerBox.bottom);
  const aboveBoard = boardBox.top - foeBottom;
  if (!portrait && aboveBoard >= 18) {
    candidates.push({
      top: foeBottom + 1,
      left: wrapBox.left + inset,
      width: wrapBox.width - inset * 2,
      height: Math.min(24, aboveBoard - 2),
    });
  }
  if (!portrait) {
    candidates.push({
      top: headerBox.bottom + 2,
      left: wrapBox.left + inset,
      width: wrapBox.width - inset * 2,
      height: 24,
    });
  }
  const toWrap = (box: CoachBox): CoachBox => ({ top: box.top - wrapBox.top, left: box.left - wrapBox.left, width: box.width, height: box.height });
  for (const box of candidates) {
    if (box.width < 80 || box.height < 16) continue;
    if (box.left < 0 || box.left + box.width > window.innerWidth + 1) continue;
    if (!coachHitsForbidden(box, forbidden)) return toWrap(box);
  }
  return null;
}
/** 所有寬度都不掛載底部「連線模式／清除連線／發動連線攻擊」列；改自動連線、點滿能量卡發能量技、點空白或再點已選卡清除。 */

const OrbCell = memo(function OrbCell({ r, c, e, mp, store, submitted, flash, shake, drop, shield, fall, empty, reward }: { r: number; c: number; e: BeastElement; mp: number; shield: boolean; store: DragStore; submitted?: boolean; flash: boolean; shake: boolean; drop: boolean; fall?: RefillMotion; empty?: boolean; reward?: boolean }) {
  const sel = useDragSelected(store, r, c) || submitted;
  if (empty) return <div role="gridcell" data-r={r} data-c={c} data-empty="true" className={`${styles.orb} ${styles.emptyCell}`} aria-label="待補珠空格" />;
  const cls = [styles.orb, ORB_CLASS[e], sel ? styles.sel : '', flash ? styles.flash : '', shake ? styles.shake : '', drop ? styles.drop : '', fall ? styles.falling : '', reward ? styles.reward : '', mp > 0 ? styles.magic : '', shield && mp >= 7 ? styles.shieldCell : ''].join(' ');
  return (
    <div role="gridcell" data-r={r} data-c={c} data-el={e} data-magic={mp || undefined} className={cls}
      data-fall-from={fall?.fromRow} data-fall-delay={fall?.delayMs}
      style={fall ? { ['--fall-offset' as string]: `calc(-${(r - fall.fromRow) * 100}% - ${r - fall.fromRow} * var(--orb-gap))`, ['--fall-delay' as string]: `${fall.delayMs}ms`, ['--fall-duration' as string]: `${fall.durationMs}ms`, ['--fall-opacity' as string]: fall.fromRow < 0 ? 0 : 1 } : undefined}
      aria-label={`${MATCH3_ORB_LABEL[e]}${mp ? `魔法珠威力${mp}` : '珠'}`}>
      <span className={styles.gem} aria-hidden="true">{mp ? <i className={styles.facet} /> : <i className={styles.sweep} />}</span>
      {shield ? (mp < 7 && <Match3ElementGlyph element={e} className={styles.elementGlyph} />) : <span className={styles.lbl} aria-hidden="true">{MATCH3_ORB_LABEL[e]}</span>}
      {mp > 0 && (shield && mp >= 7 ? <img className={styles.shieldOrb} src="/pwa/save-shield-080.png" alt={`080 ${MATCH3_ORB_LABEL[e]}屬性清場盾牌`} draggable={false} /> : <span className={styles.power} aria-hidden="true">{mp}</span>)}
    </div>
  );
});

/** 拖曳提示字：自己訂閱拖曳路徑，進出格子只重畫這一行，不連動整個戰鬥畫面。 */
function DragHintLine({ store, board, magic, rigEnabled, minChain, fallback }: { store: DragStore; board: Board; magic: MagicGrid; rigEnabled: boolean; minChain: number; fallback: string }) {
  const { path } = useDragSnapshot(store);
  const dragEl = path.length ? board[path[0].r]?.[path[0].c] : null;
  const effectiveCount = rigEnabled ? effectiveDragCount(path, magic) : path.length;
  const hint = rigEnabled && isShieldFusionPath(path, magic)
    ? dragIntent(path, magic, minChain, rigEnabled, board) === 'attack' ? '同屬性盾牌合擊：其餘同色寶珠轉為盾牌' : '盾牌合體：依顏色數結算防護與回復'
    : dragEl && rigEnabled && path.length >= 3 && effectiveCount < minChain ? `合計 ${effectiveCount} 顆：只消除補珠，本關需 ${minChain} 顆才會攻擊`
    : dragEl ? dragHint(effectiveCount, MATCH3_ORB_LABEL[dragEl], NORMAL_POWER_CAP, MAGIC_ORB_MIN_LENGTH, SKILL5_LENGTH) : '';
  return <p className={styles.srOnly} data-testid="match3-hint" aria-live="polite">{hint || fallback}</p>;
}

/** 拖曳線：同樣自己訂閱；顏色取自路徑起點那一顆。 */
function DragPathLayer({ store, board, rigEnabled }: { store: DragStore; board: Board; rigEnabled: boolean }) {
  const { path, points } = useDragSnapshot(store);
  const el = path.length ? board[path[0].r]?.[path[0].c] : null;
  return <DragPathSvg points={points} color={el ? ORB_COLOR[el] : '#fff'} luminous={rigEnabled} />;
}

/** 盤面上的 data-dragging／data-chain-intent（CSS 靠它們換拖曳線樣式）：用 layout effect 直接寫在盤面元素上，
 *  不經過戰鬥畫面的 render。 */
function DragBoardAttrs({ store, host, board, magic, rigEnabled, minChain }: { store: DragStore; host: RefObject<HTMLDivElement | null>; board: Board; magic: MagicGrid; rigEnabled: boolean; minChain: number }) {
  const { path } = useDragSnapshot(store);
  const intent = rigEnabled ? dragIntent(path, magic, minChain, rigEnabled, board) : null;
  useLayoutEffect(() => {
    const el = host.current; if (!el) return;
    if (path.length) el.setAttribute('data-dragging', 'true'); else el.removeAttribute('data-dragging');
    if (intent) el.setAttribute('data-chain-intent', intent); else el.removeAttribute('data-chain-intent');
  }, [host, path.length, intent]);
  return null;
}

function changedCells(prev: Board, next: Board): Set<number> {
  const s = new Set<number>();
  next.forEach((row, r) => row.forEach((x, c) => { if (prev[r]?.[c] !== x) s.add(k(r, c)); }));
  return s;
}

function beep(freq: number) {
  try {
    const W = window as unknown as { __m3ac?: AudioContext; webkitAudioContext?: typeof AudioContext };
    const AC = window.AudioContext ?? W.webkitAudioContext; if (!AC) return;
    const ac = (W.__m3ac ??= new AC()); const o = ac.createOscillator(); const g = ac.createGain();
    o.frequency.value = freq; g.gain.setValueAtTime(0.06, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.18);
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.2);
  } catch { /* 無音效環境略過 */ }
}

export interface TreasurePractice { start?: {initial:import('@/lib/beast-game/match3/resolve-turn').TurnInput;guestBattleToken:string;guestBattleId:string;guestVersion:number}; scenario?: string; /** 試玩頁自訂標題（不在預設選單內的情境）。 */ scenarioLabel?: string; board: Board; magic: MagicGrid; book: TreasureBook; catalog: ReturnType<typeof treasureCatalog> }
export interface Match3BoardProps { resumeBattleId?: string; treasurePractice?: TreasurePractice; seed?: number; teamIds?: readonly string[] | null; sameElementRule?: SameElementRule; onRepick?: () => void; mode?: Match3ModeId; progressOwner?: Match3ProgressOwner; campaignEnabled?: boolean; onCampaignContinue?: () => void; onInitError?: () => void; onInitReady?: () => void; /** 覆寫用；未給＝第 8 關起殿後的四大神獸（reservedGuardianBossRule，與 foeAvailable 同源）。 */ isFinalBoss?: FinalBossRule }
/** 畫面專用：只顯示既有克制表結果，不改傷害或選目標。 */
// 前端不運算：只查克制表＋共用常數（同 ElementAffinityTint），顯示的倍率與伺服器的克制倍率一致。
function edgeMult(attacker?: BeastElement, defender?: BeastElement): number {
  return !attacker || !defender ? 1 : ELEMENT_COUNTER[attacker] === defender ? ELEMENT_ADVANTAGE_MULTIPLIER : ELEMENT_COUNTER[defender] === attacker ? ELEMENT_DISADVANTAGE_MULTIPLIER : 1;
}
function hitEdge(attacker?: BeastElement, defender?: BeastElement): { mult: number; edge: 'up' | 'down' | 'even' } {
  const mult = edgeMult(attacker, defender);
  return { mult, edge: mult > 1 ? 'up' : mult < 1 ? 'down' : 'even' };
}

export default function Match3Board({ resumeBattleId, treasurePractice, seed, teamIds, sameElementRule = DEFAULT_SAME_ELEMENT_RULE, onRepick, mode, progressOwner = null, campaignEnabled = false, onCampaignContinue, onInitError, onInitReady, isFinalBoss }: Match3BoardProps) {
  const cfg = match3Mode(mode);
  const [init, setInit] = useState<{ rng: Rng; seed: number; wins: number; team: Unit[]; enemies: Foe[]; playerSkillEvents?: OrbSkillEvent[]; board: Board; owner: Match3ProgressOwner; guestBattleToken?:string;guestBattleId?:string;guestVersion?:number;sharedBattleToken?:string; sharedBattleId?:string; sharedVersion?:number;outcome?:OrbOutcome;totalDamage?:number;lastDamage?:number; resumeInput?: import('@/lib/beast-game/match3/resolve-turn').TurnInput; revision: number; enhance?: Readonly<Record<string, EnhanceInfo>> } | null>(null);
  const revision = useRef(0);
  const sharedStart = useRef<string | null>(null);
  const [initError, setInitError] = useState<{ message: string; pendingBattle?: string | null; pendingBattleHref?: string | null } | null>(null);
  const [recovery, setRecovery] = useState(0);
  const resumeId = useRef(resumeBattleId);
  const opening = useRef<{ key:string; promise:ReturnType<typeof sharedRequest> } | null>(null);
  const recoveryAttempts=useRef(0),recoveryVersion=useRef<number | undefined>(undefined);
  const initRetry=useRef(0);
  useEffect(() => { if (resumeBattleId) resumeId.current = resumeBattleId; }, [resumeBattleId]);
  const showError = (message: string, extra?: { pendingBattle?: string | null; pendingBattleHref?: string | null }) => { setInitError({ message, ...extra }); onInitError?.(); };
  const recover = () => {
    resumeId.current = init?.sharedBattleId ?? resumeId.current;
    if(++recoveryAttempts.current>2){showError('戰局尚未恢復，請重新連線接續。');return;}
    setRecovery(n => n + 1);
  };
  const key = teamIds?.join(',') ?? '';
  useEffect(() => {
    let active = true;
    setInitError(null); setInit(null);
    const initialize = async () => {
      const s = seed ?? (Date.now() % 100000); const rng = seededRng(s);
      const owner = cfg.id === 'medium' ? null : progressOwner;
      const campaign = campaignEnabled && owner ? readCampaign(owner) : null;
      if (campaignEnabled && (!campaign?.ok || !campaign.profile)) { showError(campaign?.error ?? '請先選擇主角及夥伴'); return; }
      if (!resumeId.current && campaign?.profile && !validateCampaignTeam(campaign.profile, teamIds ?? [])) { showError('請先選擇主角，可另選最多四張已解鎖夥伴'); return; }
      let shared: {guestBattleToken?:string;guestBattleId?:string;guestVersion?:number;token?:string;battleId?:string;version?:number;outcome?:OrbOutcome;totalDamage?:number;lastDamage?:number;initial?:import('@/lib/beast-game/match3/resolve-turn').TurnInput} = {};
      let selfShared = owner === 'self' && selfSharedLibraryReady();
      if(owner==='self' && selfShared && campaign?.profile){
        sharedStart.current??=crypto.randomUUID();
        const requestKey = [key,cfg.id,recovery,resumeId.current ?? sharedStart.current].join(':');
        const openShared = async () => {
          if (resumeId.current) return sharedRequest({type:'ORB_RESUME',battleId:resumeId.current});
          try {
            return await sharedRequest({type:'ORB_BEGIN',profile:campaign.profile,operationId:sharedStart.current,seed:s,mode:cfg.id});
          } catch (error) {
            const message = error instanceof Error ? error.message : '';
            if (!message.includes('請先接續或離開原戰鬥')) throw error;
            const view = (await sharedRequest()).view as { pendingBattle?: string | null; pendingBattleHref?: string | null } | undefined;
            const pending = view?.pendingBattle;
            if (typeof pending === 'string' && pending.startsWith('orb:')) {
              resumeId.current = pending;
              return sharedRequest({type:'ORB_RESUME',battleId:pending});
            }
            throw Object.assign(new Error(message), { pendingBattle: pending ?? null, pendingBattleHref: view?.pendingBattleHref ?? (typeof pending === 'string' && pending.startsWith('card:') ? '/beast-game/battlefield' : null) });
          }
        };
        try {
          if(opening.current?.key!==requestKey)opening.current={key:requestKey,promise:openShared()};
          const opened=await opening.current.promise;
          if(opened.battleId) resumeId.current = opened.battleId as string;
          if(opened.initial?.mode!==cfg.id)throw Object.assign(new Error('原戰局模式不同，請返回原遊戲接續。'), { pendingBattle: opened.battleId, pendingBattleHref: opened.initial?.mode === 'hard45b' ? '/beast-game/match3-hard2' : '/beast-game/match3-hard' });
          if(recoveryVersion.current!==opened.version)recoveryAttempts.current=0;
          recoveryVersion.current=opened.version;
          if(opened.profile)campaign.profile=opened.profile;shared=opened;
        } catch (error) {
          const message = error instanceof Error ? error.message : '';
          // 舊手機只要留著 sharedCultivation 標記，雲端開戰失敗也要改走本機備援，不得卡在錯誤畫面。
          if (!isSharedLibraryUnavailable(message)) throw error;
          selfShared = false;
          opening.current = null;
        }
      }
      if((owner==='guest' || (owner==='self' && !selfShared)) && cfg.id==='hard45' && campaign?.profile){
        // Let an immediately disposed mount cancel before issuing a guest ticket.
        await Promise.resolve();
        if (!active) return;
        const response=await fetch('/api/beast-game/orb-guest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:campaign.profile,seed:s,...(process.env.NODE_ENV==='development'&&new URLSearchParams(window.location.search).get('devChain')==='17'?{devChain:17}:{})})});
        const opened=await response.json();
        if(!response.ok)throw new Error(opened.error ?? '暫時無法開戰。');
        if(!active)return;
        if(owner==='guest')saveGuestOrbProfile(opened.profile);else saveSelfLocalOrbProfile(opened.profile);
        campaign.profile=opened.profile;shared=opened;
      }
      if(!active)return;
      if(treasurePractice?.start)shared=treasurePractice.start;
      const wins = cfg.id === 'medium' ? 0 : campaign?.profile?.wins ?? readMatch3Progress(owner);
      const lineup = pickLineup(rng, teamIds, cfg, wins, campaign?.profile);
      const team = shared.initial ? shared.initial.team : lineup.team;
      // 永久強化（只讀存檔既有加成，供卡面光環顯示；數值仍由 pickLineup／campaignAttack／伺服器決定）。
      const profile = campaign?.profile;
      const enhance: Record<string, EnhanceInfo> = {};
      if (profile) for (const u of team) { const a = campaignCardAttack(profile, u.id); const bonus = Number(a.bonus); if (bonus > 0) enhance[u.id] = { bonus, baseAttack: Number(a.baseAttack) }; }
      setInit({ rng, seed: s, wins, owner, guestBattleToken:shared.guestBattleToken,guestBattleId:shared.guestBattleId,guestVersion:shared.guestVersion,sharedBattleToken:shared.token, sharedBattleId:shared.battleId, sharedVersion:shared.version, outcome:shared.outcome, revision: ++revision.current, ...lineup, enhance, board: generateDragBoard(rng, cfg.rows, cfg.cols, cfg.diagonal, cfg.id === 'medium' ? 3 : progressionStage(wins).minChain), ...(shared.initial?{seed:shared.initial.seed,wins:shared.initial.wins,team:shared.initial.team,enemies:shared.initial.foes,board:shared.initial.board,resumeInput:shared.initial,totalDamage:shared.totalDamage,lastDamage:shared.lastDamage}:{}) });
      initRetry.current = 0;
      onInitReady?.();
    };
    void initialize().catch(e=>{
      if(!active)return;
      const extra = e && typeof e === 'object' ? e as { pendingBattle?: string | null; pendingBattleHref?: string | null } : {};
      showError(e instanceof Error?e.message:"暫時無法開戰。", { pendingBattle: extra.pendingBattle, pendingBattleHref: extra.pendingBattleHref });
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, key, cfg.id, progressOwner, campaignEnabled, recovery]);
  const leave=async(next?:()=>void)=>{try{const id=init?.sharedBattleId??resumeId.current;if(id)await sharedRequest({type:'RELEASE',battleId:id});next?.();}catch(e){showError(e instanceof Error?e.message:'暫時無法離開戰鬥。');}};
  const continuePending=()=>{
    const pending=initError?.pendingBattle, href=initError?.pendingBattleHref;
    if(typeof pending==='string' && pending.startsWith('orb:')){
      const here=typeof window!=='undefined'?window.location.pathname:'';
      if(href && href!==here && href!==here+'/'){window.location.assign(href);return;}
      resumeId.current=pending;recoveryAttempts.current=0;setInitError(null);setRecovery(n=>n+1);return;
    }
    if(href)window.location.assign(href);
  };
  const leavePending=async()=>{
    try{
      const pending=initError?.pendingBattle; if(!pending)return;
      await sharedRequest({type:'RELEASE',battleId:pending});
      resumeId.current=undefined;sharedStart.current=crypto.randomUUID();opening.current=null;recoveryAttempts.current=0;
      setInitError(null);setRecovery(n=>n+1);
    }catch(e){showError(e instanceof Error?e.message:'暫時無法離開原戰鬥，請重試。', { pendingBattle: initError?.pendingBattle, pendingBattleHref: initError?.pendingBattleHref });}
  };
  useLayoutEffect(() => {
    if (!initError) return;
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [initError]);
  if (initError) {
    const holdBlocked = initError.message.includes('請先接續或離開原戰鬥') || initError.message.includes('原戰局模式不同');
    return <section className={styles.wrap} role="alert" data-testid="orb-init-error">
      <p className={styles.initErrorText}>{holdBlocked ? (initError.message.includes('原戰局模式不同') ? '上一場寶珠戰還在進行，而且模式不同。請先回到原遊戲接續，或離開原戰鬥再開始這一場。' : '還有一場戰鬥沒結束，進度都還在。請接續原戰鬥，或先離開再開始這一場。') : initError.message}</p>
      <div className={styles.initErrorActions}>
        {holdBlocked && (initError.pendingBattle || initError.pendingBattleHref) && <button type="button" className={styles.again} data-testid="orb-continue-pending" onClick={continuePending} aria-label="接續原戰鬥"><BattleHudIcon name="reconnect" /><span>接續原戰鬥</span></button>}
        {holdBlocked && initError.pendingBattle && <button type="button" className={styles.again} data-testid="orb-leave-pending" onClick={()=>void leavePending()} aria-label="離開原戰鬥"><BattleHudIcon name="leave" /><span>離開原戰鬥</span></button>}
        <button type="button" className={styles.again} data-testid="orb-reconnect" onClick={()=>{
          if (initRetry.current >= 2) { initRetry.current = 0; void leave(onRepick); return; }
          initRetry.current += 1; recoveryAttempts.current = 0; recover();
        }} aria-label="重新開戰"><BattleHudIcon name="reconnect" /><span>重新開戰</span></button>
        <button type="button" className={styles.again} data-testid="orb-return-cards" onClick={()=>void leave(onRepick)} aria-label="返回選卡"><BattleHudIcon name="cards" /><span>返回選卡</span></button>
      </div>
    </section>;
  }
  if (!init) return <section className={styles.wrap} aria-busy="true" role="status" aria-label="正在讀取已保存的戰局…"></section>;
  return <Match3Game onRecover={recover} onTurnAccepted={()=>{recoveryAttempts.current=0;}} treasurePractice={treasurePractice} key={`${key}:${cfg.id}:${init.revision}`} init={init} teamIds={teamIds} rule={sameElementRule} onRepick={()=>void leave(onRepick)} cfg={cfg} campaignEnabled={campaignEnabled} onCampaignContinue={()=>void leave(onCampaignContinue)} isFinalBoss={isFinalBoss} />;
}

/** 狀態徽章（動效助手 v3，鈺勝 23:46／23:53）：卡左上 14px 靜態，形狀＋色調區分；卡上不放字，狀態寫在 aria-label。 */
type FusedBadge = 'stunned' | 'counter' | 'standby';
function FusedStatusBadge({ kind }: { kind: FusedBadge }) {
  return <span className={styles.fusedBadge} data-badge={kind} data-testid="match3-status-badge" aria-hidden="true"><svg viewBox="0 0 14 14">{
    kind === 'stunned' ? <><path d="M4.9 6.6V5.1a2.1 2.1 0 0 1 4.2 0v1.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><rect x="3.4" y="6.4" width="7.2" height="5.2" rx="1.1" fill="currentColor" /></>
    : kind === 'standby' ? <path d="M4 2.8h6M4 11.2h6M4.7 3c0 2.3 2.3 2.7 2.3 4s-2.3 1.7-2.3 4M9.3 3c0 2.3-2.3 2.7-2.3 4s2.3 1.7 2.3 4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    : <path d="M3.2 4.4l6.4 6.4M5 2.6l6.4 6.4M2.6 6.2l5.2 5.2M10.8 3.2l-7.6 7.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  }</svg></span>;
}

function Match3Game({ onRecover, onTurnAccepted, treasurePractice, init, teamIds, rule, onRepick, cfg, campaignEnabled, onCampaignContinue, isFinalBoss }: { onRecover: () => void; onTurnAccepted?: () => void; isFinalBoss?: FinalBossRule; treasurePractice?: TreasurePractice; cfg: Match3ModeConfig; init: { rng: Rng; seed: number; wins: number; team: Unit[]; enemies: Foe[]; playerSkillEvents?: OrbSkillEvent[]; board: Board; owner: Match3ProgressOwner; guestBattleToken?:string;guestBattleId?:string;guestVersion?:number;sharedBattleToken?:string; sharedBattleId?:string;sharedVersion?:number;outcome?:OrbOutcome;totalDamage?:number;lastDamage?:number;enhance?: Readonly<Record<string, EnhanceInfo>>;resumeInput?:import('@/lib/beast-game/match3/resolve-turn').TurnInput }; teamIds?: readonly string[] | null; rule: SameElementRule; onRepick?: () => void; campaignEnabled: boolean; onCampaignContinue?: () => void }) {
  const sharedVersion = useRef(init.sharedVersion ?? 0);
  const guestState = useRef({token:init.guestBattleToken,version:init.guestVersion ?? 0});
  const acceptGuestResult = (value: unknown) => {
    if(!init.guestBattleToken)return;
    const result=value as {guestBattleToken?:string;guestVersion?:number;guestProfile?:HardCampaign};
    if(!result.guestBattleToken || result.guestVersion!==guestState.current.version+1 || !result.guestProfile)throw new Error('暫時無法確認訪客戰局。');
    if(!treasurePractice){ if(init.owner==='self')saveSelfLocalOrbProfile(result.guestProfile); else saveGuestOrbProfile(result.guestProfile); }
    guestState.current={token:result.guestBattleToken,version:result.guestVersion};
  };
  const rigEnabled = cfg.id === 'hard45' || cfg.id === 'hard45b';
  const [wins, setWins] = useState(init.wins);
  const [progressSaveFailed, setProgressSaveFailed] = useState(false);
  const [campaignSettlement, setCampaignSettlement] = useState<CampaignSettlement | null>(null);
  const [savingReward, setSavingReward] = useState(false);
  const campaignMatchId = useRef<string | null>(null);
  const savingRewardRef = useRef(false);
  const stage = progressionStage(wins);
  const audio = useRef<ReturnType<typeof createMatch3Sound> | null>(null);
  const cue = useCallback((name: Match3SoundCue) => { if (!document.hidden) audio.current?.play(name); }, []);
  const impact = useCallback(() => cue('impact'), [cue]);
  const hadRig = useRef(false);
  const earlyStrikeAt = useRef(0);
  const counterPreviewAt = useRef(0);
  const root = useRef<HTMLElement>(null);
  // 18:14：戰鬥區內不允許開始選字（避免 Android／Samsung「輕點即可查詢」觸控搜尋）；輸入框不受影響。
  useEffect(() => { const el = root.current; if (!el) return; const stop = (e: Event) => { const t = e.target as HTMLElement | null; if (!t?.closest?.('input,textarea,select')) e.preventDefault(); }; el.addEventListener('selectstart', stop); return () => el.removeEventListener('selectstart', stop); });
  // Enter at the battlefield top before paint; never inherit the picker scroll
  // position or animate a camera-like scroll into the new game.
  useLayoutEffect(() => { root.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); }, []);
  const strikeKey = useRef(0);
  const energyActionKey = useRef(0);
  const cardAttackKey = useRef(0);
  const energyClickLock = useRef(false);
  const skillVisualKey = useRef(0);
  const [strike, setStrike] = useState<Match3Strike | null>(null);
  const strikeRef = useRef<Match3Strike | null>(null); strikeRef.current = strike;
  const [attackCaption, setAttackCaption] = useState<{ side: 'ally' | 'enemy'; text: string; hint?: boolean } | null>(null);
  // 阿修羅死亡動畫：只吃伺服端回合結果（orb-turn／寶器）產生的擊倒事件；播放中暫緩 .down 與退場，播完（或保底逾時）才恢復。
  const [knockouts, setKnockouts] = useState<KnockoutEvent[]>([]);
  const [deathHold, setDeathHold] = useState<ReadonlySet<string>>(() => new Set());
  const deathDelay = useRef(new Map<string, number>());
  /** 還沒播完的擊倒特效（全滅時延後「顯示」結算；勝負判定與存檔照常即時）。 */
  const [deathPending, setDeathPending] = useState<ReadonlySet<string>>(() => new Set());
  const [resultHoldExpired, setResultHoldExpired] = useState(false);
  /** 擊倒特效播放中凍結預熱名單：不替「換上來的新鎖定目標」新建引擎（避免擊倒後 100ms 級長任務），播完再補。 */
  const [warmFreeze, setWarmFreeze] = useState<readonly string[] | null>(null);
  const [warmResume, setWarmResume] = useState(true);
  const warmHeld = useRef<readonly string[] | null>(null);
  const warmIdle = useRef(0);
  const deathWarmAllRef = useRef<{ foeId: string; foeIndex: number }[]>([]);
  const queueKnockouts = (before: readonly Foe[], serverAfter: readonly Foe[], actionId: string, source: KnockoutSource, delayMs: number) => {
    const ko = deriveServerKnockouts(before, serverAfter, { actionId, source, isFinalBoss: isFinalBoss ?? reservedGuardianBossRule(rigEnabled ? stage.wins + 1 : 0) });
    if (!ko.length) return;
    ko.forEach(e => deathDelay.current.set(e.id, delayMs));
    setDeathHold(h => new Set([...h, ...ko.map(e => e.foeId)]));
    setDeathPending(p => new Set([...p, ...ko.map(e => e.id)]));
    setWarmFreeze(f => (f && deathPending.size ? f : deathWarm.map(w => w.foeId)));
    setKnockouts(list => [...list.filter(e => !ko.some(n => n.id === e.id)).slice(-8), ...ko]);
  };
  const finishDeath = (ev: KnockoutEvent) => {
    setDeathPending(p => { if (!p.has(ev.id)) return p; const n = new Set(p); n.delete(ev.id); return n; });
    // 播完當幀先不要預熱「換上來的新目標」，把 prewarm() 跟引擎 destroy() 拆開。
    warmHeld.current = warmFreeze ? [...warmFreeze] : deathWarmAllRef.current.map(w => w.foeId);
    setWarmResume(false);
    if (warmIdle.current) {
      if (typeof cancelIdleCallback === 'function') cancelIdleCallback(warmIdle.current);
      else window.clearTimeout(warmIdle.current);
      warmIdle.current = 0;
    }
    const kick = () => { warmIdle.current = 0; setWarmResume(true); };
    if (typeof requestIdleCallback === 'function') warmIdle.current = requestIdleCallback(kick, { timeout: 200 });
    else warmIdle.current = window.setTimeout(kick, 0);
  };
  const settleDeath = (ev: KnockoutEvent) => setDeathHold(h => { if (!h.has(ev.foeId)) return h; const n = new Set(h); n.delete(ev.foeId); return n; });
  const projectileKey = useRef(0);
  const showOutgoing = (hits: readonly { attackerId?: string | null; amount: number }[], foe: Foe) => {
      if (root.current) requestAnimationFrame(() => {
        const host = root.current;
        if (!host) return;
        const roster = syncedTeam.current.length ? syncedTeam.current : team;
        const flights = hits.filter(h=>h.amount>0&&h.attackerId).flatMap((h,i)=>{
          const actor=roster.find(u=>u.id===h.attackerId);
          if (!actor) return [];
          const from = queryAim(host, `[data-testid="match3-ready-energy-orb"][data-source-id="${actor.id}"]`)
            ?? queryAim(host, `[data-testid="match3-ally"][data-id="${actor.id}"]`);
          const to = queryAim(host, `[data-testid="match3-enemy"][data-id="${foe.id}"]`);
          if (!from || !to) return [];
          const asura = !!host.querySelector(`[data-testid="match3-enemy"][data-id="${foe.id}"][data-asura-body], [data-testid="match3-enemy"][data-id="${foe.id}"] [data-asura-body], [data-testid="match3-enemy"][data-id="${foe.id}"][data-asura-body="true"]`);
          return [{id:`out-${++projectileKey.current}-${i}`,sourceId:actor.id,targetId:foe.id,sourceName:actor.name,targetName:foe.name,element:actor.element,x1:from.x,y1:from.y,x2:to.x,y2:to.y,amount:h.amount,targetAsura:asura,multiplier:edgeMult(actor.element,foe.element)}];
        });
        if (!flights.length) return;
        setOutgoing(cur => cur.concat(flights));
        for (const f of flights) later(() => setOutgoing(cur => cur.filter(x => x.id !== f.id)), 1100);
      });
  };
  // 前端先演、後端判決：能量技／連線攻擊一按下就先起手（只有動作與音效，沒有傷害數字、不動血量）。
  // 傷害、生命、擊倒仍只看後端回覆；回覆失敗就收掉這段起手演出。
  const previewStrikeKey = useRef(0);
  const showOrbFocus=(result:CardAttackResult,foe:Foe)=>{
    showOutgoing(result.presentation.groups,foe);
    hadRig.current=false;
    cue('impact');
  };
  const startAttackPreview = (attackerIds: string[], foe: Foe) => {
    if (!rigEnabled || !attackerIds.length) return;
    const key = ++strikeKey.current; previewStrikeKey.current = key; hadRig.current = true;
    setStrike({ key, targetId: foe.id, attackerIds }); cue('charge');
    setFired(new Set(attackerIds)); later(() => setFired(new Set()), 700);
    later(() => setStrike(current => current?.key === key ? null : current), RIG_STRIKE_MS);
  };
  const cancelAttackPreview = () => {
    const key = previewStrikeKey.current; previewStrikeKey.current = 0;
    if (key) { setStrike(current => current?.key === key ? null : current); setFired(new Set()); }
  };
  const showStrike = (hits: readonly { attackerId?: string | null; amount: number }[], foe: Foe, after: Foe, charge = false, actualDamage?: number, summon?: Match3Strike['summon']) => {
    if (!rigEnabled) return;
    showOutgoing(hits, foe);
    const attackerIds = summon ? [summon.guardianId] : match3RigAttackers(hits, foe.hp, after.hp, actualDamage);
    hadRig.current = attackerIds.length > 0;
    // 起手演出已經在播且攻擊者一致：沿用，不重播第二次。
    const previewed = previewStrikeKey.current ? strikeRef.current : null;
    previewStrikeKey.current = 0;
    if (previewed && !summon && attackerIds.length && previewed.attackerIds.length === attackerIds.length && attackerIds.every(id => previewed.attackerIds.includes(id))) {
      setAttackCaption({ side: 'ally', text: hits.filter(h => h.amount > 0 && h.attackerId).map(h => `${team.find(u => u.id === h.attackerId)?.name ?? getCard(h.attackerId!)?.name ?? '暫時無法取得'} → ${foe.name} −${h.amount}`).join('；') + `｜生命 ${foe.hp} → ${after.hp}` });
      return;
    }
    const next = attackerIds.length ? { key: ++strikeKey.current, targetId: foe.id, attackerIds, summon } : null;
    setStrike(next);
    if (hits.some(h => h.amount > 0 && h.attackerId)) setAttackCaption({ side: 'ally', text: hits.filter(h => h.amount > 0 && h.attackerId).map(h => `${team.find(u => u.id === h.attackerId)?.name ?? getCard(h.attackerId!)?.name ?? '暫時無法取得'} → ${foe.name} −${h.amount}`).join('；') + `｜生命 ${foe.hp} → ${after.hp}` });
    if (next && charge) cue('charge');
    if (!next && foe.hp > after.hp) cue('impact');
    if (next) later(() => setStrike(current => current?.key === next.key ? null : current), RIG_STRIKE_MS);
  };
  const rngRef = useRef<Rng>(init.rng);
  const [board, setBoard] = useState<Board>(treasurePractice?.board ?? init.board);
  const [magic, setMagic] = useState<MagicGrid>(() => treasurePractice?.magic ?? init.resumeInput?.magic ?? emptyMagic(init.board));
  const [team, setTeam] = useState<Unit[]>(init.team);
  const [foes, setFoes] = useState<Foe[]>(init.enemies);
  const [target, setTarget] = useState(init.resumeInput?.target ?? 0);
  const [moves, setMoves] = useState(init.resumeInput?.move ?? 0);
  const [totalDmg, setTotalDmg] = useState<number | null>(init.totalDamage ?? (init.resumeInput?.move ? null : 0));
  const [lastDmg, setLastDmg] = useState(init.lastDamage ?? 0);
  const [flash, setFlash] = useState<Set<number>>(new Set());
  const [shake, setShake] = useState<Set<number>>(new Set());
  const [drop, setDrop] = useState<Set<number>>(new Set());
  const [falling, setFalling] = useState<Map<number, RefillMotion>>(new Map());
  const [emptyCells, setEmptyCells] = useState<Set<number>>(new Set());
  const [rewards, setRewards] = useState<Set<number>>(new Set());
  const [clearMs, setClearMs] = useState<number>(REFILL_TIMING.clearMs);
  const [banner, setBanner, queuedBanner] = useBannerQueue();
  const [hitTeam, setHitTeam] = useState<Set<string>>(new Set());
  const [skillVisuals, setSkillVisuals] = useState<OrbSkillEvent[]>([]);
  const [intro, setIntro] = useState(rigEnabled);
  const [counterVisuals, setCounterVisuals] = useState<{ enemy: number; enemyId: string; element: BeastElement; targetId: string; actualDamage: number; hpBefore: number; hpAfter: number; x1: number; y1: number; x2: number; y2: number }[]>([]);
  useEffect(() => {
    if (!intro) return;
    const timer = window.setTimeout(() => setIntro(false), 2500);
    return () => window.clearTimeout(timer);
  }, [intro]);
  const [counterFoes, setCounterFoes] = useState<Set<number>>(new Set());
  const [hitFoe, setHitFoe] = useState<number | null>(null);
  const [attacked, setAttacked] = useState<Set<string>>(new Set());
  // 一體成型：只有能量技／連結攻擊的施放者才播「發動」（底座元素色一亮，不縮放）；普通連珠只讓外殼亮一下（data-fused-hit）。
  const [fired, setFired] = useState<ReadonlySet<string>>(() => new Set());
  const [chosen, setChosen] = useState<LeadChoice>(init.resumeInput?.chosen ?? {});
  const [linkMode, setLinkMode] = useState(false);
  const [debug, setDebug] = useState(false);
  const [pulse, setPulse] = useState(false);
  useEffect(() => { setDebug(new URLSearchParams(window.location.search).get('debug') === '1'); }, []);
  const [link, setLink] = useState<string[]>([]);
  // 玩家正在拖珠：自動連線攻擊要等手指放開再發動，否則會鎖住盤面、把這一筆拖曳整條吃掉（放開時 release 因 busy 直接 return）。
  const [dragging, setDragging] = useState(false);
  const [muted, setMuted] = useState(false);
  useEffect(() => {
    if (!rigEnabled) return;
    const controller = createMatch3Sound(); audio.current = controller;
    const hide = () => { if (document.hidden) controller.stop(); };
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); controller.dispose(); if (audio.current === controller) audio.current = null; };
  }, [rigEnabled]);
  useEffect(() => { audio.current?.setMuted(muted); }, [muted]);
  const [help, setHelp] = useState(false);
  const [coachSettled, setCoachSettled] = useState(false);
  const [coachNudge, setCoachNudge] = useState(false);
  const coachNudgeTimer = useRef<number | null>(null);
  const coachRef = useRef<HTMLDivElement | null>(null);
  const coachBoxRef = useRef<CoachBox | null>(null);
  const [coachBox, setCoachBox] = useState<CoachBox | null>(null);
  const showCoachNudge = () => {
    if (!rigEnabled) return;
    setCoachNudge(true);
    if (coachNudgeTimer.current) window.clearTimeout(coachNudgeTimer.current);
    coachNudgeTimer.current = window.setTimeout(() => { setCoachNudge(false); coachNudgeTimer.current = null; }, DRAG_COACH_NUDGE_MS);
  };
  useEffect(() => () => { if (coachNudgeTimer.current) window.clearTimeout(coachNudgeTimer.current); }, []);
  const [shieldBurst, setShieldBurst] = useState<BeastElement | null>(null);
  const [fusionBurst, setFusionBurst] = useState<BeastElement[] | null>(null);
  const [orbDrops, setOrbDrops] = useState<ReturnType<typeof resolveOrbTurn>['treasure'] | null>(null);
  const finishOrbDrops = useRef<(() => void) | null>(null);
  // 四象合體（純視覺）：本尊與本象星宿同一步或緊接下一步都打出實際傷害時亮起；不改傷害。
  const [guardianFx, setGuardianFx] = useState<{ key: number; fusions: GuardianFusion[] } | null>(null);
  const fusionState = useRef<GuardianFusionState>(GUARDIAN_FUSION_START);
  const guardianFxKey = useRef(0);
  const [guardActive, setGuardActive] = useState(false);
  const [log, setLog] = useState(cfg.diagonal ? DIAG_TIP : '按住寶珠拖過相鄰同色珠（≥3）放開攻擊');
  const [busyState, setBusy] = useState(false);
  // 敗部復活：伺服端回傳 revive 後先顯示倒下、延遲後復甦；整段期間鎖住所有輸入（併入 busy），避免重送或誤觸。
  const [revivePlay, setRevivePlay] = useState<{ ev: ReviveEvent; phase: RevivePhase; key: number; since: number } | null>(null);
  const [reviveLeftN, setReviveLeftN] = useState(() => reviveLeft(init.resumeInput?.revive));
  const reviveKey = useRef(0);
  // 版面保持：復活期間與復活後到「最後一位大卡」等版面重新量好為止，沿用全滅前一刻的版面（避免一閃位移）。
  const [reviveHold, setReviveHold] = useState(false);
  // 法寶命中震動：只震敵方列（不是拖曳區），≤220ms、≤3px／1.5%；拖曳中或減少動態時不震。
  const [hitShake, setHitShake] = useState(0);
  // 掉珠計分板（#B／#C）：本次掉珠總數（伺服器 tally.total）、本次入庫（逐顆落地累加權重，結束時對齊伺服器每格精確顆數）、全場入庫。
  // 顯示每 350ms 最多更新一次（skill 56：每秒變動 ≤3 次，不閃爍）。
  const [dropScore, setDropScore] = useState<DropScore>(DROP_SCORE_IDLE);
  const creditPending = useRef(0), creditTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushCredit = () => { creditTimer.current = null; const w = creditPending.current; creditPending.current = 0; if (w) setDropScore(sc => ({ ...sc, chainCredited: saturatingAdd(sc.chainCredited, w).value })); };
  const draggingNow = useRef(false);
  draggingNow.current = dragging;
  const busy = busyState || !!revivePlay;
  const [awaitingTurn, setAwaitingTurn] = useState(false);
  const [submittedPath, setSubmittedPath] = useState<Cell[]>([]);
  const [lastHealing, setLastHealing] = useState<{id:string;actual:number}[]>([]);
  const [attackBoost, setAttackBoost] = useState(init.resumeInput?.attackBoost ?? 1);
  const [supportText, setSupportText] = useState(init.resumeInput?.comebackText ?? '');
  const [shieldGoals, setShieldGoals] = useState<ReturnType<typeof resolveOrbTurn>['shieldGoals']>([]);
  const [outgoing, setOutgoing] = useState<ElementFlight[]>([]);
  const [treasures, setTreasures] = useState<ReturnType<typeof treasureCatalog>>(treasurePractice?.catalog ?? []);
  const practiceBook = useRef(treasurePractice?.book);
  const treasureTransaction = async <T,>(run: (book: TreasureBook) => Promise<{book:TreasureBook;result:T}>): Promise<T> => {
    if (treasurePractice && practiceBook.current) { const next = await run(practiceBook.current); practiceBook.current = next.book; return next.result; }
    if (!init.owner) throw new Error('尚未選擇玩家');
    if(init.guestBattleToken){
      const profile=readCampaign(init.owner==='self'?'self':'guest').profile;
      if(!profile?.treasures)throw new Error('暫時無法取得寶器。');
      return (await run(profile.treasures)).result;
    }
    return transactTreasures(init.owner, run);
  };
  const [treasureGuard, setTreasureGuard] = useState(init.resumeInput?.treasureGuard ?? 1);
  const [treasureFlights, setTreasureFlights] = useState<TreasureFlight[]>([]);
  const [pendingTreasure, setPendingTreasure] = useState<string | null>(null);
  // r9：每發寶器的傷害只在「飛行體抵達目標」那一刻結算一次（動畫命中回呼或保底計時，先到者生效）。
  const impactLedger = useRef(createImpactLedger());
  const impactSettle = useRef(new Map<string, () => void>());
  const fireTreasureImpact = (id: string) => {
    const fn = impactSettle.current.get(id);
    if (!fn || !impactLedger.current.settle(id)) return;
    impactSettle.current.delete(id);
    fn();
  };
  const pendingCounts = useRef(new Map<string, number>());
  const [treasureVisuals, setTreasureVisuals] = useState(0);
  const catalogRevision = useRef(0);
  const treasureAction = useRef(0);
  const treasureQueue = useRef(Promise.resolve());
  const treasureVisualsRef = useRef(0);
  const keluUnlockAt = useRef(0);
  const boardTurn = useRef(false);
  const fireGen = useRef(0);
  // r9：整局重開／卸載才換代。後面某一發失敗只作廢「還沒確認」的排隊請求（fireGen），已被伺服端確認的前幾發仍各自在命中當下結算、清掉動畫。
  const battleGen = useRef(0);
  const syncedFoes = useRef(foes);
  const syncedTeam = useRef(team);
  const viewRef = useRef({ board, magic, wins, ti: 0, moves, attackBoost, treasureGuard, chosen, rule });
  const keluCombo = useRef(emptyKeluCombo());
  const battleId = useRef('');
  useEffect(() => {
    if (!rigEnabled || !campaignEnabled || !init.owner) return;
    const controller = new AbortController();
    const current = readCampaign(init.owner);
    if (!current.ok || !current.profile) return;
    const book = init.resumeInput?.treasures ?? current.profile.treasures ?? { version: 1, counts: { SPACE:0, AIR:0, WATER:0, FIRE:0, EARTH:0 }, receipts: [] };
    const loadCatalog = async () => {
      if (cfg.id === 'hard45') await Promise.resolve();
      if (controller.signal.aborted) return;
      return fetch('/api/beast-game/orb-treasures', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({book:{...book,receipts:[]},team:init.team,mode:cfg.id}), signal:controller.signal })
      .then(async r => { if (!r.ok) throw new Error(); const catalog = await r.json(); if (catalogRevision.current === 0) setTreasures(catalog); })
      .catch(() => { if (!controller.signal.aborted) setLog('暫時無法讀取寶器，請重新進入戰場。'); });
    };
    void loadCatalog();
    return () => controller.abort();
  }, [rigEnabled, campaignEnabled, init.owner]);
  const turnRequest = useRef<AbortController | null>(null);
  useEffect(() => () => { const request=turnRequest.current; turnRequest.current=null; request?.abort(); fireGen.current += 1; battleGen.current += 1; }, []);
  useEffect(() => {
    if (treasureVisualsRef.current === 0) {
      syncedFoes.current = foes;
      syncedTeam.current = team;
    }
  }, [foes, team]);
  const [shortMsg, setShortMsg] = useState('');
  const [lineSweep, setLineSweep] = useState<{ axis: 'row' | 'col'; index: number; length: number; key: number } | null>(null);
  const [matchFrame, setMatchFrame] = useState<OrbReplayFrame | null>(null);
  const [refillEpoch, setRefillEpoch] = useState(0);
  const refillRun = useRef<AbortController | null>(null);
  const refillCommit = useRef<(() => void) | null>(null);
  useLayoutEffect(() => { const ack = refillCommit.current; refillCommit.current = null; ack?.(); }, [refillEpoch]);
  const timers = useRef(new Set<number>());
  const later = (fn: () => void, ms: number) => {
    const timer = window.setTimeout(() => { timers.current.delete(timer); fn(); }, ms);
    timers.current.add(timer);
  };
  useEffect(() => () => {
    refillRun.current?.abort(); refillCommit.current?.(); refillCommit.current = null;
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current.clear();
    if (warmIdle.current) {
      if (typeof cancelIdleCallback === 'function') cancelIdleCallback(warmIdle.current);
      else window.clearTimeout(warmIdle.current);
      warmIdle.current = 0;
    }
    if (window.__match3Events) window.__match3Events.length = 0;
  }, []);
  const showBanner = (text: string, kind: 'magic' | 'skill' | 'counter' | 'info', visual = rigEnabled) => queuedBanner(text, kind, visual);
  const sound = (f: number) => { if (!muted) beep(f); };
  /** 每次玩家出手（連珠、能量技、連線攻擊）結算後呼叫；回傳給 log 的簡述。 */
  const noteGuardianFusion = (hits: readonly { attackerId?: string | null; amount: number }[], teamNow: readonly Unit[], newMove = false): string => {
    if (!rigEnabled) return '';
    const stepped = stepGuardianFusion(teamNow, fusionStrikers(hits), fusionState.current, newMove);
    fusionState.current = stepped.state;
    const fused = stepped.fusions;
    if (!fused.length) return '';
    const fx = { key: ++guardianFxKey.current, fusions: fused };
    setGuardianFx(fx); cue('fusion');
    later(() => setGuardianFx(cur => cur?.key === fx.key ? null : cur), GUARDIAN_FUSION_MS);
    return fused.map(f => guardianFusionLabel(f, id => teamNow.find(u => u.id === id)?.name)).join('；');
  };

  // 測試專用：?m3debug=1 才掛上（ko＝我方倒下、foeHp＝設敵方 HP），不改任何卡的真實數值。
  useEffect(() => {
    if (typeof window === 'undefined' || new URLSearchParams(window.location.search).get('m3debug') !== '1') return;
    (window as unknown as { __m3Debug?: Record<string, unknown> }).__m3Debug = {
      ko: (i: number) => setTeam((t) => t.map((u, j) => (j === i ? { ...u, hp: 0 } : u))),
      foeHp: (i: number, hp: number) => setFoes((f) => f.map((x, j) => (j === i ? { ...x, hp } : x))),
      fillEnergy: (n: number = ENERGY_MAX) => setTeam((t) => t.map((u) => ({ ...u, energy: Math.max(0, Math.min(ENERGY_MAX, n)) }))),
      setEnergy: (i: number, n: number) => setTeam((t) => t.map((u, j) => (j === i ? { ...u, energy: Math.max(0, Math.min(ENERGY_MAX, n)) } : u))),
      spawnFlights: (pairs: { sourceId: string; targetId: string }[]) => {
        const host = root.current;
        if (!host) return [];
        const roster = syncedTeam.current;
        const wave = (pairs || []).flatMap((p, i) => {
          const actor = roster.find(u => u.id === p.sourceId);
          const foe = syncedFoes.current.find(f => f.id === p.targetId);
          const from = queryAim(host, `[data-testid="match3-ready-energy-orb"][data-source-id="${p.sourceId}"]`)
            ?? queryAim(host, `[data-testid="match3-ally"][data-id="${p.sourceId}"]`);
          const to = queryAim(host, `[data-testid="match3-enemy"][data-id="${p.targetId}"]`);
          if (!from || !to) return [];
          const asura = !!host.querySelector(`[data-testid="match3-enemy"][data-id="${p.targetId}"][data-asura-body], [data-testid="match3-enemy"][data-id="${p.targetId}"][data-asura-body="true"]`);
          return [{ id: `dbg-${++projectileKey.current}-${i}`, sourceId: p.sourceId, targetId: p.targetId, sourceName: actor?.name, targetName: foe?.name, element: (actor?.element ?? 'FIRE'), x1: from.x, y1: from.y, x2: to.x, y2: to.y, amount: 0, targetAsura: asura }];
        });
        if (wave.length) {
          setOutgoing(cur => cur.concat(wave as ElementFlight[]));
          for (const f of wave) later(() => setOutgoing(cur => cur.filter(x => x.id !== f.id)), 1100);
        }
        return wave.map(f => f.id);
      },
    };
    return () => { delete (window as unknown as { __m3Debug?: unknown }).__m3Debug; };
  }, []);

  const [confirmedOutcome, setConfirmedOutcome] = useState<OrbOutcome>(init.outcome ?? null);
  const requireOutcome = (result: { outcome?: OrbOutcome; team?: readonly {hp:number}[]; counter?: {team: readonly {hp:number}[]}; revive?: ReviveEvent }) => {
    if (cfg.id === 'hard45' && ![null, 'win', 'lose', 'unavailable'].includes(result.outcome!)) throw new Error('尚未取得後端勝負確認');
    if (cfg.id === 'hard45' && result.revive && result.outcome === null && Array.isArray(result.revive.members) && result.revive.members.length) {
      const ev = result.revive;
      setRevivePlay({ ev, phase: 'pending', key: ++reviveKey.current, since: performance.now() }); setReviveHold(true);
    }
    if (result.outcome === 'lose') {
      const life = result.counter?.team ?? result.team;
      if (!life?.length || life.some(unit => !Number.isFinite(unit.hp) || unit.hp !== 0)) throw new Error('後端生命與勝負不一致，暫時無法確認');
    }
  };
  const lossMismatch = confirmedOutcome === 'lose' && (!team.length || team.some(unit => !Number.isFinite(unit.hp) || unit.hp !== 0));
  const over = cfg.id === 'hard45' ? (confirmedOutcome === 'unavailable' || lossMismatch ? null : confirmedOutcome) : foes.every(f => f.hp <= 0) ? 'win' : team.every(u => u.hp <= 0) ? 'lose' : null;
  // 敗部復活演出：等本手的反擊動畫播完（busyState 落下、我方全員顯示為 0）→ 倒下＋集氣（各法寶自己的延遲）→ 套用伺服端復活結果 → 復甦光效。
  // 只套用伺服端給的數字（hp／能量／敵方蓄力與護盾／減傷／攻擊加成），畫面不自己算。保底 6 秒，避免畫面狀態不同步時卡住。
  useEffect(() => {
    if (!revivePlay || revivePlay.phase !== 'pending') return;
    // #J 瀕死驚喜：等反擊動畫把每位成員停在伺服器給的瀕死生命（hpBefore）才進入瀕死演出。
    const shown = team.length > 0 && revivePlay.ev.members.every(m => (team.find(u => u.id === m.id)?.hp ?? 0) <= m.hpBefore);
    const waited = performance.now() - revivePlay.since;
    if (!busyState && shown) { setRevivePlay(p => p && p.key === revivePlay.key ? { ...p, phase: 'down' } : p); cue('guard'); return; }
    const t = window.setTimeout(() => setRevivePlay(p => p && p.key === revivePlay.key && p.phase === 'pending' ? { ...p, phase: 'down' } : p), Math.max(0, 6000 - waited));
    return () => window.clearTimeout(t);
  }, [revivePlay, busyState, team, cue]);
  useEffect(() => {
    if (!revivePlay || revivePlay.phase === 'pending') return;
    const { ev, key } = revivePlay;
    if (revivePlay.phase === 'down') {
      const t = window.setTimeout(() => {
        const byId = new Map(ev.team.map(u => [u.id, u]));
        const foeById = new Map(ev.foes.map(f => [f.id, f]));
        const revived = new Set(ev.members.map(m => m.id));
        setTeam(cur => cur.map(u => { const m = byId.get(u.id); return m && revived.has(u.id) ? { ...u, hp: m.hp, energy: m.energy } : u; }));
        setFoes(cur => cur.map(f => { const m = foeById.get(f.id); return m ? { ...f, attackEnergy: m.attackEnergy, skillRuntime: m.skillRuntime } : f; }));
        setTreasureGuard(ev.treasureGuard); setAttackBoost(ev.attackBoost); setReviveLeftN(ev.left);
        setTreasures(cur => cur.map(x => revived.has(x.ownerId) ? { ...x, available: true } : x));
        setLog(`敗部復活：${ev.members.map(m => `${team.find(u => u.id === m.id)?.name ?? ''}以${m.weapon}（${m.func}）回復 ${m.hpAfter} 生命`).join('；')}。剩餘 ${ev.left} 次。`);
        cue('fusion');
        setRevivePlay(p => p && p.key === key ? { ...p, phase: 'rise' } : p);
      }, ev.delayMs);
      return () => window.clearTimeout(t);
    }
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => setRevivePlay(p => p && p.key === key ? null : p), reduce ? 400 : 1000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revivePlay?.key, revivePlay?.phase]);
  const [lossPresentationReady, setLossPresentationReady] = useState(false);
  useEffect(() => {
    setLossPresentationReady(false);
    if (cfg.id !== 'hard45' || over !== 'lose') return;
    let frame = 0;
    const inspect = () => {
      const allies = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-testid="match3-ally"]') ?? []);
      const settled = !document.hidden && !busy && allies.length > 0 && allies.every(ally => {
        const fill = ally.querySelector<HTMLElement>('[role="progressbar"] > span');
        return ally.dataset.hp === '0' && !!fill && parseFloat(getComputedStyle(fill).width) === 0 && parseFloat(getComputedStyle(ally).opacity) <= 0.45;
      });
      if (settled) setLossPresentationReady(true);
      else frame = requestAnimationFrame(inspect);
    };
    frame = requestAnimationFrame(inspect);
    return () => cancelAnimationFrame(frame);
  }, [cfg.id, over, busy]);
  // 結算畫面等最後的死亡特效播完（魔王等爆炸 done）才顯示；保底上限避免卡住（一般 6.5s、魔王 12s，從分出勝負起算，涵蓋 6 倍降速）。
  const deathPendingAny = deathPending.size > 0;
  const deathPendingBoss = knockouts.some(e => e.isFinalBoss && deathPending.has(e.id));
  useEffect(() => {
    if (!over) { setResultHoldExpired(false); return; }
    if (!deathPendingAny) return;
    const t = window.setTimeout(() => setResultHoldExpired(true), deathPendingBoss ? RESULT_HOLD_BOSS_MAX_MS : RESULT_HOLD_MAX_MS);
    return () => window.clearTimeout(t);
  }, [over, deathPendingAny, deathPendingBoss]);
  // GB-12：分出勝負後至少讓太極過渡轉 SETTLE_MIN_MS，再顯示結果（死亡特效較久時以特效為準，不額外加長）。
  const [settledFor, setSettledFor] = useState<string | null>(null);
  useEffect(() => {
    if (!over) { setSettledFor(null); return; }
    const t = window.setTimeout(() => setSettledFor(over), SETTLE_MIN_MS);
    return () => window.clearTimeout(t);
  }, [over]);
  const resultWaiting = !!over && ((deathPendingAny && !resultHoldExpired) || (cfg.id === 'hard45' && over === 'lose' && !lossPresentationReady) || settledFor !== over);
  /** 結算畫面真的出現了（分出勝負且死亡／爆炸特效播完或保底逾時）。在這之前版面一律凍結在分出勝負前一刻。 */
  const resultShown = !!over && !resultWaiting;
  const overRef = useRef(over); overRef.current = over;
  const remeasure = useRef<(() => void) | null>(null);
  const [scrollLocked, setScrollLocked] = useState(false);
  // 已拿掉 640px 限制：桌機 1280 也不掛工具列，行為與手機相同（自動連線／點卡發技／點清除）。
  const mobileActionless = true;
  const [linkLaunch, setLinkLaunch] = useState<{ source: 'button' | 'tap'; ids: string[]; key: number } | null>(null);
  const linkLaunchKey = useRef(0);
  const fireLinkWithRef = useRef<(ids: string[], source?: 'button' | 'tap') => Promise<boolean>>(async () => false);
  const compactReserve = useRef<{ chrome: number; wrapH: number; teamH: number; hold?: { g1: number; g2: number; below: number; teamH: number; vw: number; vh: number } } | null>(null);
  // 手機 B 版面已量到「棋盤以上」間距：最後一隻放大那一次 render 就直接凍結（React 屬性，與放大同一幀生效）。
  const holdTopReady = useRef(false);
  // 項目C：寬螢幕開局兩排敵方列高（同一批敵人在場時保留，見 measure）。
  const foeRowReserve = useRef<{ ids: string[]; h: number; vw: number; vh: number } | null>(null);
  // 米其林 11/14：分出勝負（擊倒最後一隻、魔王爆炸）時不再重算棋盤寬與放大卡空間，也不還原 --compact-board-width，
  // 版面凍結到結算畫面出現為止（1280 寶珠不再 57.7→73.14px、手機放大卡不再縮回一排）。下一局（over 清空）再恢復量測。
  useLayoutEffect(() => {
    if (!rigEnabled || help) { setScrollLocked(false); return; }
    const element = root.current; if (!element) return;
    let raf: number | null = null;
    const viewport = window.visualViewport;
    const previousCompactWidth = element.style.getPropertyValue('--compact-board-width');
    const measure = () => {
      raf = null;
      if (overRef.current) return;
      let rect = element.getBoundingClientRect(); const top = viewport?.offsetTop ?? 0;
      // 敵方列平常的高度：放大成最後一隻／魔王大卡時沿用同一列高（大卡向上借標題下方空白），棋盤與我方列不被往下推。
      const foesRow = element.querySelector<HTMLElement>('[data-testid="match3-enemies"]');
      const foeRowBox = foesRow && !foesRow.hasAttribute('data-guardian-duel') ? foesRow.getBoundingClientRect().height : 0;
      if (foesRow && foeRowBox > 0) {
        const foeRowHeight = Math.round(foeRowBox * 100) / 100 + 'px';
        if (element.style.getPropertyValue('--foe-row-h') !== foeRowHeight) element.style.setProperty('--foe-row-h', foeRowHeight);
        // 大卡向上最多借到標題列下緣（留 2px），不壓到「第 N 關」與按鈕。
        const head = element.querySelector<HTMLElement>('header');
        const roomUp = head ? Math.max(0, Math.floor(foesRow.getBoundingClientRect().top - head.getBoundingClientRect().bottom - 2)) + 'px' : '';
        if (roomUp && element.style.getPropertyValue('--foe-room-up') !== roomUp) element.style.setProperty('--foe-room-up', roomUp);
      }
      // 項目C（業主 12-01）：寬螢幕（≥1000）擊倒一隻後敵方由兩排收成一排，棋盤會上移 62px、珠子 51→54（CLS≈0.02）。
      // 記住開局兩排陣形的列高（--foe-row-reserve，CSS 當 min-height），同一批敵人還在場就保留這段高度：棋盤、珠徑不動。
      // 換關（敵人 id 不再是同一批）、決戰大卡、橫向分欄一律不套用，照 main 原本行為。
      // 項目6（業主 12-01）：手機與平板（<1000）同樣套用——390 擊倒後兩排收一排，棋盤上移 88px、珠子 47.28→51.14（CLS≈0.19）；保留開局列高後珠徑不變。
      if (foesRow) {
        const ids = Array.from(foesRow.querySelectorAll<HTMLElement>('[data-testid="match3-enemy"]')).map(e => e.getAttribute('data-id') || '');
        const wide = element.getAttribute('data-landscape-play') !== 'true'; // R8: 決戰／最後一隻也保留開局列高，避免取消 reserve 造成棋盤微跳
        // 視窗尺寸改變（轉向、調整視窗）就放掉舊值重新量，避免 min-height 把舊的較高列高一直鎖住。
        if (foeRowReserve.current && (foeRowReserve.current.vw !== window.innerWidth || foeRowReserve.current.vh !== window.innerHeight)) { foeRowReserve.current = null; element.style.removeProperty('--foe-row-reserve'); }
        const formationBox = foesRow.getBoundingClientRect().height;
        // R8：只在尚未記錄時寫入開局列高，不要在 4→1 隻改格時覆寫變矮，導致棋盤上移。
        if (wide && !foeRowReserve.current && foesRow.getAttribute('data-formation') === 'back3-front2' && formationBox > 0) foeRowReserve.current = { ids, h: Math.round(formationBox * 100) / 100, vw: window.innerWidth, vh: window.innerHeight };
        const sameFoes = !!foeRowReserve.current && ids.length > 0 && ids.every(id => foeRowReserve.current!.ids.includes(id));
        if (!sameFoes) foeRowReserve.current = null;
        const keep = wide && sameFoes && foeRowReserve.current ? foeRowReserve.current.h + 'px' : '';
        if (element.style.getPropertyValue('--foe-row-reserve') !== keep) { if (keep) element.style.setProperty('--foe-row-reserve', keep); else element.style.removeProperty('--foe-row-reserve'); }
      }
      const height = viewport?.height ?? window.innerHeight;
      const boardElement = element.querySelector<HTMLElement>('[data-testid="match3-board"]');
      if (boardElement && cfg.id === 'hard45') boardElement.style.transform = '';
      if (boardElement && (cfg.id === 'hard45' || window.matchMedia('(max-width: 900px), (max-height: 960px)').matches)) {
        const box = boardElement.getBoundingClientRect(), style = getComputedStyle(boardElement), wrapStyle = getComputedStyle(element);
        const number = (v: string) => Number.parseFloat(v) || 0;
        const vertical = number(style.paddingTop) + number(style.paddingBottom) + number(style.borderTopWidth) + number(style.borderBottomWidth);
        const horizontal = number(style.paddingLeft) + number(style.paddingRight) + number(style.borderLeftWidth) + number(style.borderRightWidth);
        // 棋盤 width:min(100%, --compact-board-width) 的 100% 是外殼 content box；不可用外殼 border-box，否則算出來的寬會被 100% 卡掉、寶珠不會變大。
        const contentWidth = rect.width - number(wrapStyle.paddingLeft) - number(wrapStyle.paddingRight) - number(wrapStyle.borderLeftWidth) - number(wrapStyle.borderRightWidth);
        // 手機戰場外殼是 min-height:100dvh 的 flex column（見 Match3Board.module.css 檔尾），外殼高度會包含 flex 分配的多餘空白；
        // 這裡只扣「其他區塊本身的高度」，不扣那段空白，否則棋盤高度上限會每一幀縮一點。非 flex 時就是外殼高度，結果與原本相同。
        const flowHeight = (() => {
          if (!wrapStyle.display.includes('flex') && cfg.id !== 'hard45') return rect.height;
          let total = number(wrapStyle.paddingTop) + number(wrapStyle.paddingBottom) + number(wrapStyle.borderTopWidth) + number(wrapStyle.borderBottomWidth), count = 0;
          for (const child of Array.from(element.children)) {
            const childStyle = getComputedStyle(child);
            if (childStyle.display === 'none' || childStyle.position === 'absolute' || childStyle.position === 'fixed') continue;
            const flexibleTop = cfg.id === 'hard45' && window.innerWidth <= 640 && !!element.querySelector('[data-team-count]:not([data-team-count="1"]):not([data-last-ally="true"])') && (child.classList.contains(styles.foes) || child.classList.contains(styles.board) || child.classList.contains(styles.team));
            total += child.getBoundingClientRect().height + (flexibleTop ? 0 : number(childStyle.marginTop)) + number(childStyle.marginBottom); count += 1;
          }
          return total + Math.max(0, count - 1) * number(wrapStyle.rowGap);
        })();
        // 和最後一隻放大合併：liveChrome／wrapH 都用 flowHeight（不含 flex 空白），所以預算、底部留白在 B 版面下的算法與 block 版面一致；大卡可用的留白＝flex 分出去的那段。
        // 最後一隻放大不得吃掉或撐大寶珠：棋盤高度預算鎖定「雙方都還是多隻小卡」時的外殼。
        // 敵方大魔王（決戰／最後一隻）若先登場，外殼變矮，不可覆寫預算，否則 1280 寶珠會被撐大。
        // 我方大卡只使用原本隊伍列加上視窗底部留白。
        const teamEl = element.querySelector<HTMLElement>('[data-testid="match3-ally"]')?.parentElement ?? null;
        const foesEl = element.querySelector<HTMLElement>('[data-testid="match3-enemies"]');
        const lastAllyOn = teamEl?.getAttribute('data-last-ally') === 'true';
        const foeEnlarged = foesEl?.getAttribute('data-guardian-duel') === 'true' || foesEl?.getAttribute('data-last-foe') === 'true';
        let liveChrome = flowHeight - box.height;
        // Free-party card growth must not change the five-slot board budget.
        if (cfg.id === 'hard45' && teamEl && !lastAllyOn) {
          const ally = teamEl.querySelector<HTMLElement>('[data-testid="match3-ally"]');
          const art = ally?.querySelector<HTMLElement>('.' + styles.allyCard);
          if (ally && art) {
            const a = getComputedStyle(ally), t = getComputedStyle(teamEl);
            const baselineWidth = (teamEl.getBoundingClientRect().width - 4 * number(t.columnGap)) / 5;
            const inset = number(a.paddingLeft) + number(a.paddingRight) + number(a.borderLeftWidth) + number(a.borderRightWidth);
            const decoration = ally.getBoundingClientRect().height - art.getBoundingClientRect().height;
            const baselineHeight = Math.max(0, baselineWidth - inset) + decoration;
            liveChrome += baselineHeight - teamEl.getBoundingClientRect().height;
            const room = height - (flowHeight - teamEl.getBoundingClientRect().height) - 8;
            const lane = number(t.paddingTop) + number(t.paddingBottom);
            // Use the actual artwork ratio instead of reserving an empty square
            // above every landscape beast. All cards share the tallest ratio.
            const images = Array.from(teamEl.querySelectorAll<HTMLImageElement>('[data-testid="match3-ally"] img'));
            for (const image of images) if (!image.naturalWidth) image.addEventListener('load', schedule, { once: true });
            const ratios = images.filter(image => image.naturalWidth && image.naturalHeight).map(image => image.naturalWidth / image.naturalHeight);
            const count = Number(teamEl.getAttribute('data-team-count'));
            const ratio = count >= 2 && count <= 4 && ratios.length ? Math.min(...ratios) : 1;
            element.style.setProperty('--party-art-ratio', String(ratio));
            const cap = Math.max(44, Math.min(contentWidth, (room - decoration - lane) * ratio + inset));
            const capValue = Math.floor(cap) + 'px';
            if (element.style.getPropertyValue('--party-card-max') !== capValue) element.style.setProperty('--party-card-max', capValue);
          }
        }
        // 手機 flex 版面（B 版）：記住「多隻小卡」時棋盤以上的兩段間距與棋盤以下的空白。
        // 最後一隻放大時棋盤以上照原位凍結（棋盤、敵方列不位移，CLS≈0），大卡只吃棋盤以下的空白。
        // 每次「多隻小卡」的量測都更新間距（在棋盤寬度設定之後），放大那一刻棋盤停在前一刻的位置。
        if (teamEl && !lastAllyOn && !foeEnlarged) compactReserve.current = { chrome: liveChrome, wrapH: flowHeight, teamH: teamEl.getBoundingClientRect().height, hold: compactReserve.current?.hold };
        let chrome = (lastAllyOn || foeEnlarged) && compactReserve.current ? compactReserve.current.chrome : liveChrome;
        // GB-13：寬螢幕橫式（≥1000、寬高比 ≥5:4，例如 1280×800）也走左右分欄，與 CSS 同一條媒體查詢。
        const landscapePlay = window.matchMedia('(orientation: landscape) and (max-height: 540px), (orientation: landscape) and (min-width: 1000px) and (min-aspect-ratio: 5/4)').matches;
        element.setAttribute('data-landscape-play', landscapePlay ? 'true' : 'false');
        const liveRows = Math.max(1, (board?.length || cfg.rows));
        if (cfg.id === 'hard45' || cfg.id === 'hard45b') {
          const header = element.querySelector('header');
          const baselineCard = (contentWidth - 16) / 5 + 11;
          const measuredFoeHeight = number(element.style.getPropertyValue('--foe-row-h')) || foesEl?.getBoundingClientRect().height || 0;
          // Landscape enemy portraits use a compact strip; give the saved
          // height to the player's cards, never to a party-dependent board.
          const foeHeight = window.innerWidth >= 1000 ? Math.max(measuredFoeHeight, (contentWidth - 16) / 5 + 14) : measuredFoeHeight;
          if (landscapePlay) {
            // 橫向改為左右分欄：敵我在側欄，棋盤可用幾乎整段高度，珠子不再縮到無法連線。
            // GB-13：標題列只佔左側欄，棋盤欄用滿整段高度（只扣外殼上下內距與 1px 安全量）。
            chrome = number(wrapStyle.paddingTop) + number(wrapStyle.paddingBottom) + number(style.marginTop) + number(style.marginBottom);
          } else {
            // GB-13 空間比例：原本固定預留「44＋26＋3＋8」給能量列與寶器列，比實際多約 29px。改成實際的能量列（26）與寶器格高，
            // 棋盤只受寬度上限約束時就撐到外殼內寬（手機 360／390 單珠變大，棋盤底仍貼我方能量列）。
            // 用固定的 CSS 尺寸（能量列 26、寶器格 手機 34／≥641 為 44），不讀即時高度：最後一隻／決戰放大時預算不變，棋盤不跳。
            const coachLane = cfg.id === 'hard45' && window.innerWidth <= 900 && window.innerHeight >= window.innerWidth ? COACH_LANE_PX : 0;
            const reserveBelow = cfg.id === 'hard45' ? 26 + (window.innerWidth <= 640 ? 34 : 44) + 4 + number(style.marginBottom) + coachLane : 44 + 26 + 3 + 8 + number(style.marginBottom);
            chrome = (header?.getBoundingClientRect().height || 32) + foeHeight + baselineCard + reserveBelow + number(wrapStyle.paddingTop) + number(wrapStyle.paddingBottom) + 4 * number(wrapStyle.rowGap);
          }
        }
        const available = height - chrome - 1;
        // GB-13：分欄時棋盤可吃到 63.5% 寬，1280×800 改由高度決定（上下右三邊只留外殼內距）；844×390 本來就由高度決定，不受影響。
        const boardBudget = landscapePlay ? Math.max(160, contentWidth * 0.635) : contentWidth;
        // 直向敵方改為兩排後，改依實際列數算珠徑，避免把 8 列高度上限疊在加高的敵列上把棋盤縮小。珠徑仍受寬度上限約束，不會無故放大。
        const layoutRows = liveRows;
        const cell = Math.max(18, Math.min((boardBudget - horizontal - (cfg.cols - 1) * number(style.columnGap)) / cfg.cols, (available - vertical - (layoutRows - 1) * number(style.rowGap)) / layoutRows));
        const width = cell * cfg.cols + (cfg.cols - 1) * number(style.columnGap) + horizontal;
        const value = Math.round(width) + 'px';
        if (element.style.getPropertyValue('--compact-board-width') !== value) element.style.setProperty('--compact-board-width', value);
        if (teamEl && !lastAllyOn && !foeEnlarged && compactReserve.current) {
          // 棋盤寬度設定之後才量（getBoundingClientRect 會拿到這一幀最終版面），否則第一幀量到的是舊棋盤尺寸，間距偏大。
          const box2 = boardElement.getBoundingClientRect();
          let hold: { g1: number; g2: number; below: number; teamH: number; vw: number; vh: number } | undefined;
          const headEl = element.querySelector<HTMLElement>('header'), treasEl = element.querySelector<HTMLElement>('[data-testid="orb-treasures"]');
          if (wrapStyle.display.includes('flex') && headEl && foesEl && treasEl) {
            const hb = headEl.getBoundingClientRect(), fb = foesEl.getBoundingClientRect(), tb = teamEl.getBoundingClientRect(), rb = treasEl.getBoundingClientRect(), trs = getComputedStyle(treasEl);
            const boardBottomOuter = box2.bottom + number(style.marginBottom);
            // 量到的是「兩區塊外框之間」的距離，含 flex gap 與上一塊的 margin-bottom；換成 margin-top 時要扣掉，否則凍結那一幀會多推一個 gap。
            const rg = number(wrapStyle.rowGap), hs = getComputedStyle(headEl), fs = getComputedStyle(foesEl), ts = getComputedStyle(teamEl);
            hold = { g1: Math.max(0, fb.top - hb.bottom - number(hs.marginBottom) - rg), g2: Math.max(0, box2.top - fb.bottom - number(fs.marginBottom) - rg), below: Math.max(0, rb.top - number(trs.marginTop) - boardBottomOuter - tb.height - 2 * rg - number(ts.marginTop) - number(ts.marginBottom)), teamH: tb.height + (cfg.id === 'hard45' ? rb.height : 0), vw: window.innerWidth, vh: height };
          }
          compactReserve.current.hold = hold;
          holdTopReady.current = !!hold;
          if (hold) {
            const g1 = `${Math.round(hold.g1 * 100) / 100}px`, g2 = `${Math.round(hold.g2 * 100) / 100}px`;
            if (element.style.getPropertyValue('--hold-g1') !== g1) element.style.setProperty('--hold-g1', g1);
            if (element.style.getPropertyValue('--hold-g2') !== g2) element.style.setProperty('--hold-g2', g2);
            // 預先算好最保守的大卡寬（所有在場我方卡圖中最直的比例）：放大那一幀就不會超出，之後量到實際卡圖只會一樣或更大。
            const leftoverPre = hold.teamH + hold.below - 8;
            const ratios = Array.from(teamEl.querySelectorAll<HTMLImageElement>('[data-testid="match3-ally"] img')).map(i => i.naturalWidth > 0 && i.naturalHeight > 0 ? i.naturalWidth / i.naturalHeight : 1);
            const rMin = ratios.length ? Math.min(...ratios) : 1;
            const firstCard = teamEl.querySelector<HTMLElement>('[data-testid="match3-ally"]');
            const cardStyle = firstCard ? getComputedStyle(firstCard) : null;
            const cardInset = cfg.id === 'hard45' && cardStyle ? number(cardStyle.paddingLeft) + number(cardStyle.paddingRight) + number(cardStyle.borderLeftWidth) + number(cardStyle.borderRightWidth) : 0;
            const preWidth = cfg.id === 'hard45' && window.innerWidth <= 640 ? contentWidth - (height <= 650 ? 176 : 136) : contentWidth * 0.72;
            const pre = Math.max(0, Math.min(preWidth, 290, leftoverPre > 19 ? Math.max(0, leftoverPre - 19 - cardInset) * rMin + cardInset : 0));
            const preVal = `${Math.round(pre * 100) / 100}px`;
            if (element.style.getPropertyValue('--last-ally-max') !== preVal) element.style.setProperty('--last-ally-max', preVal);
            // 比例也一併預設成最直的那張：大卡登場第一幀高度＝寬÷比例，剛好落在預算內，不會先撐高一幀再縮回。
            const preRatio = String(Math.round(rMin * 1000) / 1000);
            if (element.style.getPropertyValue('--last-ally-art-ratio') !== preRatio) element.style.setProperty('--last-ally-art-ratio', preRatio);
          }
        }
        if (lastAllyOn && teamEl) {
          const reserve = compactReserve.current;
          const hold = wrapStyle.display.includes('flex') ? reserve?.hold : undefined;
          // 凍結棋盤以上時，大卡可用高度＝原隊伍列＋棋盤以下的空白（留 8px 與棋盤分開）；其餘情況照原本算法。
          const leftover = cfg.id === 'hard45' && window.innerWidth > 640
            ? Math.max(0, top + height - boardElement.getBoundingClientRect().bottom - 16)
            : reserve ? (hold ? hold.teamH + hold.below - 8 : reserve.teamH + Math.max(0, height - reserve.wrapH)) : 0;
          const live = Array.from(teamEl.querySelectorAll<HTMLElement>('[data-testid="match3-ally"]')).find(a => Number(a.getAttribute('data-hp')) > 0);
          const img = live?.querySelector('img');
          if (img && !img.naturalWidth) img.addEventListener('load', schedule, { once: true });
          const ratio = img && img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
          const weaponReserve = 0;
          const cardStyle = live ? getComputedStyle(live) : null;
          const cardInset = cfg.id === 'hard45' && cardStyle ? number(cardStyle.paddingLeft) + number(cardStyle.paddingRight) + number(cardStyle.borderLeftWidth) + number(cardStyle.borderRightWidth) : 0;
          // The cap is a border-box width; only the artwork scales with its
          // aspect ratio. Scaling the fixed inset makes late image loads move
          // the card's top edge and, through the preview offset, the board.
          const maxByHeight = leftover > 19 + weaponReserve ? Math.max(0, leftover - 19 - weaponReserve - cardInset) * ratio + cardInset : 0;
          const sideDock = cfg.id === 'hard45' && window.innerWidth <= 640;
          const cap = Math.max(0, Math.min(sideDock ? contentWidth - (height <= 650 ? 176 : 136) : contentWidth * 0.72, 290, maxByHeight));
          const maxVal = `${Math.round(cap * 100) / 100}px`;
          const ratioVal = String(Math.round(ratio * 1000) / 1000);
          if (element.style.getPropertyValue('--last-ally-max') !== maxVal) element.style.setProperty('--last-ally-max', maxVal);
          if (element.style.getPropertyValue('--last-ally-art-ratio') !== ratioVal) element.style.setProperty('--last-ally-art-ratio', ratioVal);
        } else if (!holdTopReady.current) {
          element.style.removeProperty('--last-ally-max');
          element.style.removeProperty('--last-ally-art-ratio');
        }
        if (lastAllyOn && teamEl && cfg.id === 'hard45') {
          const tb=teamEl.getBoundingClientRect(), eb=element.getBoundingClientRect();
          const dockHeight=Math.max(tb.height, height<=650 ? 92 : 140);
          // 短螢幕不可為了塞入武器而向上壓住棋盤；空間不足時由外層保留捲動。
          const boardBottom=boardElement.getBoundingClientRect().bottom;
          const dockTop=Math.max(boardBottom+8, Math.min(tb.top, top+height-dockHeight-8));
          element.style.setProperty('--last-team-top', (dockTop-eb.top)+'px');
          element.style.setProperty('--last-team-height', dockHeight+'px');
        }
        // Preview: move only the board into the spare space above the attack controls.
        if (cfg.id === 'hard45' && teamEl) {
          const bounds = boardElement.getBoundingClientRect();
          const controls = Array.from(element.querySelectorAll<HTMLElement>('.' + styles.manualEnergyOrb))
            .filter(control => control.getClientRects().length > 0);
          const cards = Array.from(teamEl.querySelectorAll<HTMLElement>('[data-testid="match3-ally"]'));
          // Keep the same reserved hit lane even while energy orbs are hidden.
          const reservedTop = lastAllyOn ? teamEl.getBoundingClientRect().top : Math.min(...cards.map(card => card.getBoundingClientRect().top)) - 24;
          const nextTop = Math.min(reservedTop, ...controls.map(control => control.getBoundingClientRect().top));
          const cardExtra = Math.max(0, Math.min(48, teamEl.getBoundingClientRect().top - bounds.bottom + 48 - number(style.marginBottom) - 8));
          // 2026-12-04 直向手機：不再把棋盤往下推 58px（那段會在阿修羅卡與棋盤之間留下空隙，也讓棋盤預算少 36px）；橫向／桌面照舊。
          const portraitPhone = !landscapePlay && window.innerWidth <= 640;
          const drop = portraitPhone ? 0 : Math.max(0, Math.min(60, nextTop - bounds.bottom - 2));
          boardElement.style.transform = drop ? `translateY(${Math.floor(drop)}px)` : '';
          element.style.setProperty('--board-preview-drop', `${portraitPhone ? 0 : Math.floor(cardExtra)}px`);
        }
        rect = element.getBoundingClientRect();
      } else element.style.removeProperty('--compact-board-width');
      const dockControls = Array.from(element.parentElement?.querySelectorAll<HTMLElement>('[data-testid="campaign-load-error"]') ?? []);
      const hasExtraControls = dockControls.some(control => control.getClientRects().length > 0);
      const weapons = element.querySelector<HTMLElement>('[data-testid="orb-treasures"]');
      const weaponsFit = !weapons || weapons.getBoundingClientRect().bottom <= top + height + 1;
      const fits = !hasExtraControls && weaponsFit && Math.abs((viewport?.scale ?? 1) - 1) < .01 && rect.height <= height + 1 && rect.top >= top - 1 && rect.bottom <= top + height + 1;
      // R6：以本體按鈕的排版盒（不含溢出）量到棋盤視覺邊，讓阿修羅卡底／右側與棋盤相接且不相交。溢出不撐高敵方列，避免回饋迴圈。
      const asuraEl = element.querySelector<HTMLElement>('[data-testid="match3-enemy"][data-asura-body="true"]');
      const boardJoin = element.querySelector<HTMLElement>('[data-testid="match3-board"]');
      const foesJoin = element.querySelector<HTMLElement>('[data-testid="match3-enemies"]');
      if (asuraEl && boardJoin && foesJoin) {
        const ab = asuraEl.getBoundingClientRect();
        const bb = boardJoin.getBoundingClientRect();
        // GB-13：取到 1/64px（瀏覽器排版單位）向下取整，延伸後只會貼齊、不會因四捨五入多出半像素壓進棋盤。
        const gapY = `${Math.max(0, Math.floor((bb.top - ab.bottom) * 64) / 64)}px`;
        const gapX = `${Math.max(0, Math.floor((bb.left - ab.right) * 64) / 64)}px`;
        if (foesJoin.style.getPropertyValue('--asura-board-gap') !== gapY) foesJoin.style.setProperty('--asura-board-gap', gapY);
        if (foesJoin.style.getPropertyValue('--asura-board-gap-x') !== gapX) foesJoin.style.setProperty('--asura-board-gap-x', gapX);
      }
      setScrollLocked(fits);
    };
    const schedule = () => { if (raf === null) raf = requestAnimationFrame(measure); };
    remeasure.current = schedule;
    const observer = new ResizeObserver(schedule); observer.observe(element); if (element.parentElement) observer.observe(element.parentElement);
    // 手機 flex 版面的間距會隨敵方列、隊伍列（卡圖載入後）長高而改變，外殼高度卻不變；一併觀察這些區塊，凍結用的間距才是最新的一幀。
    for (const sel of ['header', '[data-testid="match3-enemies"]', '[data-testid="match3-board"]', '[data-testid="orb-treasures"]']) { const child = element.querySelector(sel); if (child) observer.observe(child); }
    { const team = element.querySelector('[data-testid="match3-ally"]')?.parentElement; if (team) observer.observe(team); }
    window.addEventListener('resize', schedule); window.addEventListener('scroll', schedule, { passive: true });
    viewport?.addEventListener('resize', schedule); viewport?.addEventListener('scroll', schedule);
    measure();
    return () => {
      observer.disconnect(); if (raf !== null) cancelAnimationFrame(raf); remeasure.current = null;
      if (previousCompactWidth) element.style.setProperty('--compact-board-width', previousCompactWidth); else element.style.removeProperty('--compact-board-width');
      element.style.removeProperty('--last-ally-max');
      element.style.removeProperty('--last-ally-art-ratio');
      element.style.removeProperty('--hold-g1'); element.style.removeProperty('--hold-g2'); holdTopReady.current = false;
      window.removeEventListener('resize', schedule); window.removeEventListener('scroll', schedule);
      viewport?.removeEventListener('resize', schedule); viewport?.removeEventListener('scroll', schedule);
    };
  }, [rigEnabled, help, cfg.rows, cfg.cols, board.length, mobileActionless]);
  useLayoutEffect(() => { if (!over) remeasure.current?.(); }, [over]);
  const enemyReady = (index: number) => foeAvailable(foes, index, rigEnabled ? stage.wins + 1 : 0);
  const bossId = foes[4]?.id;
  const bossKoActive = !!bossId && (deathHold.has(bossId) || knockouts.some(e => e.foeId === bossId && deathPending.has(e.id)));
  const [bossFxHold, setBossFxHold] = useState(false);
  useEffect(() => { if (bossKoActive) setBossFxHold(true); }, [bossKoActive]);
  // Host 在 onDone 同一拍就 settle／finish，若立刻放開 deathHold，done 當幀會卸下大圖。這裡看到 done／error 後再撐 280ms（不改爆炸範圍或裁切）。
  useEffect(() => {
    if (!bossFxHold) return;
    let releaseTimer: number | undefined;
    const tryRelease = () => {
      const st = document.querySelector('[data-testid="boss-death-fx"]')?.getAttribute('data-state');
      if (st === 'done' || st === 'error') {
        if (releaseTimer === undefined) releaseTimer = window.setTimeout(() => setBossFxHold(false), 280);
      }
    };
    const mo = new MutationObserver(tryRelease);
    mo.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
    tryRelease();
    const failsafe = window.setTimeout(() => setBossFxHold(false), 15000);
    return () => { mo.disconnect(); if (releaseTimer !== undefined) window.clearTimeout(releaseTimer); window.clearTimeout(failsafe); };
  }, [bossFxHold]);
  const bossDeathHeld = !!bossId && (deathHold.has(bossId) || knockouts.some(e => e.foeId === bossId && deathPending.has(e.id)) || bossFxHold);
  // 決戰版面撐到 boss-death-fx 的 done（或 Host 保底逾時）：HP 歸零時若仍在 deathHold／deathPending／bossFxHold，不退回小卡，避免爆炸錨點 .foeArt 改尺寸。
  const guardianDuelReady = rigEnabled && stage.wins >= 7 && foes.length === 5 && (foes[4].hp > 0 || bossDeathHeld) && getCard(foes[4].id)?.form === 'GUARDIAN' && foes.slice(0, 4).every(f => f.hp <= 0);
  const [duelSettled, setDuelSettled] = useState(false);
  const [retiredFoes, setRetiredFoes] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    if (!busy) setRetiredFoes(new Set(foes.filter(f => f.hp <= 0 && !deathHold.has(f.id) && !knockouts.some(e => e.foeId === f.id && deathPending.has(e.id)) && !(bossId && f.id === bossId && bossFxHold)).map(f => f.id)));
  }, [foes, busy, deathHold, deathPending, knockouts, bossId, bossFxHold]);
  useEffect(() => {
    if (!guardianDuelReady) setDuelSettled(false);
    else if (!busy) setDuelSettled(true);
  }, [guardianDuelReady, busy]);
  // Keep the defeated escort target and counter coordinates until this action
  // has finished. Later guardian actions retain the settled duel layout.
  const guardianDuelLive = guardianDuelReady && duelSettled;
  // 業主 2026-11-11：敵方只剩最後一隻時，放大成魔王般的大卡片對戰（沿用四象決戰排版；大圖仍只給守護獸）。
  const lastFoeReady = rigEnabled && foes.length > 1 && !over && foes.filter(f => f.hp > 0).length === 1 && !guardianDuelReady;
  const [lastFoeSettled, setLastFoeSettled] = useState(false);
  useEffect(() => {
    if (!lastFoeReady) setLastFoeSettled(false);
    else if (!busy) setLastFoeSettled(true);
  }, [lastFoeReady, busy]);
  // 已倒下但死亡演出還沒播完的敵卡：等它退場後才放大最後一隻，避免「空卡框＋最後一隻」上下疊成兩張大卡、整個版面跳兩次（1280 時我方隊伍被擠出畫面）。
  const foeExiting = foes.some(f => f.hp <= 0 && !retiredFoes.has(f.id));
  const lastFoeBig = lastFoeReady && lastFoeSettled && !foeExiting;
  // 業主 2026-11-11（手機實測回報）：我方只剩最後一隻神獸時，同樣放大成魔王般的大卡片（與敵方對稱）。
  const lastAllyReady = rigEnabled && team.length >= 1 && !over && team.filter(u => u.hp > 0).length === 1;
  const [lastAllySettled, setLastAllySettled] = useState(false);
  useEffect(() => {
    if (!lastAllyReady) setLastAllySettled(false);
    else if (!busy) setLastAllySettled(true);
  }, [lastAllyReady, busy]);
  const lastAllyLive = lastAllyReady && lastAllySettled;
  // 開戰第一幀：等版面定案（單隻主角的放大版面、側邊武器列量測完成）且敵我卡圖載入（最多 1.5 s）才顯示，
  // 避免先出現空卡框、棋盤與武器列再跳位（手機 390 CLS≈0.30）。只影響顯示時機，不改任何戰鬥數值或流程。
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (revealed || (lastAllyReady && !lastAllySettled)) return;
    let cancelled = false, raf1 = 0, raf2 = 0;
    const images = Array.from(root.current?.querySelectorAll<HTMLImageElement>('[data-testid="match3-enemy"] img, [data-testid="match3-ally"] img') ?? []);
    const loaded = (image: HTMLImageElement) => image.complete ? Promise.resolve() : new Promise<void>(done => { image.addEventListener('load', () => done(), { once: true }); image.addEventListener('error', () => done(), { once: true }); });
    const cap = new Promise<void>(done => window.setTimeout(done, 1500));
    void Promise.race([Promise.all(images.map(loaded)), cap]).then(() => {
      if (cancelled) return;
      raf1 = requestAnimationFrame(() => { raf2 = requestAnimationFrame(() => { if (!cancelled) setRevealed(true); }); });
    });
    return () => { cancelled = true; cancelAnimationFrame(raf1); cancelAnimationFrame(raf2); };
  }, [revealed, lastAllyReady, lastAllySettled]);
  // 米其林 11/14：分出勝負那一刻（擊倒最後一隻、魔王開始爆炸）沿用前一刻的放大狀態與留在場上的卡，撐到下一局；
  // 不因 !over 讓我方放大卡縮回一排、敵方大卡退回小卡或從列中消失（版面位移 ≤2px）。
  const liveLayout = useRef<HeldBattleLayout>({ guardianDuel: false, lastFoe: false, lastAlly: false, lastAllyId: null, foeIds: [] });
  const heldLayout = useRef<HeldBattleLayout | null>(null);
  if (!over && !reviveHold) {
    heldLayout.current = null;
    liveLayout.current = { guardianDuel: guardianDuelLive, lastFoe: lastFoeBig, lastAlly: lastAllyLive, lastAllyId: lastAllyLive ? team.find(u => u.hp > 0)?.id ?? null : null, foeIds: foes.filter(f => !(f.hp <= 0 && retiredFoes.has(f.id))).map(f => f.id) };
  } else heldLayout.current ??= liveLayout.current;
  const held = over || reviveHold ? heldLayout.current : null;
  const liveMatchesHeld = !!heldLayout.current && heldLayout.current.lastAlly === lastAllyLive && heldLayout.current.guardianDuel === guardianDuelLive && heldLayout.current.lastFoe === lastFoeBig;
  useEffect(() => {
    if (!reviveHold || revivePlay) return;
    if (liveMatchesHeld) { setReviveHold(false); return; }
    const t = window.setTimeout(() => setReviveHold(false), 4000);
    return () => window.clearTimeout(t);
  }, [reviveHold, revivePlay, liveMatchesHeld]);
  const guardianDuel = held ? held.guardianDuel : guardianDuelLive;
  const lastFoeShown = held ? held.lastFoe : lastFoeBig;
  const bigFoe = guardianDuel || lastFoeShown;
  const lastAllyBig = held ? held.lastAlly : lastAllyLive;
  const foeIsHidden = (f: { id: string; hp: number }) => !!(rigEnabled && f.hp <= 0 && retiredFoes.has(f.id) && !held?.foeIds.includes(f.id));
  const visibleFoeCount = foes.filter((f) => !foeIsHidden(f)).length;
  const asuraSeatVisible = !!foes[4] && !foeIsHidden(foes[4]);
  // R8：阿修羅本體在 1–5 隻時都維持專格（決戰／最後一隻 settled 後改掛同一套 data-asura-body 大卡，避免 1 隻空窗縮成小卡）。
  const foeFormation = !bigFoe && !lastFoeShown && asuraSeatVisible && visibleFoeCount >= 1;
  const smallFoeSlotByIndex: Record<number, string> = {};
  if (foeFormation) {
    let slot = 1;
    foes.forEach((f, i) => {
      if (i === 4 || foeIsHidden(f)) return;
      smallFoeSlotByIndex[i] = String(slot++);
    });
  }
  const teamFormation = !lastAllyBig && team.length === 5;
  const duelRig = guardianDuel ? rigFor(foes[4].id) : null;
  const duelArt = duelRig ? rigFrameUrl(duelRig, duelRig.frames.some(frame => frame.id === 'land-crouch') ? 'land-crouch' : 'run-reach') : null;
  const ti = availableFoeTarget(foes, target, rigEnabled ? stage.wins + 1 : 0);
  viewRef.current = { board, magic, wins, ti, moves, attackBoost, treasureGuard, chosen, rule };
  // 阿修羅死亡 v3 預熱：戰鬥中只對「鎖定目標」與 HP≤30% 的一般敵人先建引擎並 prewarm()（最終魔王走 v3 魔王分支，不在此列）；Host 同時最多 5 個。
  const deathBossRule = isFinalBoss ?? reservedGuardianBossRule(rigEnabled ? stage.wins + 1 : 0);
  const deathWarmAll = over ? [] : foes.flatMap((f, i) => f.hp > 0 && (i === ti || f.hp <= f.maxHp * 0.3) && !deathBossRule(f, i, foes) ? [{ foeId: f.id, foeIndex: i }] : []);
  deathWarmAllRef.current = deathWarmAll;
  const deathWarm = deathWarmTargets(deathWarmAll, { deathPending: deathPending.size > 0, warmFreeze, resume: warmResume, hold: warmHeld.current });
  /** 一般版卡圖明確給：與畫面上同一張（rig 模式＝Match3TargetArt 的 src，非 rig＝background-image 的 thumbnail）。 */
  const deathBossPresent = foes.some((f, i) => deathBossRule(f, i, foes));
  /** 殿後魔王登場（護衛全倒、魔王仍在）：交給 Host 呼叫 v4 預熱。 */
  const deathBossIdx = foes.findIndex((f, i) => deathBossRule(f, i, foes));
  const deathBossOnStage = !over && deathBossIdx >= 0 && foes[deathBossIdx].hp > 0 && foes.every((f, i) => i === deathBossIdx || f.hp <= 0) ? { foeId: foes[deathBossIdx].id, foeIndex: deathBossIdx } : null;
  const deathSrc = (id: string) => { const f = foes.find(x => x.id === id); return f ? (rigEnabled && guardianDuel && duelArt && id === foes[4]?.id ? duelArt : f.thumbnail) : undefined; };
  const leads = leadIds(team, rule === 'tap-lead' ? chosen : {});

  const saveVictory = useCallback(async () => {
    if (!campaignEnabled || !init.owner || savingRewardRef.current) return;
    savingRewardRef.current = true; setSavingReward(true);
    try {
      campaignMatchId.current ??= init.guestBattleId ? 'guest-win:'+init.guestBattleId : init.sharedBattleId ? 'orb-win:'+init.sharedBattleId : window.crypto.randomUUID?.() ?? `orb-${window.crypto.getRandomValues(new Uint32Array(4)).join('-')}`;
      const result = await settleWin(init.owner, campaignMatchId.current, wins);
      setCampaignSettlement(result);
    } catch {
      setCampaignSettlement({ ok: false, saved: false, profile: null, error: '獎勵尚未保存，請重試。' });
    } finally { savingRewardRef.current = false; setSavingReward(false); }
  }, [campaignEnabled, init.owner, wins]);
  const campaignAwaiting = campaignEnabled && over === 'win' && !campaignSettlement?.saved;
  const wonCard = campaignSettlement?.saved && campaignSettlement.reward ? playableCards().find(c => c.id === campaignSettlement.reward!.cardId) : undefined;
  const wonSkill = wonCard ? getSkill(wonCard.skills[0]) : undefined;
  // #U 認輸／重選：只送「認輸」意圖，伺服端把我方生命歸零並走原本的戰敗結算（不給獎勵、不復活、不換盤）。
  const forfeitReady = (cfg.id === 'hard45' || cfg.id === 'hard45b') && !!(init.guestBattleToken || init.sharedBattleToken);
  const [forfeitAsk, setForfeitAsk] = useState<null | 'forfeit' | 'repick'>(null);
  const [forfeitBusy, setForfeitBusy] = useState(false);
  // 業主 12-01（B 方案 2）：「已出手」＝伺服端戰局版本 > 0（伺服器回傳的版本，非前端旗標）。我的卡片／重選／認輸共用同一個確認框。
  const [leaveActed, setLeaveActed] = useState(false);
  const actedNow = () => orbHasActed(init.sharedBattleToken ? sharedVersion.current : guestState.current.version);
  const openLeaveAsk = (kind: 'forfeit' | 'repick') => { setLeaveActed(actedNow()); setForfeitAsk(kind); };
  const nearDeathTeam = team.length > 0 && team.some(u => u.hp > 0) && team.every(u => u.hp <= 0 || u.hp <= Math.max(1, Math.ceil(u.maxHp * 0.1)));
  const hopeless = forfeitReady && over === null && reviveLeftN <= 0 && nearDeathTeam;
  const forfeitBarFor = (place: 'head' | 'board') => (forfeitReady && over === null && <div className={styles.forfeitBar} data-place={place} data-testid="match3-forfeit-bar" data-hopeless={hopeless ? 'true' : undefined} data-ask={forfeitAsk ?? undefined}>
          {forfeitAsk === null ? <>
            <button type="button" className={styles.forfeitBtn} data-testid="match3-forfeit" disabled={busy || forfeitBusy} onClick={() => openLeaveAsk('forfeit')} aria-label="認輸"><BattleHudIcon name="forfeit" /></button>
            {onRepick && <button type="button" className={styles.forfeitBtn} data-testid="match3-forfeit-repick" disabled={busy || forfeitBusy} onClick={() => openLeaveAsk('repick')} aria-label="重選"><BattleHudIcon name="repick" /></button>}
          </> : <>
            <span className={styles.forfeitAsk} role="status" aria-label={`${forfeitAsk === 'repick' ? '離開並重選？' : '確定認輸？'}${leaveActed ? '將記一敗' : '尚未出手，不記敗'}`}><BattleHudIcon name={forfeitAsk === 'repick' ? 'repick' : 'forfeit'} /></span>
            <span className={styles.leaveNote} data-testid="match3-leave-note" data-acted={leaveActed ? 'true' : 'false'} aria-hidden="true">{leaveActed ? '將記一敗' : '尚未出手，不記敗'}</span>
            <button type="button" className={`${styles.forfeitBtn} ${styles.forfeitYes}`} data-testid="match3-forfeit-confirm" disabled={forfeitBusy} onClick={() => void sendForfeit(forfeitAsk)} aria-label={forfeitAsk === 'repick' ? '確定重選' : '確定認輸'}><BattleHudIcon name="ok" /></button>
            <button type="button" className={styles.forfeitBtn} data-testid="match3-forfeit-cancel" disabled={forfeitBusy} onClick={() => setForfeitAsk(null)} aria-label="取消"><BattleHudIcon name="cancel" /></button>
          </>}
        </div>);
  const sendForfeit = async (kind: 'forfeit' | 'repick') => {
    if (forfeitBusy || busy || over !== null) return;
    // 出手前：不送認輸，走原本的「放開戰局」（共同卡庫＝RELEASE，親友＝直接回選卡），不記敗。按下時再以伺服端版本確認一次。
    if (!actedNow() && onRepick) { setForfeitAsk(null); onRepick(); return; }
    setForfeitBusy(true);
    try {
      const snapshot = viewRef.current;
      const r = await postOrbTurn(JSON.stringify({ guestBattleToken:guestState.current.token, sharedBattleToken:init.sharedBattleToken, sharedVersion:sharedVersion.current, board:snapshot.board,magic:snapshot.magic,path:[],team:syncedTeam.current,foes:syncedFoes.current,mode:cfg.id,wins:snapshot.wins,target:Math.max(0, syncedFoes.current.findIndex(f => f.hp > 0)),seed:init.seed,move:snapshot.moves,chosen:snapshot.chosen,rule:snapshot.rule,attackBoost:snapshot.attackBoost,treasureGuard:snapshot.treasureGuard,action:'forfeit' }), {'Content-Type':'application/json',...(init.sharedBattleToken?sharedWalletHeaders():{})}, new AbortController().signal);
      if (!r.ok) throw new Error('暫時無法認輸，請重試。');
      const result: { team: Unit[]; foes: typeof foes; outcome?: OrbOutcome; sharedVersion?: number } = await r.json();
      requireOutcome(result);
      if (result.outcome !== 'lose') throw new Error('暫時無法確認認輸結果，請重試。');
      acceptGuestResult(result);
      if (init.sharedBattleToken && typeof result.sharedVersion === 'number') sharedVersion.current = result.sharedVersion;
      syncedTeam.current = result.team; syncedFoes.current = result.foes;
      setForfeitAsk(null); setTeam(result.team); setFoes(result.foes); setConfirmedOutcome('lose');
      if (kind === 'repick') onRepick?.();
    } catch (e) {
      setForfeitAsk(null); setLog(e instanceof Error ? e.message : '暫時無法認輸，請重試。');
    } finally { setForfeitBusy(false); }
  };

  useEffect(() => {
    if (!rigEnabled || !over || treasurePractice) return;
    if (campaignEnabled) { if (over === 'win') void saveVictory(); return; }
    setProgressSaveFailed(!saveMatch3Progress(init.owner, nextProgressionWins(wins, over === 'win')));
  }, [over, wins, rigEnabled, init.owner, campaignEnabled, saveVictory]);

  const restart = useCallback(() => {
    audio.current?.stop();
    if (treasurePractice) { window.location.reload(); return; }
    if (campaignEnabled) { if (!campaignAwaiting) onCampaignContinue?.(); return; }
    setConfirmedOutcome(null); setRevivePlay(null); setReviveHold(false); setReviveLeftN(REVIVE_CAP); setDropScore(DROP_SCORE_IDLE); creditPending.current = 0; if (creditTimer.current) { clearTimeout(creditTimer.current); creditTimer.current = null; }
    setFalling(new Map()); setFlash(new Set()); setDrop(new Set()); setEmptyCells(new Set()); setRewards(new Set());
    setKnockouts([]); setDeathHold(new Set()); setDeathPending(new Set()); setResultHoldExpired(false); setWarmFreeze(null); setWarmResume(true); warmHeld.current = null; deathDelay.current.clear();
    fireGen.current += 1; battleGen.current += 1; turnRequest.current?.abort(); turnRequest.current = null; boardTurn.current = false;
    setTreasureFlights([]); impactSettle.current.clear(); treasureVisualsRef.current = 0; setTreasureVisuals(0); setBusy(false);
    keluUnlockAt.current = 0; keluCombo.current = emptyKeluCombo(); pendingCounts.current.clear(); setPendingTreasure(null);
    setStrike(null); setAttackCaption(null); setShieldBurst(null); setFusionBurst(null); setGuardianFx(null); fusionState.current = GUARDIAN_FUSION_START; setGuardActive(false); setCounterFoes(new Set()); setCounterVisuals([]); setHitTeam(new Set()); setSkillVisuals([]);
    const rng = rngRef.current; const nextWins = rigEnabled ? nextProgressionWins(wins, over === 'win') : 0; setWins(nextWins); const n = pickLineup(rng, teamIds, cfg, nextWins); const b = generateDragBoard(rng, cfg.rows, cfg.cols, cfg.diagonal, rigEnabled ? progressionStage(nextWins).minChain : 3);
    showSkillEvents(n.playerSkillEvents ?? []);
    setTeam(n.team); setFoes(n.enemies); setTarget(0); setBoard(b); setMagic(emptyMagic(b)); setMoves(0); setTotalDmg(0); setLastDmg(0); setBanner(null);
    setTreasureGuard(1); battleId.current = ''; setAttackBoost(1); setSupportText(''); setShieldGoals([]); setLink([]); setLinkMode(false); setCoachSettled(false); setCoachNudge(false); setLog('新的一局。' + (cfg.diagonal ? DIAG_TIP : '按住寶珠拖過相鄰同色珠（≥3）放開攻擊'));
  }, [teamIds, cfg, wins, over, rigEnabled, campaignEnabled, campaignAwaiting, onCampaignContinue]);

  /** 困難版先完成我方攻擊，再由一張存活敵卡輪替反擊。 */
  const showSkillEvents = (events: OrbSkillEvent[]) => {
    if (!rigEnabled || !events.length) return;
    const key = ++skillVisualKey.current;
    setSkillVisuals(events); later(() => { if (skillVisualKey.current === key) setSkillVisuals([]); }, 900);
  };
  useEffect(() => { if (rigEnabled) showSkillEvents(init.playerSkillEvents ?? []); }, [init]);
  /** 補珠還在播時，咬合命中後先把後端已判定的反擊秀出來；解鎖仍等盤面落定。 */
  const previewHardCounter = (prepared: ReturnType<typeof resolveOrbTurn>, shieldGuard = false) => {
    if (!rigEnabled || counterPreviewAt.current) return;
    const t = prepared.beforeCounter.team;
    const f = prepared.beforeCounter.foes;
    const cp = prepared.counter;
    const counterHits = cp.hits.filter(h => !h.blocked);
    showSkillEvents(cp.skillEvents);
    setGuardActive(shieldGuard && counterHits.length > 0);
    if (counterHits.length) {
      setAttackCaption({ side: 'enemy', text: counterHits.map(h => `${cp.foes.find(foe => foe.id === h.enemyId)?.name ?? '暫時無法取得'} → ${t.find(u => u.id === h.targetId)?.name ?? '暫時無法取得'} −${h.actualDamage}｜生命 ${h.hpBefore} → ${h.hpAfter}`).join('；') });
      if (root.current) requestAnimationFrame(() => {
        const host = root.current; if (!host) return;
        const bounds = host.getBoundingClientRect();
        const enemies = Array.from(host.querySelectorAll<HTMLElement>('[data-testid="match3-enemy"]'));
        const allies = Array.from(host.querySelectorAll<HTMLElement>('[data-testid="match3-ally"]'));
        setCounterVisuals(counterHits.flatMap(h => {
          const source = cp.foes.find(foe => foe.id === h.enemyId);
          const from = enemies.find(e => e.dataset.id === h.enemyId)?.getBoundingClientRect();
          const to = allies.find(a => a.dataset.id === h.targetId)?.getBoundingClientRect();
          return source && from && to ? [{ ...h, element: source.element, x1: from.left + from.width / 2 - bounds.left, y1: from.top + from.height / 2 - bounds.top, x2: to.left + to.width / 2 - bounds.left, y2: to.top + to.height / 2 - bounds.top }] : [];
        }));
      });
      setCounterFoes(new Set(counterHits.map(h => h.enemy)));
      setHitTeam(new Set(counterHits.map(h => h.targetId)));
      showBanner(shieldGuard ? `${prepared.shield?.name ?? '防禦合體'}：本輪防護生效` : '敵方反擊', 'counter');
      cue(shieldGuard ? 'guard' : 'counter');
      later(() => { setCounterFoes(new Set()); setHitTeam(new Set()); setGuardActive(false); setCounterVisuals([]); }, MATCH3_COUNTER_HOLD_MS);
    }
    queueKnockouts(f, cp.foes, battleId.current + ':counter:' + moves, 'server-counter', 0);
    if (prepared.comebackText) setSupportText(text => text.includes(prepared.comebackText) ? text : [text, prepared.comebackText].filter(Boolean).join('；'));
    setTeam(cp.team); setFoes(cp.foes); setConfirmedOutcome(prepared.outcome);
    counterPreviewAt.current = performance.now();
  };
  const endStep = (inputTeam: Unit[], f: Foe[], msg: string, attack = true, forceCounter = false, shieldGuard = false, validAction = true, prepared?: ReturnType<typeof resolveOrbTurn>) => {
    const ended = !prepared && rigEnabled && validAction ? runPlayerTurnSkills(inputTeam, f, 'ON_TURN_END', stage.wins + 1, `${init.seed}:${moves}:end`, availableFoeTarget(f, ti, stage.wins + 1)) : null;
    if (ended) { f = ended.foes; showSkillEvents(ended.skillEvents); if (ended.actualDamage > 0) setTotalDmg(s => s === null ? null : s + ended.actualDamage); }
    const t = prepared ? prepared.beforeCounter.team : rigEnabled && validAction ? endPlayerSkillTurn(ended?.team ?? inputTeam) : inputTeam;
    const cp = prepared?.counter ?? (rigEnabled && !attack && !forceCounter ? { team: t, foes: f, hits: [], skillEvents: [] } : counterPhase(t, f, cfg.counterEvery, rigEnabled && !stage.simultaneous ? moves : undefined, rigEnabled && shieldGuard, rigEnabled ? stage.wins + 1 : undefined, rigEnabled ? { turnId: `${init.seed}:${moves}` } : undefined));
    const applyCounter = () => {
      const previewed = counterPreviewAt.current > 0;
      const counterHits = cp.hits.filter(h => !h.blocked);
      if (!previewed) {
        showSkillEvents(cp.skillEvents);
        setGuardActive(shieldGuard && counterHits.length > 0);
        if (counterHits.length) {
          setAttackCaption({ side: 'enemy', text: counterHits.map(h => `${cp.foes.find(f => f.id === h.enemyId)?.name ?? '暫時無法取得'} → ${t.find(u => u.id === h.targetId)?.name ?? '暫時無法取得'} −${h.actualDamage}｜生命 ${h.hpBefore} → ${h.hpAfter}`).join('；') });
          // 版面讀取排到下一幀開頭（版面已乾淨），不在狀態更新中途強制同步重排。
          if (rigEnabled && root.current) requestAnimationFrame(() => {
            const host = root.current; if (!host) return;
            const bounds = host.getBoundingClientRect();
            const enemies = Array.from(host.querySelectorAll<HTMLElement>('[data-testid="match3-enemy"]'));
            const allies = Array.from(host.querySelectorAll<HTMLElement>('[data-testid="match3-ally"]'));
            setCounterVisuals(counterHits.flatMap(h => {
              const source = cp.foes.find(f => f.id === h.enemyId);
              const from = enemies.find(e => e.dataset.id === h.enemyId)?.getBoundingClientRect();
              const to = allies.find(a => a.dataset.id === h.targetId)?.getBoundingClientRect();
              return source && from && to ? [{ ...h, element: source.element, x1: from.left + from.width / 2 - bounds.left, y1: from.top + from.height / 2 - bounds.top, x2: to.left + to.width / 2 - bounds.left, y2: to.top + to.height / 2 - bounds.top }] : [];
            }));
          });
          setCounterFoes(new Set(counterHits.map(h => h.enemy)));
          setHitTeam(new Set(counterHits.map(h => h.targetId)));
          showBanner(shieldGuard ? `${prepared?.shield?.name ?? '防禦合體'}：本輪防護生效` : '敵方反擊', 'counter');
          if (rigEnabled) cue(shieldGuard ? 'guard' : 'counter'); else sound(160);
          later(() => { setCounterFoes(new Set()); setHitTeam(new Set()); setGuardActive(false); setCounterVisuals([]); }, MATCH3_COUNTER_HOLD_MS);
        }
        // 伺服端反擊階段（prepared.counter）若造成敵方倒下（例如反傷），同樣排入擊倒事件；瀏覽器自算的 counterPhase 不排。
        if (prepared) queueKnockouts(f, cp.foes, battleId.current + ':counter:' + moves, 'server-counter', 0);
        if (prepared?.comebackText) setSupportText(text => text.includes(prepared.comebackText) ? text : [text, prepared.comebackText].filter(Boolean).join("；"));
      }
      setTeam(cp.team); setFoes(cp.foes); if (prepared) setConfirmedOutcome(prepared.outcome); setLog(msg);
      if (rigEnabled) {
        const held = previewed ? performance.now() - counterPreviewAt.current : 0;
        const remain = cp.hits.length ? Math.max(0, MATCH3_COUNTER_HOLD_MS - held) : 0;
        later(() => { setBusy(false); counterPreviewAt.current = 0; }, remain);
      }
    };
    if (rigEnabled) {
      setBusy(true); if (!counterPreviewAt.current) { setTeam(t); setFoes(f); }
      // 敵方反擊從「咬合命中」之後馬上接，不必等整段撲殺演完。
      // 若補珠期間已先起手／已預告反擊，只補足可讀停留，再交還操作；勝負與傷害仍只看後端。
      const impactWait = attack ? (hadRig.current ? RIG_IMPACT_MS + MATCH3_IMPACT_BUFFER_MS : prepared ? MATCH3_PLAIN_ATTACK_HOLD_MS : 240) : 0;
      const already = earlyStrikeAt.current ? performance.now() - earlyStrikeAt.current : 0;
      later(applyCounter, Math.max(0, impactWait - already));
    } else applyCounter();
  };

  const bumpTreasureVisuals = (delta: number) => {
    treasureVisualsRef.current = Math.max(0, treasureVisualsRef.current + delta);
    setTreasureVisuals(treasureVisualsRef.current);
    if (treasureVisualsRef.current <= 0) setBusy(false);
    else setBusy(true);
  };
  const useTreasure = (element: BeastElement, variant: number) => {
    const kelu = isKeluWeapon(element, variant);
    const pressedAt = performance.now();
    const slot = treasures.find(x => x.element === element && x.variant === variant);
    const modeAllowed = !!(treasurePractice || (init.owner && campaignEnabled));
    if (!canAcceptTreasurePress({
      over: !!over, hasTarget: ti >= 0, modeAllowed, boardActionLocked: boardTurn.current,
      isKelu: kelu, now: pressedAt, keluUnlockAt: keluUnlockAt.current,
      count: slot?.count ?? 0, available: !!slot?.available,
    })) return;
    // 點下即回饋：蓄力音與按鈕亮起不等伺服端往返；傷害、庫存與飛行動畫仍只吃伺服端結果。
    // 斷風輪另外在送出前先起飛（意圖動畫），傷害仍等伺服端確認後才套用。一般寶器可在動畫尚未結束時再按，請求依序排隊。
    cue('charge');
    const pendingKey = element + ':' + variant;
    pendingCounts.current.set(pendingKey, (pendingCounts.current.get(pendingKey) ?? 0) + 1);
    setPendingTreasure(pendingKey);
    catalogRevision.current++;
    const localRev = catalogRevision.current;
    const gen = fireGen.current;
    const bgen = battleGen.current;
    setTreasures(cur => decrementTreasureCatalog(cur, element, variant));
    battleId.current ||= crypto.randomUUID();
    const actionId = battleId.current + ':treasure:' + (++treasureAction.current);
    const stepped = kelu ? advanceKeluCombo(keluCombo.current, pressedAt) : null;
    if (stepped) keluCombo.current = stepped.state;
    const timing = stepped?.timing ?? null;
    if (kelu && timing) keluUnlockAt.current = pressedAt + timing.clearAt;
    bumpTreasureVisuals(1);
    setLastHealing([]);
    if (kelu && timing && root.current) {
      const bounds = root.current.getBoundingClientRect();
      const sourceEl = root.current.querySelector('[data-treasure="'+element+'"][data-variant="'+variant+'"]');
      const targetEl = root.current.querySelector('[data-testid="match3-enemy"][data-id="'+(syncedFoes.current[ti]?.id ?? foes[ti]?.id ?? '')+'"]') ?? root.current.querySelector('[data-testid="match3-enemy"]');
      if (sourceEl && targetEl) {
        const source = sourceEl.getBoundingClientRect();
        const target = targetEl.getBoundingClientRect();
        const ownerId = slot?.ownerId ?? '';
        const intent: TreasureFlight = {
          effect: { id: actionId, element, variant, role: 'pierce', tier: 5, ownerId, name: '斷風輪', targetId: (syncedFoes.current[ti]?.id ?? foes[ti]?.id ?? ''), damage: 0, shieldBroken: 0, hits: [], healing: [], signature: { element, key: 'pierce', hits: [] }, signatureDamage: 0, energyBefore: 0, energyAfter: 0, description: '斷風輪' },
          x1: source.left+source.width/2-bounds.left, y1: source.top+source.height/2-bounds.top,
          x2: target.left+target.width/2-bounds.left, y2: target.top+target.height/2-bounds.top,
          chain: timing.chain, intent: true, flightMs: timing.flightMs,
        };
        setTreasureFlights(cur => upsertTreasureFlight(cur, intent));
      }
    }
    const restoreCount = () => setTreasures(cur => cur.map(x => x.element === element && x.variant === variant ? { ...x, count: x.count + 1 } : x));
    const run = async () => {
      if (gen !== fireGen.current) { restoreCount(); bumpTreasureVisuals(-1); return; }
      const controller = new AbortController();
      turnRequest.current = controller;
      const timeout = window.setTimeout(() => controller.abort(), 15000);
      try {
        const snapshot = viewRef.current;
        const liveFoes = syncedFoes.current;
        const liveTeam = syncedTeam.current;
        let target = snapshot.ti;
        if (!liveFoes[target] || liveFoes[target].hp <= 0) target = liveFoes.findIndex(f => f.hp > 0);
        if (target < 0) throw new Error('目前不能使用寶器');
        const result = await treasureTransaction(async book => {
          const r = await postOrbTurn(JSON.stringify({ guestBattleToken:guestState.current.token, sharedBattleToken:init.sharedBattleToken, sharedVersion:sharedVersion.current, board:snapshot.board,magic:snapshot.magic,path:[],team:liveTeam,foes:liveFoes,mode:cfg.id,wins:snapshot.wins,target,seed:init.seed,move:snapshot.moves,chosen:snapshot.chosen,rule:snapshot.rule,attackBoost:snapshot.attackBoost,treasureGuard:snapshot.treasureGuard,treasures:init.sharedBattleToken?undefined:book,action:'treasure',treasureElement:element,treasureVariant:variant,actionId }), {'Content-Type':'application/json',...(init.sharedBattleToken?sharedWalletHeaders():{})}, controller.signal);
          if (!r.ok) throw new Error('暫時無法使用寶器，請重試。');
          const result: TreasureUse & {sharedVersion?:number} = await r.json();
          requireOutcome(result);
          if (controller.signal.aborted) throw new Error('請求已中止');
          acceptGuestResult(result);
          return { book:result.book, result };
        });
        if (controller.signal.aborted) throw new Error('請求已中止');
        if (gen !== fireGen.current) throw new Error('請求已中止');
        if(init.sharedBattleToken){sharedVersion.current=(result as TreasureUse & {sharedVersion:number}).sharedVersion;onTurnAccepted?.();}
        syncedFoes.current = result.foes;
        syncedTeam.current = result.team;
        if (catalogRevision.current === localRev) setTreasures(result.catalog);
        const bounds = root.current!.getBoundingClientRect();
        const sourceEl = root.current!.querySelector('[data-treasure="'+element+'"][data-variant="'+variant+'"]');
        const source = (sourceEl ?? root.current)!.getBoundingClientRect();
        const targetNode = root.current!.querySelector('[data-testid="match3-enemy"][data-id="'+result.effect.targetId+'"]') ?? root.current!.querySelector('[data-testid="match3-enemy"]');
        const targetBox = (targetNode ?? root.current)!.getBoundingClientRect();
        const extra = (result.effect.signature?.hits ?? []).map(h => { const n = root.current!.querySelector('[data-testid="match3-enemy"][data-id="'+h.targetId+'"]'); const b = (n ?? targetNode ?? root.current)!.getBoundingClientRect(); return { x: b.left+b.width/2-bounds.left, y: b.top+b.height/2-bounds.top, damage: h.damage, shattered: h.shieldShattered }; });
        // r9：伺服端（訪客／試玩）會把 effect.id 改寫成 guest:…；動畫一律用本機 actionId 當鍵，命中結算、斷風輪補傷害、清除動畫才對得上同一發。
        const confirmed: TreasureFlight = {effect:{...result.effect,id:actionId},x1:source.left+source.width/2-bounds.left,y1:source.top+source.height/2-bounds.top,x2:targetBox.left+targetBox.width/2-bounds.left,y2:targetBox.top+targetBox.height/2-bounds.top, chain: timing?.chain, intent: false, flightMs: timing?.flightMs, extra};
        // 斷風輪若已先起飛，只補上傷害數字、不重開動畫，避免接上伺服端結果時重播造成卡頓。
        setTreasureFlights(cur => upsertTreasureFlight(cur, confirmed));
        const elapsed = performance.now() - pressedAt;
        const damageDelay = timing ? Math.max(0, timing.damageAt - elapsed) : TREASURE_IMPACT_FALLBACK_MS;
        const clearDelay = timing ? Math.max(0, timing.clearAt - elapsed) : TREASURE_CLEAR_MS;
        impactSettle.current.set(actionId, () => {
          if (bgen !== battleGen.current) return;
          (window as unknown as { __m3TreasureLog?: unknown[] }).__m3TreasureLog?.push({ id: actionId, t: performance.now(), damage: result.effect.damage, targetId: result.effect.targetId });
          // 四神合體動畫進行中不震（避免 220ms 震動覆寫它的 animation）。
          if (!draggingNow.current && !document.querySelector(`[data-testid="match3-enemies"].${styles.fourBeastUnion}`)) setHitShake(n => n + 1);
          queueKnockouts(liveFoes, result.foes, actionId, 'server-treasure', 0); setTeam(result.team); setFoes(result.foes); setConfirmedOutcome(result.outcome); setTreasureGuard(result.guardScale); setLastDmg(result.effect.damage); setTotalDmg(d=>d===null?null:d+result.effect.damage); setLog(result.effect.description); setSupportText([result.effect.description,result.comebackText].filter(Boolean).join('；')); cue('impact');
        });
        // 一般寶器：等 TreasureAnimation 的命中回呼（飛行體抵達那一幀）；這裡只是分頁背景化時的保底。斷風輪沿用 timing.damageAt。
        later(() => fireTreasureImpact(actionId), damageDelay);
        later(() => {
          if (bgen !== battleGen.current) return;
          setTreasureFlights(cur => removeTreasureFlight(cur, actionId)); bumpTreasureVisuals(-1);
        }, clearDelay);
      } catch (e) {
        fireGen.current += 1;
        if (kelu) { keluCombo.current = emptyKeluCombo(); keluUnlockAt.current = 0; }
        setTreasureFlights(cur => removeTreasureFlight(cur, actionId));
        restoreCount();
        bumpTreasureVisuals(-1);
        if (init.sharedBattleToken) onRecover();
        else setLog(e instanceof Error ? e.message : '寶器未保存，請重試。');
      } finally {
        window.clearTimeout(timeout);
        const left = (pendingCounts.current.get(pendingKey) ?? 1) - 1;
        if (left <= 0) pendingCounts.current.delete(pendingKey);
        else pendingCounts.current.set(pendingKey, left);
        setPendingTreasure(cur => left <= 0 && cur === pendingKey ? null : cur);
        if (turnRequest.current === controller) turnRequest.current = null;
      }
    };
    treasureQueue.current = treasureQueue.current.then(run, run);
  };

  const release = async (path: Cell[]) => {
    // 單指輕點一顆珠不是連線：不送回合、不換敵方反擊；改跳出拖曳說明，避免新手以為盤面不能玩。
    if (busy || turnRequest.current || over || ti < 0) return;
    if (path.length < 2) { if (rigEnabled && path.length === 1) showCoachNudge(); return; }
    if (rigEnabled && path.length >= 3) setCoachSettled(true);
    const controller = new AbortController(); turnRequest.current = controller; boardTurn.current = true; setBusy(true); setLastHealing([]); earlyStrikeAt.current = 0; counterPreviewAt.current = 0;
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    setSubmittedPath(path); setAwaitingTurn(true);
    let prediction: ReturnType<typeof predictOrbBoard> | undefined;
    let predictedPlayback: Promise<void> | undefined;
    let predictionController: AbortController | undefined;
    let predictionAccepted = false;
    const resetPrediction = () => {
      setMatchFrame(null); setFlash(new Set()); setFalling(new Map()); setEmptyCells(new Set()); setRewards(new Set());
      setFusionBurst(null); setShieldBurst(null); setBoard(board); setMagic(magic);
    };
    // 先算預演（純運算、幾毫秒），讓請求能帶著「我演的長這樣」的指紋交給後端裁判；動畫另在請求送出後才開演。
    const computePrediction = () => {
      if (!rigEnabled || prediction) return;
      prediction = predictOrbBoard(board, magic, path, (init.seed + moves * 2654435761) >>> 0, cfg.diagonal, stage.minChain, cfg.id === 'hard45' && init.resumeInput?.longLinkVersion === 1);
    };
    const startPrediction = () => {
      if (!rigEnabled || predictedPlayback) return;
      computePrediction();
      if (!prediction || !prediction.result.valid) return;
      const preview = prediction;
      const fusion = preview.result.shieldFusion || !!preview.result.shieldConversion;
      const shield = preview.result.magicTriggered.some(t => t.chain === 1 && t.power >= 7);
      const timing = refillPresentation(preview.replay, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      predictionController = new AbortController();
      const signal = predictionController.signal;
      const paused = new Set<Animation>();
      controller.signal.addEventListener('abort', () => predictionController?.abort(), { once: true });
      refillRun.current?.abort(); refillRun.current = predictionController;
      if (fusion) setFusionBurst(path.map(p => board[p.r][p.c]));
      else if (shield) setShieldBurst(preview.result.element);
      cue(fusion ? 'fusion' : shield ? 'shield' : 'clear');
      predictedPlayback = runRefillPlayback(timing.frames, {
        signal, initialDelayMs: fusion ? FUSION_DISPLAY_MS : shield ? 900 : 0,
        commit: (phase, i) => new Promise<void>(resolve => {
          refillCommit.current = resolve;
          const frame = preview.replay[i];
          setFlash(new Set()); setFalling(new Map()); setRewards(new Set());
          if (phase === 'match') {
            setBoard(frame.boardBefore); setMagic(frame.magicBefore); setMatchFrame(frame);
            setEmptyCells(new Set(frame.emptyBefore.map(p => k(p.r, p.c))));
          } else if (phase === 'clear') {
            setMatchFrame(null); setFusionBurst(null); setShieldBurst(null);
            setBoard(frame.boardBefore); setMagic(frame.magicBefore); setClearMs(timing.frames[i].clearMs);
            setFlash(new Set((frame.clearedCells ?? frame.groups.flatMap(g => g.cells)).map(p => k(p.r, p.c))));
            setEmptyCells(new Set(frame.emptyBefore.map(p => k(p.r, p.c))));
          } else {
            setBoard(frame.boardAfter); setMagic(frame.magicAfter);
            setEmptyCells(new Set((frame.emptyCells ?? []).map(p => k(p.r, p.c))));
            setRewards(new Set((frame.rewards ?? []).map(p => k(p.r, p.c))));
            setFalling(new Map(timing.frames[i].motions.map(m => [k(m.r, m.c), m])));
          }
          setRefillEpoch(epoch => epoch + 1);
        }),
        pause: hidden => {
          if (hidden) for (const animation of drag.ref.current?.getAnimations({ subtree: true }) ?? []) {
            if (animation.playState === 'running') { paused.add(animation); animation.pause(); }
          } else {
            for (const animation of paused) if (animation.playState === 'paused') animation.play();
            paused.clear();
          }
        },
        complete: () => {},
      }).catch(error => { if (error?.name !== 'AbortError') throw error; }).finally(() => {
        for (const animation of paused) if (animation.playState === 'paused') animation.play();
        paused.clear();
      });
      // Attach immediately: a failed renderer must not create an unhandled rejection while the network is pending.
      void predictedPlayback.catch(() => predictionController?.abort());
    };
    let prepared: ReturnType<typeof resolveOrbTurn>;
    const dropGate: { started: boolean; done: boolean; onDone: (() => void) | null } = { started: false, done: false, onDone: null };
    try {
      battleId.current ||= crypto.randomUUID();
      const request = async (book?: TreasureBook) => {
        const live = team.filter(u => u.hp > 0);
        const card = live.length === 1 ? Array.from(root.current?.querySelectorAll<HTMLElement>('[data-testid="match3-ally"]') ?? []).find(c => c.dataset.id === live[0].id) : undefined;
        const field = card?.parentElement?.getBoundingClientRect();
        const singleCatchWidth = card && field?.width ? Math.min(720, Math.max(72, card.getBoundingClientRect().width / field.width * 1000)) : undefined;
        let claim: string | undefined;
        try { computePrediction(); if (prediction?.result.valid) claim = replayDigest(prediction.replay); } catch { prediction = undefined; }
        const pendingResponse = postOrbTurn(JSON.stringify({ claim, guestBattleToken:guestState.current.token, sharedBattleToken:init.sharedBattleToken, sharedVersion:sharedVersion.current, singleCatchWidth, board, magic, path, team, foes, mode:cfg.id, wins, target:ti, seed:(init.seed + moves * 2654435761) >>> 0, move:moves, chosen, rule, attackBoost, treasureGuard, treasures:init.sharedBattleToken?undefined:book, actionId:battleId.current + ':turn:' + moves }), {'Content-Type':'application/json',...(init.sharedBattleToken?sharedWalletHeaders():{})}, controller.signal);
        try { startPrediction(); } catch { predictionController?.abort(); prediction = undefined; resetPrediction(); }
        const response = await pendingResponse;
        if (!response.ok) { const failure = await response.json().catch(() => null) as { code?: unknown } | null; throw Object.assign(new Error('turn unavailable'), { status: response.status, orbCode: typeof failure?.code === 'string' ? failure.code : undefined }); }
        const result: ReturnType<typeof resolveOrbTurn> = await response.json();
        requireOutcome(result);
        if (controller.signal.aborted) throw new Error('aborted');
        acceptGuestResult(result);
        return { book:result.treasure.book, result };
      };
      prepared = (campaignEnabled && init.owner) || treasurePractice ? await treasureTransaction(request) : (await request()).result;
      window.clearTimeout(timeout);
      if (controller.signal.aborted) return;
      // #S：伺服器結果一到就開始掉珠（不等預演補珠播完）；結算仍等補珠與掉珠都結束（見 trySettle）。
      { const boss = (prepared as { bossRevive?: { revived: { id: string; hp: number }[] } }).bossRevive; if (boss?.revived.length) showBanner(`魔王復甦！${boss.revived.map(r => foes.find(f => f.id === r.id)?.name ?? '').join('、')}以 30% 生命重返戰場`, 'skill'); }
      if (prepared.res.valid && prepared.treasure.drops?.length) {
        const early = prepared.treasure;
        dropGate.started = true; finishOrbDrops.current = () => { dropGate.done = true; dropGate.onDone?.(); };
        setOrbDrops(early);
        { const total = early.tally?.total ?? null; setDropScore(sc => ({ chainTotal: total, chainCredited: 0, battleBase: saturatingAdd(sc.battleBase, sc.chainCredited).value, chainKey: sc.chainKey + 1 })); }
      }
      // 前端不自己判對錯：留不留預演動畫，只看後端裁判的判決（PASS 才留；FOUL／沒判決一律恢復原盤、改播後端版本）。
      const ruling = (prepared as { referee?: RefereeRuling }).referee;
      predictionAccepted = !!prediction && !!predictedPlayback && ruling?.verdict === 'PASS' && !predictionController?.signal.aborted;
      if (!predictionAccepted) predictionController?.abort();
      // 伺服器一確認就先播攻擊，與補珠重疊；咬合後先套用後端反擊結果。盤面落定才交還操作。
      if (rigEnabled && prepared.res.valid) {
        const actionTarget = prepared.target < 0 ? ti : prepared.target;
        const foe = foes[actionTarget];
        const actualDealt = prepared.damage + prepared.startDamage + prepared.endDamage;
        if (foe && actualDealt > 0) {
          showStrike(prepared.actualHits, foe, prepared.beforeCounter.foes[actionTarget], false, actualDealt, prepared.summon);
          earlyStrikeAt.current = performance.now();
        }
        const impactWait = actualDealt > 0 ? (hadRig.current ? RIG_IMPACT_MS + MATCH3_IMPACT_BUFFER_MS : MATCH3_PLAIN_ATTACK_HOLD_MS) : 0;
        later(() => { if (!controller.signal.aborted) previewHardCounter(prepared, prepared.guardScale < 1); }, impactWait);
      }
      try { await predictedPlayback; } catch { predictionAccepted = false; }
      if (controller.signal.aborted) return;
      if (refillRun.current === predictionController) refillRun.current = null;
      if (!predictionAccepted && prediction) resetPrediction();
    } catch (error) {
      predictionController?.abort(); await predictedPlayback?.catch(() => {});
      if (refillRun.current === predictionController) refillRun.current = null;
      resetPrediction();
      // 伺服器明確拒絕且未套用（盤面／版本都沒變）就地還原；只有版本過期、憑證或網路不明時才重新讀取存檔，避免同一盤面無限重掛。
      if (turnRequest.current === controller) { if(init.sharedBattleToken&&orbTurnNeedsResync(error))onRecover(); else { setBusy(false); setLog('暫時無法完成本回合，請重新連珠。'); } }
      return;
    } finally { window.clearTimeout(timeout); if (turnRequest.current === controller) { turnRequest.current = null; boardTurn.current = false; setAwaitingTurn(false); } }
    if(init.sharedBattleToken){sharedVersion.current=(prepared as typeof prepared & {sharedVersion:number}).sharedVersion;onTurnAccepted?.();}
    const { res } = prepared;
    setShieldGoals(prepared.shieldGoals);
    setTreasureGuard(prepared.nextTreasureGuard);
    const actionTeam = team, actionFoes = foes;
    const actionTarget = prepared.target < 0 ? ti : prepared.target;
    if (!res.valid) {
      setShake(new Set(path.map((p) => k(p.r, p.c)))); later(() => setShake(new Set()), 340);
      const why = path.length < 3 ? `只連了 ${path.length} 顆，至少要 3 顆同色相連才能消除。` : '這條路線不成立，再試一次。';
      // #R（業主 2026-11-30）：寶石捷連線的錯誤連線只安靜淡掉，不出錯誤文字；原因只留給讀屏（srOnly log）。
      setLog(why); if (!rigEnabled) { setShortMsg(why); later(() => setShortMsg(''), 1800); }
      // 無效路徑：伺服端仍結算回合起訖持續傷害（beforeCounter.foes），其擊倒同樣要播。
      if (rigEnabled && path.length > 0) queueKnockouts(actionFoes, prepared.beforeCounter.foes, battleId.current + ':turn:' + moves, 'server-turn-dot', 0);
      if (rigEnabled && path.length > 0) { setTotalDmg(s => s === null ? null : s + prepared.startDamage + prepared.endDamage); setMoves(m => m + 1); endStep(prepared.beforeCounter.team, prepared.beforeCounter.foes, why, false, true, false, true, prepared); }
      else setBusy(false);
      return;
    }
    const el = res.element;
    const foe = actionFoes[actionTarget];
    const hits = prepared.hits;
    { const ids = new Set(hits.filter((h) => h.amount > 0 && h.attackerId).map((h) => h.attackerId as string)); setAttacked(ids); later(() => setAttacked(new Set()), 900); }
    const events = prepared.events;
    const publish = (chain?: number) => { for (const ev of events) {
      if (chain !== undefined ? ev.type !== 'clear' || ev.chain !== chain : rigEnabled && ev.type === 'clear') continue;
      if (ev.type === 'clear') {
        const pub = { element: ev.element, count: ev.count, cascadeStep: ev.cascadeStep, eligible: ev.eligible, power: ev.power, target: foe.id, ...(ev.magic ? { magic: true, magicPower: ev.magicPower } : {}), ...(ev.skill5 ? { skill5: true } : {}) };
        appendMatch3Event(window.__match3Events ??= [], pub as Match3BusEvent);
      } else if (ev.type !== 'attack') appendMatch3Event(window.__match3Events ??= [], ev);
    } };
    if (!rigEnabled) publish();
    const dealt = hits.reduce((s, h) => s + h.amount, 0);
    setBusy(true); if (!rigEnabled) sound(520 + res.chainLength * 40);
    const displaySteps = rigEnabled ? prepared.replay : res.steps;
    const frames = displaySteps.map((st, i) => ({ before: i === 0 ? board : displaySteps[i - 1].boardAfter, mag: i === 0 ? magic : displaySteps[i - 1].magicAfter,
      cells: new Set((st.clearedCells ?? st.groups.flatMap(g => g.cells)).map(c => k(c.r, c.c))) }));
    const fusionEffect = res.shieldFusion || !!res.shieldConversion;
    const shieldDelay = rigEnabled && fusionEffect ? FUSION_CLEAR_AT_MS : rigEnabled && res.magicTriggered.some(t => t.chain === 1 && t.power >= 7) ? 900 : 0;
    if (rigEnabled && !predictionAccepted) cue(fusionEffect ? 'fusion' : shieldDelay ? 'shield' : dealt > 0 ? 'charge' : 'clear');
    if (shieldDelay && !predictionAccepted) {
      if (fusionEffect) setFusionBurst(path.map(p => board[p.r][p.c]));
      else setShieldBurst(el);
    }
    let settleAt = shieldDelay + frames.length * 300;
    const playback = rigEnabled ? refillPresentation(displaySteps, window.matchMedia('(prefers-reduced-motion: reduce)').matches) : null;
    if (!rigEnabled) frames.forEach((fr, i) => later(() => { setBoard(fr.before); setMagic(fr.mag); setFlash(fr.cells); }, shieldDelay + i * 300));
    const settle = () => {
      setTreasures(prepared.treasure.catalog);
      if (prepared.treasure.earned) showBanner((treasurePractice ? '試玩取得：' : '已保存：') + prepared.treasure.earned.name + ' ×1', 'info', false);
      setMatchFrame(null);
      if (rigEnabled) publish();
      setFlash(new Set()); setFalling(new Map()); setEmptyCells(new Set()); setRewards(new Set());
      if (!rigEnabled) { setDrop(changedCells(board, res.board)); later(() => setDrop(new Set()), 360); }
      setBoard(res.board); setMagic(res.magic); setBusy(false);
      const nf = prepared.beforeCounter.foes, nextTeam = prepared.beforeCounter.team, actualDealt = prepared.damage + prepared.startDamage + prepared.endDamage;
      const actualHits = prepared.actualHits;
      if (!rigEnabled) showOutgoing(actualHits, foe);
      showSkillEvents(prepared.skills);
      setAttackBoost(prepared.nextBoost);
      const healing = prepared.healingSummary.map(h => `${h.name} +${h.actual}`).join('、');
      setLastHealing(prepared.healingSummary);
      const enemyHealing = prepared.enemyHealingSummary.map(h => `${h.name} +${h.actual}`).join('、');
      setSupportText([prepared.comebackText, prepared.shield?.name, healing && `我方回復：${healing}`, enemyHealing && `敵方相生回復：${enemyHealing}`].filter(Boolean).join('；'));
      if (!earlyStrikeAt.current) showStrike(rigEnabled ? actualHits : hits, foe, nf[actionTarget], false, rigEnabled ? actualDealt : undefined, prepared.summon);
      // 伺服端回合已確認的擊倒；rig 攻擊時等咬合命中（RIG_IMPACT_MS）後才開播。連鎖在 settle（整段播放完）才結算，因此必在擊倒那段之後。
      queueKnockouts(actionFoes, nf, battleId.current + ':turn:' + moves, 'server-turn', hadRig.current ? RIG_IMPACT_MS : 0);
      if (prepared.summon) showBanner(`${prepared.summon.name}應召突襲！`, 'skill');
      if (actualDealt > 0) { setHitFoe(actionTarget); later(() => setHitFoe(null), 500); }
      setMoves((m) => m + 1); setLastDmg(actualDealt); setTotalDmg((s) => s === null ? null : s + actualDealt);
      const lbl = el ? MATCH3_ORB_LABEL[el] : '';
      let msg = `${res.chainLength} 格連珠、合計 ${rigEnabled ? res.effectiveLength : res.chainLength} 顆・連鎖 ${res.cascadeCount ?? res.steps.length}・本步傷害 ${actualDealt}`;
      if (res.shieldConversion) msg += `（同屬性盾牌合擊：其餘${lbl}寶珠轉為盾牌）`;
      else if (res.shieldFusion) msg += `（${prepared.shield?.name ?? '盾牌合體'}）`;
      else if (!res.attackAllowed) msg += res.steps.some(step => step.attackAllowed) ? `（掉落連鎖達到本關 ${stage.minChain} 顆攻擊門檻）` : `（本關至少連 ${stage.minChain} 顆才有攻擊，這次只消除補珠）`;
      else if (dealt === 0) msg += `（沒有可出手的${lbl}屬性主攻，可能已倒下或暫時受控）`;
      if (res.chainLength > NORMAL_POWER_CAP) msg += `（普通威力上限 ${NORMAL_POWER_CAP} 顆）`;
      if (res.skill5) showBanner(`五珠技！${lbl}屬性卡能量集滿`, 'skill', rigEnabled);
      if (res.magicSpawn) showBanner(`生成${lbl}魔法珠・威力 ${res.magicSpawn.power}`, 'magic', rigEnabled);
      else if (res.magicTriggered.length && !res.shieldFusion) showBanner('魔法珠引爆！能量集滿', 'skill', rigEnabled);
      if (res.magicSpawn) msg += `，生成魔法珠（威力 ${res.magicSpawn.power}）`;
      if (res.reshuffled) msg += '；沒有可攻擊連線，已整理普通寶珠；數字與盾牌保留';
      if (nf[actionTarget].hp <= 0) msg += `；${foe.name}倒下`;
      { const fusedText = noteGuardianFusion(actualHits, nextTeam, true); if (fusedText) msg += `；${fusedText}`; }
      endStep(nextTeam, nf, msg, actualDealt > 0, rigEnabled, prepared.guardScale < 1, true, prepared);
    };
    // #S：掉珠與補珠同時播放。結算與交還操作等盤面補珠落定；掉珠是附加回饋，不另鎖操作。
    const hasDrops = dropGate.started;
    let refillDone = false, settled = false;
    const trySettle = () => { if (refillDone && !settled) { settled = true; settle(); } };
    dropGate.onDone = () => { trySettle(); };
    // #I 一線清：伺服器判定整排／整欄 7 顆同色直線，沿線掃光一次（純畫面）。
    if (prepared.lineClear) { setLineSweep({ ...prepared.lineClear, key: Date.now() }); later(() => setLineSweep(null), 700); }
    const settleWithDrops = () => {
      refillDone = true;
      if (hasDrops) { setFusionBurst(null); setShieldBurst(null); setMatchFrame(null); }
      trySettle();
    };
    if (predictionAccepted) {
      for (const chain of new Set(prepared.replay.filter(frame => frame.matches.length).map(frame => frame.chain))) publish(chain);
      settleWithDrops();
    } else if (playback) {
      refillRun.current?.abort();
      const controller = new AbortController(); refillRun.current = controller;
      const paused = new Set<Animation>();
      void runRefillPlayback(playback.frames, {
        signal: controller.signal, initialDelayMs: fusionEffect ? FUSION_DISPLAY_MS : shieldDelay,
        intro: () => new Promise<void>(resolve => { refillCommit.current = resolve; setRefillEpoch(epoch => epoch + 1); }),
        commit: (phase, i) => new Promise<void>(resolve => {
          refillCommit.current = resolve;
          if (phase === 'match') {
            const frame = prepared.replay[i];
            setBoard(frame.boardBefore); setMagic(frame.magicBefore);
            setEmptyCells(new Set(frame.emptyBefore.map(p => k(p.r, p.c))));
            setFlash(new Set()); setFalling(new Map()); setRewards(new Set());
            setMatchFrame(frame); publish(frame.chain);
            setSupportText(frame.matches.map(group => group.description).join('；'));
          } else if (phase === 'clear') {
            setMatchFrame(null);
            if (res.reshuffled && i === res.steps.length) showBanner('沒有可攻擊連線，整理普通寶珠', 'info');
            if (i === 0) { setFusionBurst(null); setShieldBurst(null); if (fusionEffect) cue('clear'); }
            setFalling(new Map()); setRewards(new Set()); setClearMs(playback.frames[i].clearMs);
            setBoard(frames[i].before); setMagic(frames[i].mag); setFlash(frames[i].cells);
            setEmptyCells(new Set((i ? displaySteps[i - 1].emptyCells ?? [] : []).map(p => k(p.r, p.c))));
          } else {
            setFlash(new Set()); setBoard(displaySteps[i].boardAfter); setMagic(displaySteps[i].magicAfter);
            setEmptyCells(new Set((displaySteps[i].emptyCells ?? []).map(p => k(p.r, p.c))));
            setRewards(new Set((displaySteps[i].rewards ?? []).map(p => k(p.r, p.c))));
            setFalling(new Map(playback.frames[i].motions.map(motion => [k(motion.r, motion.c), motion])));
          }
          setRefillEpoch(epoch => epoch + 1);
        }),
        cues: i => {
          const fact = prepared.chainFacts.find(f=>f.chain===displaySteps[i]?.chain);
          if (fact && displaySteps[i]?.groups.length) setSupportText(`連鎖 ${fact.chain}：實際傷害 ${fact.damage}${fact.heals.length ? '；'+fact.heals.map(h=>`${team.find(u=>u.id===h.id)?.name ?? '隊友'}回復 ${h.actual}`).join('、') : ''}`);
          const motions = playback.frames[i].motions;
          const mergeAt = displaySteps[i].rewards?.length ? Math.max(0, ...motions.map(m => m.delayMs + m.durationMs)) : null;
          return [...refillLandingTimes(motions).filter(at => mergeAt === null || mergeAt - at >= 140).map(at => ({ at, kind: 'drop' as const })), ...(mergeAt === null ? [] : [{ at: mergeAt, kind: 'merge' as const }])];
        },
        // Native transform animations remain on the browser timeline; RAF only observes phase time.
        cue: kind => cue(kind),
        pause: hidden => {
          if (hidden) for (const animation of drag.ref.current?.closest('[data-mode]')?.getAnimations({ subtree: true }) ?? []) {
            if (animation.playState === 'running') { paused.add(animation); animation.pause(); }
          } else { for (const animation of paused) {
            const target = (animation.effect as KeyframeEffect | null)?.target;
            if (target instanceof Element && target.isConnected && animation.playState === 'paused') animation.play();
          } paused.clear(); }
        },
        complete: () => { if (refillRun.current === controller) refillRun.current = null; settleWithDrops(); },
      }).catch(error => { if (error?.name !== 'AbortError') console.error('[match3-refill]', error); }).finally(() => paused.clear());
    } else later(settleWithDrops, settleAt);
  };

  /** 點卡：連線模式＝加入／移出連線；否則設為優先（同屬性多張＝改當主攻）。手機無工具列：滿能量點寶珠或卡發能量技；已選再點一次取消；依序點兩張 ≥50 能量卡可手動發動連線。 */
  const tapAlly = (u: Unit) => {
    if (u.hp <= 0 || over || busy) return;
    if (link.includes(u.id)) {
      const next = link.filter((x) => x !== u.id);
      setLink(next);
      if (!next.length) setLinkMode(false);
      return;
    }
    if (linkMode) {
      if (rigEnabled && !fighterCanAct(u)) { setLog(`${u.name}目前受控，暫時無法攻擊。`); return; }
      if (u.energy < LINK_ENERGY_COST) { setLog(`${u.name}能量 ${u.energy}，連線需要 ${LINK_ENERGY_COST}。`); return; }
      setLink([...link, u.id]); setLog(`已連線 ${link.length + 1} 張（至少 ${LINK_MIN_CARDS} 張）。`); return;
    }
    if (mobileActionless) {
      const canLink = u.energy >= LINK_ENERGY_COST && (!rigEnabled || fighterCanAct(u));
      if (link.length > 0 && canLink) {
        const next = [...link, u.id];
        setLink(next);
        void fireLinkWithRef.current(next, 'tap');
        return;
      }
      if (rigEnabled && u.energy >= ENERGY_MAX) { unleash(u); return; }
      // 18:13：輕點卡片不再跳「操作提示」浮層；選取狀態由卡片外觀（aria-pressed）表示，說明只留給讀屏。
      if (canLink) { setLink([u.id]); setLog(`已選${u.name}；再點另一張至少 ${LINK_ENERGY_COST} 能量的神獸，才發動連線攻擊。`); return; }
    }
    if (rigEnabled && u.energy >= ENERGY_MAX) { unleash(u); return; }
    const dup = team.filter((x) => x.element === u.element).length > 1;
    // 18:13：移除輕點卡片顯示能量／受控說明的浮層（原 setAttackCaption hint）；只保留選主攻與讀屏 log。
    setChosen(chooseLead(team, chosen, u.id));
    setLog(dup ? `${u.name}設為${MATCH3_ORB_LABEL[u.element]}屬性優先（主攻），其他同屬性卡改當輔助（拿一半能量）。` : `${u.name}是${MATCH3_ORB_LABEL[u.element]}屬性主攻；消${MATCH3_ORB_LABEL[u.element]}珠由它出手。`);
  };

  // Stored-energy attacks are not orb turns: retain animation lock, without
  // ticking statuses, enemy cooldowns, or scheduling a counterattack.
  const finishEnergyAttack = () => {
    setBusy(true);
    later(() => { energyClickLock.current = false; setBusy(false); }, hadRig.current ? RIG_STRIKE_MS : 240);
  };
  // 能量技／連結攻擊（rig 模式）：只送出意圖（施放者／連線卡、目標），由伺服端 orb-turn（action energy／link → card-attack.ts）以原公式算傷害、回權威敵方 HP。
  // 回傳值直接當作原本的 applied；前端不先扣血、不判擊倒，擊倒交給 queueKnockouts（id：battleId:skill:N:ko:foeId／battleId:link:N:ko:foeId，同一 id 只播一次）。
  const cardActionId = (kind: 'skill' | 'link') => (battleId.current ||= crypto.randomUUID()) + ':' + kind + ':' + (++cardAttackKey.current);
  const requestCardAttack = async (action: 'energy' | 'link', ids: string[], eventId: string, actionId: string): Promise<CardAttackResult | null> => {
    // Refs lock commands immediately; non-urgent board repaint yields to tap feedback.
    const controller = new AbortController(); turnRequest.current = controller; boardTurn.current = true;
    startTransition(() => { setBusy(true); setLastHealing([]); });
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await postOrbTurn(JSON.stringify({ guestBattleToken:guestState.current.token, sharedBattleToken:init.sharedBattleToken, sharedVersion:sharedVersion.current, board, magic, path:[], team: syncedTeam.current.length ? syncedTeam.current : team, foes: syncedFoes.current.length ? syncedFoes.current : foes, mode:cfg.id, wins, target:ti, seed:init.seed, move:moves, chosen, rule, attackBoost, treasureGuard, action, ...(action === 'energy' ? { attackerId:ids[0] } : { linkIds:ids }), eventId, actionId }), {'Content-Type':'application/json',...(init.sharedBattleToken?sharedWalletHeaders():{})}, controller.signal);
      if (!response.ok) throw new Error('card attack unavailable');
      const result: CardAttackResult & {sharedVersion?:number} = await response.json();
      requireOutcome(result);
      if (!result.presentation || !Array.isArray(result.presentation.groups) || result.presentation.groups.length > 5 || result.presentation.targetId !== result.targetId) throw new Error('尚未取得後端攻擊展示資料');
      if (controller.signal.aborted) throw new Error('aborted');
        acceptGuestResult(result);
      if(init.sharedBattleToken){sharedVersion.current=result.sharedVersion!;onTurnAccepted?.();}
      return result;
    } catch {
      setAttackCaption({ side: 'ally', hint: true, text: '暫時無法確認攻擊結果，正在核對；請稍候再試。' });
      if (turnRequest.current === controller) { if(init.sharedBattleToken){onRecover();return null;} energyClickLock.current = false; setBusy(false); setLog(action === 'energy' ? '暫時無法發動技能，能量與生命未變更，請重試。' : '暫時無法發動連線攻擊，能量與生命未變更，請重試。'); }
      return null;
    } finally { window.clearTimeout(timeout); if (turnRequest.current === controller) { turnRequest.current = null; boardTurn.current = false; } }
  };
  const performUnleashRef = useRef<(u: Unit) => Promise<void>>(async () => {});
  const energyTapQueue = useRef(createTapQueue(async (id: string) => {
    const live = (syncedTeam.current.length ? syncedTeam.current : []).find(x => x.id === id);
    if (live) await performUnleashRef.current(live);
  }));
  const runUnleash = async (u: Unit) => {
    if (over || u.hp <= 0 || ti < 0 || u.energy < ENERGY_MAX || (rigEnabled && !fighterCanAct(u))) return;
    if (rigEnabled && (refillRun.current || dragging || deathHold.size > 0 || deathPending.size > 0 || counterFoes.size > 0)) return;
    if (!rigEnabled && (energyClickLock.current || busy)) return;
    if (rigEnabled) energyClickLock.current = true;
    const roster = rigEnabled && syncedTeam.current.length ? syncedTeam.current : team;
    const foeList = rigEnabled && syncedFoes.current.length ? syncedFoes.current : foes;
    const actor = roster.find(x => x.id === u.id) ?? u;
    if (actor.energy < ENERGY_MAX || actor.hp <= 0) { if (rigEnabled) energyClickLock.current = false; return; }
    const foe = foeList[ti]; if (!foe || foe.hp <= 0) { if (rigEnabled) energyClickLock.current = false; return; }
    const amt = skillAmount(rigEnabled ? fighterEffectiveAttack(actor) : actor.attack, actor.element, foe.element);
    const spentTeam = roster.map(x => x.id === actor.id ? { ...x, energy: 0 } : x);
    const actionId = rigEnabled ? cardActionId('skill') : '';
    if (rigEnabled && cfg.id !== 'hard45') startAttackPreview([actor.id], foe);
    const applied = rigEnabled ? await requestCardAttack('energy', [actor.id], `${init.seed}:energy:${++energyActionKey.current}`, actionId) : null;
    if (rigEnabled && !applied) { cancelAttackPreview(); return; }
    const damaged = applied?.foes ?? damageFoe(foeList, ti, amt);
    const nextTeam = applied?.team ?? spentTeam;
    const actualAmount = applied?.actualDamage ?? amt;
    if (applied) { showSkillEvents(applied.skillEvents); setConfirmedOutcome(applied.outcome); }
    if (applied && cfg.id === 'hard45') showOrbFocus(applied,foe);
    else showStrike(applied?.actualHits ?? [{ attackerId: u.id, amount: actualAmount }], foe, damaged[ti], true, rigEnabled ? actualAmount : undefined);
    if (rigEnabled) queueKnockouts(foeList, damaged, actionId, 'server-skill', hadRig.current ? RIG_IMPACT_MS : 0);
    if (rigEnabled) { setFired(new Set([actor.id])); later(() => setFired(new Set()), 700); }
    setFoes(damaged); if (actualAmount > 0) { setHitFoe(ti); later(() => setHitFoe(null), 500); }
    setTeam(nextTeam); setLastDmg(actualAmount); setTotalDmg((s) => s === null ? null : s + actualAmount);
    if (rigEnabled) {
      energyClickLock.current = false;
      if (energyTapQueue.current.pending().length) later(() => setBusy(false), 80);
      else finishEnergyAttack();
    }
    showBanner(`${actor.name}技能 −${actualAmount}`, 'skill'); if (!rigEnabled) sound(880);
    const fusedText = noteGuardianFusion(applied?.actualHits ?? [{ attackerId: actor.id, amount: actualAmount }], nextTeam);
    setLog(`${actor.name}發動技能，對${foe.name}造成 ${actualAmount} 點傷害（不算步數、不觸發反擊）。${fusedText ? fusedText + '。' : ''}`);
  };
  performUnleashRef.current = runUnleash;
  const unleash = async (u: Unit) => {
    if (rigEnabled) {
      if (over || u.hp <= 0 || ti < 0 || u.energy < ENERGY_MAX || !fighterCanAct(u)) return;
      if (refillRun.current || dragging || deathHold.size > 0 || deathPending.size > 0 || counterFoes.size > 0) return;
      energyTapQueue.current.enqueue(u.id);
      return;
    }
    await runUnleash(u);
  };

  const actionableLink = link;
  const controlledLink = rigEnabled && link.some(id => { const u = team.find(x => x.id === id); return u && !fighterCanAct(u); });
  const problem = controlledLink ? 'controlled' : linkProblem(team, link);
  const readyLinkIds = team.filter((u) => u.hp > 0 && u.energy >= LINK_ENERGY_COST && (!rigEnabled || fighterCanAct(u))).map((u) => u.id);
  const fireLinkWith = async (ids: string[], source: 'button' | 'tap' = 'button') => {
    if (!ids.length || over || busy || dragging || ti < 0) return false;
    if (deathHold.size > 0 || deathPending.size > 0) return false;
    if (counterFoes.size > 0) return false;
    if (rigEnabled && (energyClickLock.current || turnRequest.current || refillRun.current)) return false;
    const controlled = rigEnabled && ids.some((id) => { const u = team.find((x) => x.id === id); return u && !fighterCanAct(u); });
    if (controlled || linkProblem(team, ids)) return false;
    if (rigEnabled) energyClickLock.current = true;
    setLinkLaunch({ source, ids: ids.slice(), key: ++linkLaunchKey.current });
    const cards = ids.map((id) => team.find((u) => u.id === id)!).filter(Boolean);
    if (cards.length < LINK_MIN_CARDS) { if (rigEnabled) energyClickLock.current = false; return false; }
    const amt = linkDamage(cards.map((c) => rigEnabled ? fighterEffectiveAttack(c) : c.attack)); const foe = foes[ti];
    const spentTeam = team.map((u) => ids.includes(u.id) ? { ...u, energy: u.energy - LINK_ENERGY_COST } : u);
    const actionId = rigEnabled ? cardActionId('link') : '';
    if (rigEnabled && cfg.id !== 'hard45') startAttackPreview(cards.map((c) => c.id), foe);
    const applied = rigEnabled ? await requestCardAttack('link', cards.map((c) => c.id), `${init.seed}:energy:${++energyActionKey.current}`, actionId) : null;
    if (rigEnabled && !applied) { cancelAttackPreview(); return false; }
    const damaged = applied?.foes ?? damageFoe(foes, ti, amt);
    const nextTeam = applied?.team ?? spentTeam;
    const actualAmount = applied?.actualDamage ?? amt;
    if (applied) { showSkillEvents(applied.skillEvents); setConfirmedOutcome(applied.outcome); }
    if (applied && cfg.id === 'hard45') showOrbFocus(applied,foe);
    else showStrike(applied?.actualHits ?? cards.map(c => ({ attackerId: c.id, amount: actualAmount })), foe, damaged[ti], true, rigEnabled ? actualAmount : undefined);
    if (rigEnabled) queueKnockouts(foes, damaged, actionId, 'server-link', hadRig.current ? RIG_IMPACT_MS : 0);
    if (rigEnabled) { setFired(new Set(cards.map((c) => c.id))); later(() => setFired(new Set()), 700); }
    setFoes(damaged); setHitFoe(ti); later(() => setHitFoe(null), 500);
    setTeam(nextTeam);
    setLastDmg(actualAmount); setTotalDmg((s) => s === null ? null : s + actualAmount); setLink([]); setLinkMode(false);
    if (rigEnabled) finishEnergyAttack();
    showBanner(`連線攻擊 ${cards.length} 張 −${actualAmount}`, 'skill'); if (!rigEnabled) sound(990);
    const fusedText = noteGuardianFusion(applied?.actualHits ?? cards.map(c => ({ attackerId: c.id, amount: actualAmount })), nextTeam);
    setLog(`連線攻擊：${cards.map((c) => c.name).join('＋')} 對${foe.name}造成 ${actualAmount} 點傷害（不算步數、不觸發反擊）。${fusedText ? fusedText + '。' : ''}`);
    return true;
  };
  const fireLink = async () => {
    if (!linkMode || problem || over || busy || ti < 0) return;
    await fireLinkWith(actionableLink);
  };
  const fireSub = !linkMode ? `需 ${LINK_MIN_CARDS} 張卡各 ${LINK_ENERGY_COST} 能量` : problem === 'tooFew' ? `再選 ${LINK_MIN_CARDS - link.length} 張` : problem === 'energyLow' ? `每張需 ${LINK_ENERGY_COST} 能量` : problem === 'controlled' ? '有卡暫時受控，請重選' : problem ? '有卡已倒下' : `${link.length} 張・預估 ${linkDamage(link.map((id) => { const u = team.find(x => x.id === id); return u ? rigEnabled ? fighterEffectiveAttack(u) : u.attack : 0; }))}`;

  fireLinkWithRef.current = fireLinkWith;
  const skillMarker = (id: string, side: 'ally' | 'enemy') => {
    const event = orbSkillDisplay(skillVisuals, id, side);
    return event ? <span className={styles.skillFeedback} data-testid="match3-skill-event" data-source={event.sourceId} data-source-side={event.sourceSide} data-target={event.targetId} data-target-side={event.targetSide} data-actual-damage={event.displayDamage} title={event.effects.map(e => e.detail).join('；')}>{event.displayDamage > 0 ? `−${event.displayDamage}` : ''}</span> : null;
  };
  const drag = useDragChain(board, !busy && !over, release, cfg.diagonal, magic, rigEnabled, false);
  const pct = (a: number, b: number) => `${Math.max(0, Math.min(100, Math.round((a / b) * 100)))}%`;

  useOrbDiagnostics(over ? 'ended' : falling.size ? 'fall' : flash.size ? 'clear' : matchFrame ? 'match' : awaitingTurn ? 'request' : busy ? 'battle' : 'idle', busy);
  useLayoutEffect(() => {
    if (!rigEnabled || help || over) { coachBoxRef.current = null; setCoachBox(null); return; }
    const wrap = root.current; const coach = coachRef.current;
    if (!wrap || !coach) return;
    const place = () => {
      let next = placeDragCoach(wrap);
      if (!next) remeasure.current?.();
      next = placeDragCoach(wrap) ?? next;
      if (!next && coachBoxRef.current && coachPortraitPlay()) {
        const prev = coachBoxRef.current;
        const wrapBox = wrap.getBoundingClientRect();
        const boardBox = wrap.querySelector('[data-testid="match3-board"]')?.getBoundingClientRect();
        const headerBox = wrap.querySelector('header')?.getBoundingClientRect();
        const viewportPrev = { top: prev.top + wrapBox.top, left: prev.left + wrapBox.left, width: prev.width, height: prev.height };
        const forbidden = wrap.querySelectorAll('[data-testid="match3-board"] [data-r], button, a, [data-testid="match3-help"], [data-testid="match3-home"], [data-testid="match3-attack-threshold"], [data-testid="match3-ally"], [data-testid="match3-enemy"], [data-testid="orb-treasures"] button, [data-testid="match3-ready-energy-orb"], [data-testid="match3-forfeit"], [data-testid="open-picker"]');
        const belowBoard = !!boardBox && viewportPrev.top >= boardBox.bottom - 1;
        const notHeader = !headerBox || viewportPrev.top >= headerBox.bottom - 1;
        if (belowBoard && notHeader && !coachHitsForbidden(viewportPrev, forbidden)) next = prev;
      }
      if (next) coachBoxRef.current = next;
      setCoachBox(prev => {
        if (!next) return prev;
        if (prev && prev.top === next.top && prev.left === next.left && prev.width === next.width && prev.height === next.height) return prev;
        return next;
      });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(wrap);
    const boardEl = wrap.querySelector('[data-testid="match3-board"]');
    if (boardEl) observer.observe(boardEl);
    const teamEl = wrap.querySelector('[data-testid="match3-ally"]')?.parentElement;
    if (teamEl) observer.observe(teamEl);
    const mutations = new MutationObserver(place);
    mutations.observe(wrap, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-energy', 'data-energy-ready'] });
    window.addEventListener('resize', place);
    return () => { observer.disconnect(); mutations.disconnect(); window.removeEventListener('resize', place); };
  }, [rigEnabled, help, over, coachSettled, coachNudge, board, team, foes]);
  const actions = (
<div className={styles.actionBar} role="toolbar" aria-label="連線攻擊" data-testid="match3-actionbar">
        <button type="button" className={`${linkMode ? styles.on : ''} ${pulse ? styles.pulse : ''}`} data-testid="match3-link-mode" aria-pressed={linkMode} aria-label={linkMode ? '連線模式：開' : '連線模式'} onClick={() => { setLinkMode(!linkMode); if (linkMode) setLink([]); }}><BattleHudIcon name="cards" /><span className={styles.srOnly}>{linkMode ? '連線模式：開' : '連線模式'}</span>{rigEnabled && <small className={styles.srOnly} data-testid="match3-link-mode-hint">{linkMode ? '點卡＝加入連線' : '點滿能量卡＝能量技'}</small>}</button>
        <button type="button" onClick={() => setLink([])} disabled={!link.length} aria-label="清除連線"><BattleHudIcon name="cancel" /></button>
        <button type="button" className={styles.fire} aria-disabled={!linkMode || !!problem || !!over} onClick={() => { if (!linkMode) { setLog(`先按左下「連線模式」，再點 ${LINK_MIN_CARDS} 張以上、每張至少 ${LINK_ENERGY_COST} 能量的卡。`); setPulse(true); later(() => setPulse(false), 1600); return; } if (problem || over) { setLog(fireSub); return; } fireLink(); }} data-testid="match3-link-fire" aria-label="發動連線攻擊"><BattleHudIcon name="next" /><small className={styles.srOnly}>{fireSub}</small></button>
      </div>
  );

  if (cfg.id === 'hard45' && (confirmedOutcome === 'unavailable' || lossMismatch)) return <section className={styles.wrap} role="alert" data-testid="orb-outcome-error"><p className={styles.initErrorText}>暫時無法確認本局勝負，尚未發放獎勵。</p><button type="button" className={styles.again} onClick={onRepick} aria-label="返回我的卡片"><BattleHudIcon name="cards" /></button></section>;
  return (
    <section ref={root} className={styles.wrap} onContextMenu={e => e.preventDefault()} data-revive-critical={revivePlay?.phase === 'down' ? 'true' : undefined} aria-busy={busy} data-match3-scroll-lock={scrollLocked && !help && !resultShown ? "true" : undefined} data-match3-battle-active={rigEnabled && !help && !resultShown ? "true" : undefined} data-last-ally-stage={cfg.id==='hard45'&&lastAllyBig?'true':undefined} data-hold-top={lastAllyBig && holdTopReady.current ? 'true' : undefined} data-mobile-actions={mobileActionless ? 'off' : 'on'} data-manual-link-ready={mobileActionless && readyLinkIds.length >= LINK_MIN_CARDS && !busy && !over && ti >= 0 ? 'true' : undefined} onPointerDownCapture={(e) => { audio.current?.unlock(); setIntro(false); if (mobileActionless && link.length && !(e.target instanceof Element && e.target.closest('[data-testid="match3-ally"]'))) { setLink([]); setLinkMode(false); } }} onKeyDownCapture={() => audio.current?.unlock()} style={{ ['--accent' as string]: cfg.accent, ...(revealed ? null : { visibility: 'hidden' as const }) }} data-battle-revealed={revealed ? 'true' : undefined} data-drag-coach={rigEnabled && !help && !over ? 'true' : undefined} aria-label={`${cfg.title}｜${cfg.subtitle}`} data-mode={cfg.id} data-cols={cfg.cols} data-rows={board.length}>
      {rigEnabled && <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute', pointerEvents: 'none' }}>
        <defs>
          <clipPath id="match3-soft-space" clipPathUnits="objectBoundingBox"><path d="M .42 .1 Q .5 .02 .58 .1 L .9 .42 Q .98 .5 .9 .58 L .58 .9 Q .5 .98 .42 .9 L .1 .58 Q .02 .5 .1 .42 Z" /></clipPath>
          <clipPath id="match3-soft-fire" clipPathUnits="objectBoundingBox"><path d="M .42 .12 Q .5 -.02 .58 .12 L .94 .78 Q 1 .92 .84 .92 L .16 .92 Q 0 .92 .06 .78 Z" /></clipPath>
        </defs>
      </svg>}
      <header className={styles.head}>
        {rigEnabled && <Link href="/" className={styles.homeLink} data-testid="match3-home" aria-label="回到首頁"><BattleHudIcon name="home" /></Link>}
        {forfeitBarFor('head')}
        {/* r7：本次入庫 DropCreditedChip（Tray 下箭＋數字）不再畫在戰鬥畫面（含頂列）；dropScore 狀態仍更新。 */}
        {rigEnabled && onRepick && <div className={`${styles.repick} ${styles.repickTop}`}><button type="button" data-testid="open-picker" disabled={busy || campaignAwaiting || forfeitBusy} onClick={forfeitReady && over === null ? () => openLeaveAsk('repick') : onRepick} aria-label={campaignEnabled ? '我的卡片' : '重新選卡'}><><BattleHudIcon name="cards" /><span className={styles.srOnly}>{campaignEnabled ? '我的卡片' : '重新選卡'}</span></></button></div>}
        <div className={rigEnabled ? styles.srOnly : styles.headText}>
          <div className={styles.kicker} data-testid="match3-badge">{cfg.badge}</div>
          <h1 className={styles.title} data-testid="match3-title">{cfg.title}<small className={styles.subtitle}>｜{cfg.subtitle}</small></h1>
        </div>
        {!rigEnabled && <button type="button" className={styles.mute} aria-pressed={muted} aria-label={muted ? '開啟音效' : '靜音'} onClick={() => { audio.current?.setMuted(!muted); setMuted(!muted); if (muted) audio.current?.unlock(); }}><BattleHudIcon name={muted ? 'mute' : 'unmute'} /></button>}
        <div className={styles.round} data-testid={rigEnabled ? 'match3-attack-threshold' : 'match3-round'}>{rigEnabled ? treasurePractice ? <select aria-label="試玩隊伍" value={treasurePractice.scenario ?? 'WATER:5'} onChange={e=>{const [element,copies]=e.target.value.split(':');window.location.href='/beast-game/treasure-preview?element='+element+'&copies='+copies;}} style={{maxWidth:130,height:20,minHeight:20,padding:0,fontSize:11,color:'inherit',background:'#16151b',border:0}}>{treasurePractice.scenarioLabel && <option value={treasurePractice.scenario ?? ''}>{treasurePractice.scenario ?? ''}</option>}{(['WATER','SPACE','AIR','FIRE','EARTH'] as BeastElement[]).flatMap(el=>[5,2].map(n=><option key={el+n} value={el+':'+n}>{n}</option>))}</select> : <span aria-label={`第 ${stage.wins + 1} 關，${stage.minChain} 顆可攻擊`}>{stage.wins + 1}:{stage.minChain}</span> : <span aria-label={`回合 ${moves + 1}`}>{moves + 1}</span>}</div>
        {rigEnabled && <span className={styles.srOnly} data-testid="match3-round">{stage.label}·{moves + 1}回合</span>}
        {rigEnabled && <button type="button" className={`${styles.helpBtn} ${styles.helpTop}`} aria-expanded={help} aria-label="玩法與操作" data-testid="match3-help" onClick={() => setHelp(!help)}><BattleHudIcon name="help" /></button>}
      </header>
      {/* 2026-11-30：橫向改為可玩的左右分欄（data-landscape-play），不再用全螢幕轉向提示擋住戰局。 */}
      {cfg.id === 'hard45' && <div className={styles.turnFeedback} data-testid="match3-turn-feedback">
        <span role="status" aria-live="polite" data-testid="match3-input-status">{over?'本局已結束':awaitingTurn?'連線已送出・正在處理':busy?'戰鬥演出中':dragging?'放手完成連線':ti<0?'等待對手入場':'可以連線'}</span>
        {moves > 0 && <span data-testid="match3-visible-damage" aria-label={`本步傷害 ${lastDmg}`}><b>{lastDmg}</b></span>}
      </div>}
      {rigEnabled && attackCaption && <div className={styles.attackCaption} data-testid="match3-attack-caption" data-hint={attackCaption.hint?'true':'false'} data-side={attackCaption.side}><span className={styles.srOnly}><strong>{attackCaption.hint ? '操作提示' : attackCaption.side === 'enemy' ? '敵方出手' : '我方出手'}</strong> {attackCaption.text}</span></div>}
      {rigEnabled && help && intro && <div className={styles.quickIntro} data-testid="match3-quick-intro" role="status">上下、左右、左斜、右斜都可以，只要3顆相同寶珠連成一線即可；本關合計 {stage.minChain} 顆以上才具有攻擊效果，連得越多，威力越強。<button type="button" onClick={() => setIntro(false)} aria-label="收起操作提示">×</button></div>}
      <OrbElementAttack flights={outgoing} side="ally" refinedLightning={cfg.id === 'hard45'} />
      <OrbElementAttack flights={counterVisuals.map((h,i)=>({...h,id:`counter:${i}`,sourceId:h.enemyId,sourceName:foes.find(f=>f.id===h.enemyId)?.name,targetName:team.find(u=>u.id===h.targetId)?.name,amount:h.actualDamage}))} side="enemy" />
      <div className={rigEnabled ? styles.srOnly : styles.sub} data-testid="match3-sub">{team.length} 對 {foes.length}・{cfg.cols * cfg.rows} 顆寶珠{cfg.diagonal ? '・可斜連' : ''}・敵方：{cfg.enemyHint ?? foes.map((f) => f.name).join('・')}</div>
      {help && <details className={styles.elementRules}>
        <summary>五行與盾牌目標{attackBoost > 1 ? '・反攻已就緒' : ''}</summary>
        <p>相生：空→水→風→火→地→空。三顆有效連珠起，替相生屬性存活隊友補血；每顆1%，手動與掉落連鎖合計每位每回合最多10%。</p>
        <p>對手每次實際普通出手，替相生屬性隊友補3%，每位每輪最多10%。雙方都不復活、不超過原生命上限。</p>
        <p>至少三枚純盾牌：同色強攻；雙色／三色防護；四色加補血；五色只升級盤面盾牌。顏色要不同才升級，更多同色不冒充五色。</p>
        <p>三色減傷50%；四色減傷60%、補10%；五色不附帶攻擊、補血、減傷或法寶。防護僅本輪、加成不疊加。</p>
        <p>同色三盾強化本次寶珠攻擊1.5倍，須有該屬性隊員可出手。空召白虎、風召青龍、水召玄武、火召朱雀；地以岩槌強攻，效果同等，不另造第五隻神獸。</p>
        {shieldGoals.length > 0 && <p data-testid="shield-color-goals">盤面盾牌：{shieldGoals.map(g => <span key={g.element} style={{color:ORB_COLOR[g.element]}}>{MATCH3_ORB_LABEL[g.element]} {g.count > 0 ? `${g.count}枚` : '尚缺'}　</span>)}<br/>須拖過相鄰盾牌才會合體，盤面有盾牌不代表已觸發。</p>}
      </details>}
      {(help || (rigEnabled && !!supportText)) && <p role="status" className={styles.supportResult} data-testid="orb-support-result">{supportText || '尚無本回合紀錄。'}{attackBoost > 1 && <><br/>五行反攻已就緒：下一次有效寶珠攻擊 ×1.5</>}</p>}
      {debug && <div className={styles.sub} data-testid="match3-debug">[debug] 正式神獸卡 5v5・{cfg.cols}×{cfg.rows}＝{cfg.cols * cfg.rows} 顆寶珠・敵方 HP {cfg.enemyHp}／攻 {cfg.enemyAtk}／每 {cfg.counterEvery} 步反擊【待平衡】{cfg.diagonal ? '・可斜連' : ''}・seed {init.seed}</div>}

      <div className={rigEnabled ? styles.srOnly : styles.secHead}><span>{rigEnabled ? '敵方神獸（點選指定目標；出手時標示反擊中）' : '敵方神獸（點選指定目標；⏳ 為反擊倒數）'}</span><span>{over === 'win' ? '勝利' : over === 'lose' ? '落敗' : '戰鬥進行中'}</span></div>
      <div data-hit-shake={hitShake && !(rigEnabled && stage.simultaneous && counterFoes.size > 1) ? (hitShake % 2 ? 'a' : 'b') : undefined} className={`${reviveStyles.shakeHost} ${styles.foes} ${rigEnabled && stage.simultaneous && counterFoes.size > 1 ? styles.fourBeastUnion : ''}`} style={rigEnabled && !foeFormation && !bigFoe ? { gridTemplateColumns: `repeat(${foes.length}, minmax(0, 1fr))` } : undefined} data-testid="match3-enemies" data-guardian-duel={bigFoe || undefined} data-last-foe={lastFoeShown || undefined} data-formation={foeFormation ? 'back3-front2' : undefined} data-foe-count={String(visibleFoeCount)}>
        {foes.map((f, i) => rigEnabled && f.hp <= 0 && retiredFoes.has(f.id) && !held?.foeIds.includes(f.id) ? null : (
          <button type="button" key={bigFoe ? `${f.id}:big` : f.id} data-testid="match3-enemy" data-id={f.id} data-rank={foeFormation && i !== 4 && smallFoeSlotByIndex[i] ? (Number(smallFoeSlotByIndex[i]) % 2 === 1 ? 'back' : 'front') : undefined} data-foe-slot={foeFormation ? smallFoeSlotByIndex[i] : undefined} data-asura-body={(asuraSeatVisible && i === 4) || (bigFoe && !foeIsHidden(f) && f.hp > 0) ? 'true' : undefined} data-attack-lock={(hitFoe === i || strike?.targetId === f.id || outgoing.some(fl => fl.targetId === f.id)) || undefined} data-held-retired={(rigEnabled && f.hp <= 0 && retiredFoes.has(f.id)) || undefined} data-hp={f.hp} data-cd={f.cd} data-target={i === ti ? '1' : '0'}
            disabled={!enemyReady(i)} data-waiting={f.hp > 0 && !enemyReady(i) ? 'true' : undefined} onClick={() => { if (enemyReady(i)) { setTarget(i); setLog(`目標改為${f.name}。`); } }}
            aria-pressed={i === ti} aria-label={`${f.name}，${MATCH3_ORB_LABEL[f.element]}屬性，HP ${f.hp}/${f.maxHp}${f.skillRuntime?.shield ? `，護盾 ${f.skillRuntime.shield}` : ''}${(f.skillRuntime?.stunnedTurns ?? 0) > 0 ? '，暫時受控，無法出手' : ''}，${f.hp > 0 && !enemyReady(i) ? '待命，前四張敵卡倒下後才能攻擊並參戰' : rigEnabled ? (counterFoes.has(i) ? '反擊中' : '由阿修羅選擇反擊卡') : `${f.cd} 步後反擊`}${i === ti ? '，目前目標' : enemyReady(i) ? '，點擊設為目標' : ''}`}
            className={`${styles.foe} ${i === ti ? styles.foeOn : ''} ${f.hp <= 0 && !deathHold.has(f.id) ? styles.down : ''} ${hitFoe === i ? styles.allyHit : ''} ${counterFoes.has(i) ? styles.foeAttack : ''} ${!rigEnabled && f.cd === 1 && f.hp > 0 ? styles.foeHot : ''}`}
            style={{ ['--ec' as string]: ORB_COLOR[f.element], ...(rigEnabled && !bigFoe && !foeFormation ? { gridColumn: i + 1 } : {}) }}>
            {rigEnabled && skillMarker(f.id, 'enemy')}
            {rigEnabled && f.hp > 0 && !enemyReady(i) && <span className={styles.srOnly} data-testid="match3-boss-waiting">待命</span>}
            {(!rigEnabled || counterFoes.has(i)) && <span className={rigEnabled ? styles.srOnly : styles.cd} data-testid="match3-counter" aria-hidden="true">{rigEnabled ? '反擊中' : <>⏳{f.cd}</>}</span>}
            {/* 敵方同一套一體成型；四象決戰大圖用 data-fused="duel" 覆寫幾何，保留三欄／100px 骨架，接縫 −1px。卡圖仍走 FoeBattleArt／battleArtFallback。 */}
            <div className={rigEnabled ? `${styles.fusedSlot} ${styles.fusedUnit}` : styles.fusedSlot} data-testid="match3-enemy-unit" data-fused={rigEnabled ? (bigFoe ? 'duel' : true) : undefined} data-fused-state={rigEnabled ? fusedRimState({ down: f.hp <= 0 && !deathHold.has(f.id), fired: false, ready: false, hpRatio: f.hp / f.maxHp }) : undefined} data-fused-shield={(rigEnabled && !!f.skillRuntime?.shield) || undefined} data-fused-target={(rigEnabled && i === ti && f.hp > 0) || undefined} data-fused-waiting={(rigEnabled && f.hp > 0 && !enemyReady(i)) || undefined} data-fused-hit={(rigEnabled && counterFoes.has(i)) || undefined} style={rigEnabled ? { ...fusedRimVars(), ...(guardianDuel ? duelArtVars(f.name) : {}) } : undefined}>
            <FoeBattleArt name={f.name} src={f.thumbnail} fallback={battleArtFallback(f.id, f.thumbnail)} rigEnabled={!!rigEnabled} rigSrc={guardianDuel && duelArt && i === 4 ? duelArt : f.thumbnail} />
            {rigEnabled && <><span className={styles.fusedShell} aria-hidden="true" /><span className={styles.fusedGlint} aria-hidden="true"><i className={styles.fusedSweep} /></span></>}
            {rigEnabled && f.hp > 0 && ((f.skillRuntime?.stunnedTurns ?? 0) > 0 ? <FusedStatusBadge kind="stunned" /> : counterFoes.has(i) ? <FusedStatusBadge kind="counter" /> : !enemyReady(i) ? <FusedStatusBadge kind="standby" /> : null)}
            <div className={styles.foeName}>{f.name}</div>
            <div className={`${styles.bar} ${styles.foeBar}`} data-testid="match3-enemy-hpbar" role="progressbar" aria-label={`${f.name}生命`} aria-valuenow={f.hp} aria-valuemax={f.maxHp}><span style={{ width: pct(f.hp, f.maxHp) }} />{rigEnabled && !!f.skillRuntime?.shield && <b className={styles.fusedShieldBand} data-testid="match3-enemy-shield" style={fusedShieldVars(f.hp, f.skillRuntime.shield, f.maxHp)} aria-hidden="true" />}</div>
            {rigEnabled && <EnemyActionIndicator energy={f.attackEnergy ?? 0} className={styles.enemyActionState} down={f.hp <= 0} ended={!!over} waiting={!enemyReady(i)} controlled={(f.skillRuntime?.stunnedTurns ?? 0) > 0} attacking={counterFoes.has(i)} />}
            </div>
            <div className={styles.foeHp}>{MATCH3_ORB_LABEL[f.element]} {f.hp}/{f.maxHp}</div>
            {!rigEnabled && i === ti && <span className={styles.tgt} aria-hidden="true">🎯</span>}
            {outgoing.filter(fl => fl.targetId === f.id && fl.amount > 0).map((fl, hi) => {
              const { mult, edge } = hitEdge(fl.element, f.element);
              return <span key={fl.id} className={styles.hitDamage} data-testid="match3-hit-damage" data-edge={edge} data-mult={mult} data-actual-damage={fl.amount} data-source-id={fl.sourceId} data-target-id={fl.targetId} style={{ ['--hit-order' as string]: hi }} aria-hidden="true">{mult !== 1 && <span className={styles.hitMult}>{String(mult)}</span>}−{fl.amount}</span>;
            })}
          </button>
        ))}
      </div>
      <DragHintLine store={drag.store} board={board} magic={magic} rigEnabled={rigEnabled} minChain={rigEnabled ? stage.minChain : 3} fallback={shortMsg || (cfg.diagonal ? DIAG_TIP : '按住寶珠拖過相鄰同色珠（≥3）放開攻擊')} />
      {rigEnabled && !help && !over && <div ref={coachRef} className={`${styles.dragCoach} ${coachNudge ? styles.dragCoachNudge : ''} ${coachSettled && !coachNudge ? styles.dragCoachSettled : ''} ${coachBox && coachBox.width < 230 ? styles.dragCoachWrap : ''}`} data-testid="match3-drag-coach" data-coach-state={coachNudge ? 'nudge' : coachSettled ? 'settled' : 'guide'} role="status" aria-live="polite" style={coachBox ? { top: coachBox.top, left: coachBox.left, width: coachBox.width, height: coachBox.height, visibility: 'visible' } : { visibility: 'hidden' }}>{coachNudge ? DRAG_COACH_NUDGE : coachSettled ? DRAG_COACH_SETTLED : DRAG_COACH_GUIDE}</div>}
      {!rigEnabled && <button type="button" className={styles.helpBtn} aria-expanded={help} aria-label="玩法說明" onClick={() => setHelp(!help)}><BattleHudIcon name="help" /></button>}
      {help && (rigEnabled ? <div className={styles.help}>
        <p>拖過相鄰同色珠，至少3格；本關合計 {stage.minChain} 顆可攻擊。可斜連，不可跳格或重疊。</p>
        <p>4顆起留數字，7顆起變盾牌。連入同色盾牌可清除同色珠；掉落連鎖也有效。</p>
        <p>每次放開非空連線都換對方反擊，無效連線也算。能量滿100時神獸發光，點神獸攻擊後能量歸零。能量滿100時，點對應寶珠才發動能量攻擊；兩張卡各有50能量時，依序點兩張符合條件的卡才發動連線攻擊，再點已選的卡或點空白處可取消。</p>
        <p>玩家消除同屬性寶珠累積能量，珠數越多充能越快；滿條後點亮起的神獸發招並歸零。敵方每次有效連珠增加四分之一，連鎖不重複累加，滿條後依關卡順序出手並歸零。受控不能出手，待命敵人不蓄力；能量技與連線技能不充能。</p>
        <p>五色盾牌連線只消耗連到的盾牌，其餘寶珠下落後全變各自屬性的盾牌，空位補普通珠；不獲得法寶。同屬性純盾牌一次連4、5、6、7、8格，分別只取得第1、2、3、4、5號法寶一件，按實際格數計算，不按盾牌儲存威力計數。同屬性隊員按順序分配不同種類，階級越高基礎威力越高。點下方寶器直接釋放，消耗一件，不增加敵方回合。自己的未用寶器可帶到下一關，親友的僅限本關；保存在本瀏覽器。</p>
        {treasures.map(x => <p key={x.element+':'+x.variant}>{x.name}：{x.description}</p>)}
        <p data-testid="match3-guardian-fusion-help">四象合體：主角四象與自己統領的星宿（青龍：角亢氐房心尾箕；朱雀：井鬼柳星張翼軫；白虎：奎婁胃昴畢觜參；玄武：斗牛女虛危室壁），在同一步或緊接的下一步都打出傷害，就會連成星宿線並亮起合體印；合體後，下一次拖珠（連同它帶出的連線攻擊、能量技）休息一次，不再合體。只是特效，不加傷害、不改規則。</p>
        <p>五行補血與盾牌組合請點開「五行與盾牌目標」。獲勝挑戰下一關，落敗原難度重試。</p>
      </div> : <p className={styles.help}>{rigEnabled ? '至少連過三格同色珠，普通珠算一顆，數字珠按其數字累加；例如三顆普通珠加數字五，合計八顆。合計七顆以上可獲得一顆 080 盾牌；之後以有效同色連線連入盾牌，清除整盤同色珠。至少三顆同屬性純盾牌連接會合擊，消耗本次連到的盾牌，按既有卡片與儲存顆數攻擊，本次寶珠攻擊強化1.5倍；其餘同屬性寶珠轉為盾牌，原本較高的數值保留。至少三顆不同顏色純盾牌連接，二至四色合體清除整盤對應顏色；五色只消耗連到的盾牌，其餘寶珠依原屬性升為盾牌並保留高數值，空位補普通珠，依實際消除數量替對應卡片充能，最多充滿現有技能條；雙色或三色減傷50%、四色減傷60%並回復10%生命、五色只升盾，不附帶攻擊、回血、減傷或法寶；防護只限本輪、不疊加。剩餘珠子先下落合成，再補新珠；自然連線累計四顆以上會保留數字，七顆以上變盾牌，三顆只消除。連線不能交叉、重疊或跳格。' : ''}{cfg.diagonal ? '本模式可斜連：上下左右與四個斜角都算相鄰。' : ''}拖過相鄰同色珠 3 顆以上可消除；本關連 {rigEnabled ? stage.minChain : 3} 顆以上放開才會攻擊目前目標；只有主屬性相同的卡出手。連 4 顆以上生成魔法珠，剛好 5 顆觸發五珠技（該屬性卡能量集滿）。每顆 +10 能量，滿 100 點「{rigEnabled ? '能量攻擊' : '技能'}」。{rigEnabled && '我方原卡招牌技能依登場、攻擊、受創及回合時機自動觸發，沿用原次數；能量按鈕保留通用攻擊，不另消耗回合。敵方從第八關起逐步啟用原卡技能；沒有抽棄牌區，抽棄牌效果不適用。'}{rigEnabled ? '每次非空寶石捷連線都算一次回合，誤按一、二顆或無效路線也會由對方反擊一次；連三顆起才可消除補珠；未達本關攻擊顆數則我方傷害為零，仍換對方攻擊。儲存能量的單卡與多卡攻擊不消耗回合，也不觸發反擊。寶石捷連線我方可選一至五隻，困難 II 維持五隻；對手關卡陣容維持五隻。第一關五張幼子、第二至第七關五張成獸；第八關起，敵方前四格為成獸，第五格為一張神獸，前四張倒下後才參戰並可被攻擊，後續始終只有這一個神獸席位，通關後依白虎、朱雀、青龍、玄武輪替，失敗重試不換；每次由一張存活卡反擊。第八關及之後連六顆以上即可攻擊，第一至第七關維持各關門檻；對方強度繼續逐關提高。獲勝升一關，落敗保留難度重試；本人進度保存在這個瀏覽器，親友進度只在本分頁保留，重新選擇親友會重來。生命歸零倒下，全隊倒下結算。' : <>每隻敵人 ⏳ 倒數到 0 就反擊（本模式每 {cfg.counterEvery} 步）。</>}連線模式：點選 2 張以上、每張 50 能量的卡，按「發動連線攻擊」。</p>)}

      {!log.startsWith('按住寶珠') && log ? <p className={rigEnabled ? styles.srOnly : styles.log} aria-live="polite" data-testid="match3-log">{log}</p> : <span data-testid="match3-log" aria-live="polite" hidden />}

      {/* r7：DropScoreboard（Arrow＝本次掉珠、Stack＝全場入庫三圓）不再畫在戰鬥畫面；狀態仍由 dropScore／DropBurst 更新。 */}
      <div ref={drag.ref} data-submitting={awaitingTurn ? 'true' : undefined} data-quiet-fail={rigEnabled ? 'true' : undefined} className={`${styles.board} ${cfg.cols > 7 ? styles.dense : ''}`} style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))`, ['--clear-duration' as string]: `${clearMs}ms` }} role="grid" aria-label="寶珠盤面（按住拖曳相鄰同色珠）" data-testid="match3-board" data-refill-epoch={rigEnabled ? refillEpoch : undefined} data-refilling={falling.size > 0 ? 'true' : undefined} aria-busy={rigEnabled ? busy : undefined} {...drag.handlers} onPointerDown={(e) => { requestShakeSway(); if ((link.length || linkMode) && !(e.target as HTMLElement).closest('[data-r]')) { setLink([]); setLinkMode(false); } if (!busy && !over && (e.target as HTMLElement).closest('[data-r]')) setDragging(true); drag.handlers.onPointerDown(e); }} onPointerUp={() => { setDragging(false); drag.handlers.onPointerUp(); }} onPointerCancel={() => { setDragging(false); drag.handlers.onPointerCancel(); }} onLostPointerCapture={() => setDragging(false)}>
        {board.map((row, r) => row.map((e, c) => { const kk = k(r, c); return (
          <OrbCell key={`${r}-${c}`} r={r} c={c} e={e} mp={magic[r]?.[c] ?? 0} shield={rigEnabled} store={drag.store} submitted={awaitingTurn && submittedPath.some(p => p.r === r && p.c === c)} flash={flash.has(kk)} shake={shake.has(kk)} drop={drop.has(kk)} fall={falling.get(kk)} empty={emptyCells.has(kk)} reward={rewards.has(kk)} />); }))}
        {shieldBurst && <div className={styles.shieldBurst} style={{ color: ORB_COLOR[shieldBurst] }} role="status" aria-label="080 盾牌清除同色寶珠"><span /><img src="/pwa/save-shield-080.png" alt="" draggable={false} /></div>}
        {fusionBurst && <div className={styles.fusionBurst} data-testid="shield-fusion-effect" role="status" aria-label="盾牌合體" style={{ ['--fusion-duration' as string]: `${FUSION_DISPLAY_MS}ms`, ['--fusion-colors' as string]: `conic-gradient(${fusionBurst.map(e => ORB_COLOR[e]).join(',')})` }}><div className={styles.fusionHalo} /><svg className={styles.fusionLightning} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{fusionDischarge(fusionBurst, board).map(bolt => <polyline key={bolt.element} points={bolt.points} stroke={ORB_COLOR[bolt.element]} vectorEffect="non-scaling-stroke" />)}</svg>{fusionShieldLayout(fusionBurst.length).map((pose, i) => <span key={i} className={styles.fusionShield} data-fusion-element={fusionBurst[i]} data-primary={pose.primary || undefined} style={{ color: ORB_COLOR[fusionBurst[i]], width: `${pose.size}%`, ['--fusion-x' as string]: `${pose.x}%`, ['--fusion-y' as string]: `${pose.y}%`, ['--fusion-scale' as string]: pose.scale }}><img src="/pwa/save-shield-080.png" alt="" draggable={false} /></span>)}</div>}
        {matchFrame && <Match3ReplayLines frame={matchFrame} />}
        <DragPathLayer store={drag.store} board={board} rigEnabled={rigEnabled} />
        <DragBoardAttrs store={drag.store} host={drag.ref} board={board} magic={magic} rigEnabled={rigEnabled} minChain={rigEnabled ? stage.minChain : 3} />
        {rigEnabled && <ElementAffinityTint store={drag.store} board={board} foes={foes} host={root} />}
        {lineSweep && <i key={lineSweep.key} className={styles.lineSweep} data-testid="match3-line-clear" data-axis={lineSweep.axis} data-index={lineSweep.index} style={lineSweep.axis === 'row' ? { top: `${(lineSweep.index + .5) / cfg.rows * 100}%`, left: 0, right: 0 } : { left: `${(lineSweep.index + .5) / cfg.cols * 100}%`, top: 0, bottom: 0 }} aria-hidden="true" />}
        {cfg.id === 'hard45' && <ShieldDropBadge store={drag.store} board={board} magic={magic} mode={cfg.id} host={drag.ref} />}
        {cfg.id === 'hard45' && <DropBurst score={dropScore} />}
        {banner && (banner.visual
          ? <div className={`${styles.chainEffect} ${banner.kind === 'skill' ? styles.chainCharged : ''} ${banner.kind === 'counter' ? styles.chainCounter : ''}`} data-testid="match3-chain-effect" role="status"><span className={styles.srOnly}>{banner.text}</span><span aria-hidden="true" className={styles.chainRing} /><span aria-hidden="true" className={styles.chainCore} /></div>
          : <div className={`${styles.banner} ${styles['b_' + banner.kind]}`} data-testid="match3-banner" role="status" aria-label={banner.text}><span className={styles.srOnly}>{banner.text}</span></div>)}
      </div>
      {!rigEnabled && <div className={styles.legend} aria-hidden="true">{MATCH3_ORB_ELEMENTS.map((e) => <span key={e}><i style={{ background: ORB_COLOR[e] }} />{MATCH3_ORB_LABEL[e]}</span>)}</div>}

      <div className={rigEnabled ? styles.srOnly : styles.secHead}><span>出戰神獸（點卡設優先；滿能量點「技能」）</span><span data-testid="match3-damage">傷害 {totalDmg ?? '暫時無法取得'}</span></div>
      <div className={`${styles.team} ${linkMode ? styles.linkOn : ''}`} data-last-ally={lastAllyBig || undefined} data-team-count={cfg.id === 'hard45' ? team.length : undefined} data-formation={teamFormation ? 'back3-front2' : undefined}>
        {cfg.id === 'hard45' && !revivePlay && <ReviveChip left={reviveLeftN} cap={REVIVE_CAP} />}
        {cfg.id === 'hard45' && revivePlay && <ReviveBanner key={revivePlay.key} ev={revivePlay.ev} phase={revivePlay.phase} />}
        {team.map((u, i) => {
          const down = u.hp <= 0;
          const full = !down && u.energy >= ENERGY_MAX;
          const energyReady = rigEnabled && full && !busy && !over && !linkMode && !dragging && !deathHold.size && !deathPending.size && !counterFoes.size && ti >= 0 && fighterCanAct(u);
          const canQueueEnergy = rigEnabled && full && !over && !linkMode && !dragging && !deathHold.size && !deathPending.size && !counterFoes.size && ti >= 0 && fighterCanAct(u);
          const dup = team.filter((x) => x.element === u.element).length > 1;
          const lead = rule === 'all-attack' || leads.has(u.id);
          const inLink = link.includes(u.id);
          const gfFusion = guardianFx?.fusions.find(f => f.coreId === u.id || f.memberIds.includes(u.id));
          const gfRole = gfFusion ? (gfFusion.coreId === u.id ? 'core' : 'member') : undefined;
          return (
            <div key={u.id} data-testid="match3-ally" data-id={u.id} data-el={u.element} data-energy={u.energy} data-hp={u.hp} data-attack-lock={hitTeam.has(u.id) || undefined} data-rank={teamFormation ? (i % 2 === 1 ? 'front' : 'back') : undefined} data-energy-ready={energyReady ? "true" : undefined} data-lead={lead ? '1' : '0'} data-link={inLink ? '1' : undefined} data-attacked={attacked.has(u.id) ? '1' : undefined} data-shield-guard={guardActive && !down ? 'true' : undefined} data-guardian-fusion={gfRole} data-last-held={held?.lastAlly && held.lastAllyId === u.id ? 'true' : undefined} data-enhanced={init.enhance?.[u.id] ? 'true' : undefined}
              className={`${styles.ally} ${down ? styles.down : ''} ${(rigEnabled ? energyReady : full) ? styles.allyFull : ''} ${hitTeam.has(u.id) ? styles.allyHit : ''} ${attacked.has(u.id) ? styles.allyAttack : ''} ${dup && lead ? styles.allyLead : ''} ${inLink ? styles.allyLink : ''} ${guardActive && !down ? styles.allyGuard : ''}`}
              style={{ ['--ec' as string]: ORB_COLOR[u.element], ...(gfFusion ? { ['--gf' as string]: ORB_COLOR[gfFusion.element] } : {}) }}>
              {rigEnabled && skillMarker(u.id, 'ally')}
              {revivePlay && (() => { const m = revivePlay.ev.members.find(x => x.id === u.id); return m ? <ReviveCardFx key={revivePlay.key + ':' + revivePlay.phase} member={m} phase={revivePlay.phase} /> : null; })()}
              {cfg.id === 'hard45' && lastHealing.filter(h=>h.id===u.id&&h.actual>0).map(h=><span key={h.id} className={styles.healReceipt} data-testid="match3-heal-receipt" data-target-id={h.id} data-actual-heal={h.actual} aria-label={u.name+'本步實際回復'+h.actual+'生命'}>+{h.actual}</span>)}
              {rigEnabled && !!u.skillRuntime?.stunnedTurns && <span className={styles.srOnly} data-testid="match3-ally-stun">暫時受控</span>}
              {rigEnabled && counterVisuals.filter(h => h.targetId === u.id).map((h, i) => {
                const src = foes.find(en => en.id === h.enemyId);
                const { mult, edge } = hitEdge(src?.element, u.element);
                return <span key={i} className={styles.counterDamage} data-testid="match3-counter-damage" data-edge={edge} data-mult={mult} data-actual-damage={h.actualDamage} data-hp-before={h.hpBefore} data-hp-after={h.hpAfter} style={{ ['--hit-order' as string]: i }} data-source-id={h.enemyId} data-target-id={h.targetId} aria-label={`${h.actualDamage}`} aria-hidden="true">{mult !== 1 && <span className={styles.hitMult}>{String(mult)}</span>}−{h.actualDamage}</span>;
              })}
              <button type="button" className={styles.allyBtn} disabled={down} onPointerDown={(e) => e.stopPropagation()} onClick={() => tapAlly(u)} aria-pressed={linkMode ? inLink : dup ? lead : undefined}
                aria-label={`${u.name}，${MATCH3_ORB_LABEL[u.element]}屬性${dup ? (lead ? '，主攻' : '，輔助') : ''}，HP ${u.hp}/${u.maxHp}${u.skillRuntime?.shield ? `，護盾 ${u.skillRuntime.shield}` : ''}${u.skillRuntime?.stunnedTurns ? '，暫時受控，無法出手' : ''}，能量 ${u.energy}/${ENERGY_MAX}${energyReady ? '，能量已滿，點擊發動能量攻擊' : ''}${linkMode ? (inLink ? '，已連線' : '，點擊加入連線') : ''}`}>
                {/* 分體承受卡 × 血條一體成型：卡圖、外殼、血條、氣條包進同一個 fusedUnit；DOM 角色／testid 全部不變，只多一層容器（不套時 display:contents）與裝飾 span。卡圖保留 battleArtFallback。 */}
                <div className={rigEnabled ? `${styles.fusedSlot} ${styles.fusedUnit}` : styles.fusedSlot} data-fused={rigEnabled || undefined} data-fused-state={rigEnabled ? fusedRimState({ down, fired: fired.has(u.id), ready: energyReady, hpRatio: u.hp / u.maxHp }) : undefined} data-fused-shield={(rigEnabled && !down && !!u.skillRuntime?.shield) || undefined} data-fused-hit={(rigEnabled && attacked.has(u.id) && !fired.has(u.id)) || undefined} data-fused-orb={rigEnabled && FUSED_HIDE_READY_ORB ? 'hide' : undefined} style={rigEnabled ? fusedRimVars() : undefined}>
                <div className={styles.allyCard} data-rig-source>{rigEnabled ? <Match3TargetArt src={u.thumbnail} fallback={battleArtFallback(u.id, u.thumbnail)} /> : <BeastCardFace card={{ id: u.id, name: u.name, thumbnail: u.thumbnail, element: u.element, skillName: u.skillName, description: u.description }} />}{init.enhance?.[u.id] && !down && <EnhanceAura {...init.enhance[u.id]} variant="battle" />}</div>
                {rigEnabled && <><span className={styles.fusedShell} aria-hidden="true" /><span className={styles.fusedGlint} aria-hidden="true"><i className={styles.fusedSweep} /></span></>}
                {rigEnabled && !down && !!u.skillRuntime?.stunnedTurns && <FusedStatusBadge kind="stunned" />}
                <div className={styles.bar} role={rigEnabled ? 'progressbar' : undefined} aria-label={rigEnabled ? `${u.name}生命` : undefined} aria-valuenow={rigEnabled ? u.hp : undefined} aria-valuemax={rigEnabled ? u.maxHp : undefined}><span style={{ width: pct(u.hp, u.maxHp) }} />{rigEnabled && !down && !!u.skillRuntime?.shield && <b className={styles.fusedShieldBand} data-testid="match3-ally-shield" style={fusedShieldVars(u.hp, u.skillRuntime.shield, u.maxHp)} aria-hidden="true" />}</div>
                {rigEnabled && <span className={styles.allyHp} data-testid="match3-ally-hp">{MATCH3_ORB_LABEL[u.element]} {u.hp}/{u.maxHp}</span>}
                <div className={styles.energy} data-ready-orb={energyReady && !rigEnabled ? 'true' : undefined} role="progressbar" aria-label={energyReady ? '能量已滿，點擊寶珠或神獸發動攻擊' : '攻擊能量'} aria-valuemin={0} aria-valuemax={ENERGY_MAX} aria-valuenow={u.energy}>{energyReady && !rigEnabled ? <span className={styles.readyEnergyOrb} data-testid="match3-ready-energy-orb"><ElementTreasureOrb element={getProductOrbFromBrand(u.element.toLowerCase() as 'space' | 'air' | 'water' | 'fire' | 'earth')} released preview animated={false} visualScale={0.8} /></span> : <span style={{ width: pct(u.energy, ENERGY_MAX) }} />}</div>
                </div>
                <div className={styles.allyMeta}>{down ? '已倒下' : `${MATCH3_ORB_LABEL[u.element]}${dup ? (lead ? '・主攻' : '・輔助') : ''} ${u.energy}`}</div>
                {rigEnabled && <span className={styles.compactEnergy} aria-hidden="true">{u.energy}</span>}
              </button>
              {rigEnabled && !down && (cfg.id === 'hard45' && lastAllyBig && root.current ? createPortal(<button type="button" className={styles.manualEnergyOrb} data-solo-energy="true" data-testid="match3-ready-energy-orb" data-source-id={u.id} disabled={!canQueueEnergy} aria-label={`${u.name}能量寶珠，${busy ? '演出中' : over ? '本局已結束' : !full ? '能量未滿' : !fighterCanAct(u) ? '暫時受控' : '能量已滿，點擊攻擊'}`} onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); void unleash(u); }}><ElementTreasureOrb element={getProductOrbFromBrand(u.element.toLowerCase() as 'space' | 'air' | 'water' | 'fire' | 'earth')} released preview animated={false} visualScale={0.8} /></button>, root.current) : full ? <button type="button" className={styles.manualEnergyOrb} data-testid="match3-ready-energy-orb" data-source-id={u.id} disabled={!canQueueEnergy} aria-label={`${u.name}能量寶珠，${busy ? '演出中' : over ? '本局已結束' : !fighterCanAct(u) ? '暫時受控' : '能量已滿，點擊攻擊'}`} onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); void unleash(u); }}><ElementTreasureOrb element={getProductOrbFromBrand(u.element.toLowerCase() as 'space' | 'air' | 'water' | 'fire' | 'earth')} released preview animated={false} visualScale={0.8} /></button> : null)}
              {!rigEnabled && full && !linkMode && <button type="button" className={`${styles.skill} ${rigEnabled && u.skillRuntime?.shield ? styles.skillWithShield : ''}`} data-testid="match3-skill" disabled={rigEnabled && !fighterCanAct(u)} onPointerDown={(e) => e.stopPropagation()} onClick={() => unleash(u)} aria-label={rigEnabled ? (fighterCanAct(u) ? '能量攻擊' : '暫時受控') : '技能'}><BattleHudIcon name="next" />{rigEnabled && !!u.skillRuntime?.shield && <span className={styles.skillShieldLine} data-testid="match3-ally-shield">{u.skillRuntime.shield}</span>}</button>}
            </div>
          );
        })}
      </div>
      {rigEnabled && (campaignEnabled || treasurePractice) && <OrbTreasures partyCount={cfg.id === 'hard45' ? team.length : undefined} catalog={lastAllyBig ? treasures.filter(x => x.ownerId === (held?.lastAllyId ?? team.find(u => u.hp > 0)?.id)) : treasures} sideDock={cfg.id==='hard45'&&lastAllyBig} disabled={!!over || (busy && treasureVisuals === 0)} guard={treasureGuard} pending={pendingTreasure} selected={pendingTreasure ?? (treasureFlights.length ? treasureFlights[treasureFlights.length - 1].effect.element + ':' + treasureFlights[treasureFlights.length - 1].effect.variant : null)} onUse={useTreasure}/>}
      {orbDrops && <OrbDropAnimation drops={orbDrops.drops} catches={orbDrops.catches} onSound={cue} tally={orbDrops.tally} onCredit={drop => { creditPending.current = saturatingAdd(creditPending.current, drop.weight ?? 1).value; if (!creditTimer.current) creditTimer.current = setTimeout(flushCredit, 350); const reward=drop.reward; if(reward)setTreasures(items=>items.map(x=>x.ownerId===drop.ownerId && x.element===reward.element && x.variant===reward.variant && reward.count>x.count ? {...x,count:reward.count} : x)); }} onDone={() => { const finish=finishOrbDrops.current; finishOrbDrops.current=null; const exactCredited = orbDrops.tally ? orbDrops.tally.perSlot.reduce((n, r) => saturatingAdd(n, r.count).value, 0) : null; if (creditTimer.current) { clearTimeout(creditTimer.current); creditTimer.current = null; } creditPending.current = 0; if (exactCredited !== null) setDropScore(sc => ({ ...sc, chainCredited: exactCredited })); setOrbDrops(null); finish?.(); }}/>}
      {rigEnabled && !mobileActionless && actions}
      {treasureFlights.map(flight => <TreasureAnimation key={flight.effect.id} flight={flight} onImpact={fireTreasureImpact}/>)}
      {!rigEnabled && onRepick && <div className={styles.repick}><button type="button" data-testid="open-picker" onClick={onRepick} aria-label="重新選卡"><BattleHudIcon name="cards" /></button></div>}

      {!rigEnabled && !mobileActionless && actions}

      {over && !resultWaiting && (
        <div className={styles.result} role="dialog" aria-label="對戰結果" data-testid="match3-result" data-result={over}>
          <BattleResultBanner outcome={over === 'win' ? 'win' : 'lose'} emblem="crest" subtitle={over === 'win' ? '你贏了！' : '敵方守住了，這一局沒有贏。'} />
          {/* A9：摘要句放在勝負橫幅正下方、戰利品卡上方，矮視窗／手機首勝多一顆「拿去強化」時也不會被底部按鈕列蓋住。 */}
          <p className={styles.resultSummary} aria-label={over === 'win' ? `共 ${moves} 步擊退敵方 ${foes.length} 隻神獸，總傷害 ${totalDmg ?? 0}。` : '再來一局'}>{over === 'win' ? `${moves}/${foes.length}/${totalDmg ?? 0}` : null}</p>
          {/* 戰利品緊接在勝負橫幅（與一行摘要）下面：贏了一眼就看到獲得什麼；保存成功才顯示已獲得（見 BattleRewardReveal） */}
          {campaignEnabled && over === 'win' && (
            <BattleRewardReveal
              presentation={rigEnabled ? 'orb-victory' : 'standard'}
              status={savingReward ? 'saving' : wonCard ? 'saved' : 'failed'}
              message={savingReward ? '正在保存本局獎勵…' : wonCard ? `多了一張${wonCard.name}！已存入寶珠「我的卡片」，可選作下一局夥伴。` : (campaignSettlement?.error ?? '獎勵尚未保存。')}
              card={wonCard ? <BeastCardFace card={{ id: wonCard.id, name: wonCard.name, element: wonCard.element, thumbnail: wonCard.art.thumbnail, skillName: wonSkill?.name, description: wonSkill?.description }} /> : undefined}
              onRetry={() => void saveVictory()}
              onViewCards={undefined}
              viewDisabled={busy}
            />
          )}
          {progressSaveFailed && <p role="alert" aria-label="此瀏覽器無法儲存進度，關閉頁面後可能遺失。" className={styles.srOnly}>此瀏覽器無法儲存進度，關閉頁面後可能遺失。</p>}
          {/* 下一步：主按鈕金色＋次要「查看我的卡片」並排在底部固定列，任何寬度都看得到、不會被擠出或裁切。 */}
          <div className={styles.resultFooter} data-testid="match3-result-actions">
            {/* 食物鏈：贏到的卡可以順著線拿去強化——直接開四大神獸強化頁（網址帶來源與這張卡，只提示那一堆、不自動放入），仍要按強化才送出（9A；2026-11-20 統一強化流程）。A9：併入底部按鈕列，不再單獨一列把摘要擠到按鈕列後面。 */}
            {campaignEnabled && over === 'win' && wonCard && onRepick && init.owner === 'self' && (() => { const feed = feedShortcutFor(wonCard.id); return feed ? <a className={`${styles.again} ${styles.resultSecondary} ${styles.resultFeed}`} data-testid="match3-feed-shortcut" data-feed-target={feed.targetCardId} href={enhanceHref('orb', wonCard.id)} aria-disabled={busy || undefined} onClick={e => { if (busy) e.preventDefault(); }} aria-label={`拿去強化 ${feed.targetName}`} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}><BattleHudIcon name="enhance" /><span className={styles.srOnly}>拿去強化 {feed.targetName}</span></a> : null; })()}
            {campaignEnabled && over === 'win' && wonCard && onRepick && <button type="button" className={`${styles.again} ${styles.resultSecondary}`} data-testid="match3-view-cards" disabled={busy} onClick={onRepick} aria-label="查看我的卡片"><BattleHudIcon name="cards" /></button>}
            <button type="button" className={`${styles.again} ${styles.nextPrimary}`} data-testid="match3-next" disabled={busy || campaignAwaiting} onClick={restart} aria-label={rigEnabled ? (over === 'win' ? (campaignAwaiting ? (savingReward ? '正在保存獎勵…' : '獎勵保存後才能前進') : '挑戰下一關') : '原難度重試') : '再來一局'}><BattleHudIcon name={over === 'win' && !campaignAwaiting ? 'next' : 'retry'} /></button>
          </div>
        </div>
      )}
      <AsuraDeathHost events={knockouts} root={root} startDelayMs={ev => deathDelay.current.get(ev.id) ?? 0} warm={deathWarm} srcOf={deathSrc} preloadBoss={deathBossPresent} bossOnStage={deathBossOnStage} onSettled={settleDeath} onEventFinished={finishDeath} />
      <BattleSettleTaiji waiting={resultWaiting} outcome={over === 'win' || over === 'lose' ? over : null} />
      {resultWaiting && <span hidden data-testid="match3-result-pending" data-pending={deathPending.size} />}
      {rigEnabled && <GuardianFusionTrace fx={guardianFx} root={root} colorOf={f => ORB_COLOR[f.element]} label={f => guardianFusionLabel(f, id => team.find(u => u.id === id)?.name)} bonusOf={id => init.enhance?.[id]?.bonus} />}
      {rigEnabled && <Match3RigAttack ids={[...team.map(u => u.id), ...playableCards().filter(c => c.form === 'GUARDIAN' && team.some(u => u.element === c.element)).map(c => c.id)]} root={root} strike={strike} onImpact={impact} />}
      <span hidden data-testid="match3-last-damage">{lastDmg}</span>
      <span hidden data-testid="match3-link-launch" data-source={linkLaunch?.source ?? ''} data-ids={(linkLaunch?.ids ?? []).join(',')} data-key={linkLaunch?.key ?? 0} />
    </section>
  );
}
