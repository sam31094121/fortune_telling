/**
 * 最終關雙魔王的「邏輯復活」（2026-11-30 業主 #P）：伺服器權威、可重放、不讀亂數。
 * 規則：只在困難（hard45）最終關（isFinalStage）。陣中兩隻魔王（四神獸）其中一隻在這一手倒下、而另一隻仍站著時，
 * 倒下的魔王在這一手結算後立刻以生命上限 30%（無條件捨去、至少 1）復活；每隻魔王每場最多復活 1 次（共最多 2 次）。
 * 兩隻在同一手一起倒下＝不復活（直接擊破）。復活次數存在簽章憑據／資料庫戰局的 bossRevive.used 內，客戶端送來的一律忽略。
 */
import { getCard } from '../registry';
import { isFinalStage } from './progression';
import type { TurnInput } from './resolve-turn';

export const BOSS_REVIVE = { hpPercent: 30, maxPerBoss: 1 } as const;
export interface BossReviveEvent { revived: { id: string; index: number; hp: number; maxHp: number }[]; used: string[] }

export function applyBossRevive(next: TurnInput, before: readonly { id: string; hp: number }[]): { next: TurnInput; event: BossReviveEvent | null } {
  if (next.mode !== 'hard45' || !isFinalStage(next.wins)) return { next, event: null };
  const used = Array.isArray(next.bossRevive?.used) ? next.bossRevive!.used.filter(x => typeof x === 'string') : [];
  const bosses = next.foes.map((f, i) => ({ f, i })).filter(x => getCard(x.f.id)?.form === 'GUARDIAN');
  if (bosses.length < 2) return { next, event: null };
  const wasUp = new Set(before.filter(u => u.hp > 0).map(u => u.id));
  const fallen = bosses.filter(x => x.f.hp <= 0 && wasUp.has(x.f.id) && used.filter(id => id === x.f.id).length < BOSS_REVIVE.maxPerBoss);
  const standing = bosses.filter(x => x.f.hp > 0);
  if (!fallen.length || !standing.length) return { next, event: null };
  const revived = fallen.map(x => ({ id: x.f.id, index: x.i, maxHp: x.f.maxHp, hp: Math.max(1, Math.floor(x.f.maxHp * BOSS_REVIVE.hpPercent / 100)) }));
  const foes = next.foes.map(f => { const r = revived.find(x => x.id === f.id); return r ? { ...f, hp: r.hp } : f; });
  const nextUsed = [...used, ...revived.map(r => r.id)];
  return { next: { ...next, foes, bossRevive: { version: 1, used: nextUsed } }, event: { revived, used: nextUsed } };
}
/** 回應給畫面的敵方生命同步成復活後數字（反擊後／一般結果兩處）。 */
export function bossReviveResponse<T extends object>(response: T, event: BossReviveEvent): T {
  const fix = (foes?: { id: string; hp: number }[]) => foes?.map(f => { const r = event.revived.find(x => x.id === f.id); return r ? { ...f, hp: r.hp } : f; });
  const r = response as T & { counter?: { foes?: { id: string; hp: number }[] }; foes?: { id: string; hp: number }[]; beforeCounter?: { foes?: { id: string; hp: number }[] } };
  const out = { ...r } as typeof r;
  if (r.counter) out.counter = { ...r.counter, foes: fix(r.counter.foes) };
  if (Array.isArray(r.foes)) out.foes = fix(r.foes);
  return out;
}
