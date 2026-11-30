/**
 * 敗部復活（全滅復活）：伺服端權威。我方全員生命剛好為 0、敵方仍有存活者、本局已用次數 < 上限時，
 * （2026-11-30 業主 #J：改成「瀕死驚喜」——這一擊本來會全滅時，畫面上不顯示 0，而是停在瀕死生命 criticalHp（生命上限 1%、至少 1），
 *  慢動作瀕死演出後再復活；判定條件、次數上限 2 都不變，回應裡的反擊結果由 nearDeathResponse 改寫成瀕死數字。）
 * 在同一手內把全隊依各自綁定法寶的復活功能復活，勝負維持 null。次數用完才照原規則判輸。
 * 與 comeback.ts（逆境奮起／連線援助，檔名「敗部復活.json」）是不同機制，互不改動。
 * 純函式、可重放：只讀簽章／資料庫保存的戰局狀態，不讀亂數、不讀請求內容。
 */
import policy from '../../../docs/技能戰鬥檔案/寶珠阿修羅/全滅復活.json';
import treasurePolicy from '../../../docs/技能戰鬥檔案/寶珠阿修羅/元素寶器.json';
import type { BeastElement } from '../elements';
import { ENERGY_MAX } from './config';
import { treasureCatalog, emptyTreasureBook, type TreasureRole } from './treasures';
import { orbOutcome } from './battle-outcome';
import type { TurnInput } from './resolve-turn';

export const REVIVE_POLICY = policy;
export { REVIVE_CAP, readReviveState, reviveLeft, type ReviveState } from './revive-state';
import { REVIVE_CAP, readReviveState } from './revive-state';
export interface ReviveMember {
  id: string; slot: number; element: BeastElement; variant: number; role: TreasureRole; weapon: string;
  func: string; label: string; hpPercent: number; shieldBonusPercent: number; delayMs: number; hpBefore: number; hpAfter: number; energyAfter: number;
}
export interface ReviveEvent {
  used: number; cap: number; left: number; delayMs: number; shields: number; members: ReviveMember[]; criticalPercent: number;
  effects: { guard: boolean; boost: boolean; drain: number; shieldBreak: boolean };
  team: TurnInput['team']; foes: TurnInput['foes']; treasureGuard: number; attackBoost: number;
}

type RoleKey = keyof typeof policy.roles;
/** 瀕死門檻：致命一擊改停在生命上限的 1%（無條件進位、至少 1 點）。 */
export const REVIVE_CRITICAL_PERCENT = 1;
export const criticalHp = (maxHp: number) => Math.max(1, Math.ceil(Math.max(1, maxHp) * REVIVE_CRITICAL_PERCENT / 100));
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** 每件法寶的復活參數（表格與測試共用）：功能由法寶類型決定，元素與階級微調回血％與延遲。 */
export function weaponReviveSpec(element: BeastElement, variant: number) {
  const d = (treasurePolicy.variants as Record<BeastElement, { name: string; role: string }[]>)[element]?.[variant];
  if (!d) throw new Error('法寶階級無效');
  const role = d.role as RoleKey, r = policy.roles[role], e = (policy.elements as Record<BeastElement, { hpBonus: number; delayShiftMs: number }>)[element];
  const [hpLo, hpHi] = policy.hpPercentRange, [dLo, dHi] = policy.delayMsRange;
  return {
    element, variant, role: role as TreasureRole, weapon: d.name, func: r.func, label: r.label, effect: r.effect,
    hpPercent: clamp(r.hpPercent + e.hpBonus + variant * policy.tierHpBonus, hpLo, hpHi),
    delayMs: clamp(r.delayMs + e.delayShiftMs, dLo, dHi),
  };
}

/** 盤面目前的盾牌數（數字 ≥7 的寶珠）。沒有上限，由盤面格數自然決定。 */
export function liveShieldCount(magic: readonly (readonly number[])[]): number {
  let n = 0;
  for (const row of magic) for (const v of row) if (Number.isFinite(v) && v >= 7) n++;
  return n;
}

/**
 * 在權威結算之後呼叫：next 是本手結算後、準備保存的戰局；before 是本手開始前的我方隊伍。
 * 會被復活時回傳新的 next（含 revive 計數）與事件；否則原樣回傳、event 為 null。
 */
export function applyRevive(next: TurnInput, before?: readonly { id: string; hp: number }[]): { next: TurnInput; event: ReviveEvent | null } {
  if (next.mode !== 'hard45') return { next, event: null };
  if (orbOutcome(next.team, next.foes) !== 'lose') return { next, event: null };
  const state = readReviveState(next.revive);
  if (state.used >= REVIVE_CAP) return { next, event: null };
  const shields = liveShieldCount(next.magic);
  const catalog = treasureCatalog(next.treasures ?? emptyTreasureBook(), next.team);
  const members: ReviveMember[] = [];
  let guard = false, boost = false, drain = 0, shieldBreak = false;
  // 復活對象：這一手開始時還站著、這一手才倒下的神獸（＝回到全滅前一刻的陣容，版面不跳動）。
  // 早就倒下的隊友維持倒下；找不到前一刻資料時（理論上不會）整隊復活。
  const standing = new Set((before ?? []).filter(u => u.hp > 0).map(u => u.id));
  const chosen = (id: string) => standing.size === 0 || standing.has(id);
  const team = next.team.map((unit, slot) => {
    if (!chosen(unit.id)) return unit;
    const c = catalog[slot];
    const spec = weaponReviveSpec(c.element, c.variant);
    // 護盾型：盤面每枚盾牌再 +1%，不設上限，只以生命上限為界（盾牌無上限時也安全）。
    const shieldBonusPercent = spec.role === 'guard' ? shields : 0;
    const hpAfter = Math.max(1, Math.min(unit.maxHp, Math.floor(unit.maxHp * (spec.hpPercent + shieldBonusPercent) / 100)));
    const energyAfter = spec.role === 'volley' ? ENERGY_MAX : unit.energy;
    if (spec.role === 'guard') guard = true;
    if (spec.role === 'burst') boost = true;
    if (spec.role === 'drain') drain = treasurePolicy.WATER.energyDrain;
    if (spec.role === 'pierce') shieldBreak = true;
    members.push({ id: unit.id, slot, element: c.element, variant: c.variant, role: spec.role, weapon: spec.weapon, func: spec.func, label: spec.label, hpPercent: spec.hpPercent, shieldBonusPercent, delayMs: spec.delayMs, hpBefore: criticalHp(unit.maxHp), hpAfter, energyAfter });
    return { ...unit, hp: hpAfter, energy: energyAfter };
  });
  const foes = next.foes.map(f => {
    if (f.hp <= 0) return f;
    let out = f;
    if (drain && out.attackEnergy !== undefined) out = { ...out, attackEnergy: Math.max(0, out.attackEnergy - drain) };
    const s = out.skillRuntime?.shield ?? 0;
    if (shieldBreak && s > 0 && out.skillRuntime) out = { ...out, skillRuntime: { ...out.skillRuntime, shield: s - Math.ceil(s * treasurePolicy.SPACE.shieldBreak) } };
    return out;
  });
  const used = state.used + 1;
  const treasureGuard = guard ? treasurePolicy.EARTH.guardScale : next.treasureGuard ?? 1;
  const attackBoost = boost ? 1.5 : next.attackBoost;
  const revived: TurnInput = { ...next, team, foes, treasureGuard, attackBoost, revive: { version: 1, used } };
  return { next: revived, event: { used, cap: REVIVE_CAP, left: REVIVE_CAP - used, criticalPercent: REVIVE_CRITICAL_PERCENT, delayMs: Math.max(...members.map(m => m.delayMs)), shields, members, effects: { guard, boost, drain, shieldBreak }, team, foes, treasureGuard, attackBoost } };
}

type HitLike = { targetId: string; hpBefore: number; hpAfter: number; actualDamage: number };
type UnitLike = { id: string; hp: number };
/**
 * 瀕死驚喜：把回應裡「這一擊造成全滅」的數字改成瀕死生命（只改回應給畫面看的數字；保存的戰局已是復活後的狀態）。
 * 反擊命中：打到 0 的那一下改成停在 criticalHp，傷害相應減少；生命已低於門檻者不再扣。
 */
export function nearDeathResponse<T extends object>(response: T, event: ReviveEvent): T {
  const crit = new Map(event.members.map(m => [m.id, m.hpBefore]));
  const fixTeam = (team: UnitLike[] | undefined) => team?.map(u => crit.has(u.id) && u.hp <= 0 ? { ...u, hp: crit.get(u.id)! } : u);
  const fixHits = (hits: HitLike[] | undefined) => hits?.map(h => {
    const c = crit.get(h.targetId); if (c === undefined || h.hpAfter > 0) return h;
    const hpAfter = Math.min(h.hpBefore, c); return { ...h, hpAfter, actualDamage: Math.max(0, h.hpBefore - hpAfter) };
  });
  const r = response as T & { counter?: { team?: UnitLike[]; hits?: HitLike[] }; team?: UnitLike[] };
  const out = { ...r } as typeof r;
  if (r.counter) out.counter = { ...r.counter, team: fixTeam(r.counter.team), hits: fixHits(r.counter.hits) };
  if (Array.isArray(r.team)) out.team = fixTeam(r.team);
  return out;
}
