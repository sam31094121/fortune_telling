/**
 * 五元素法寶的「破壞邏輯」（2026-11-30 業主 #K）：同一元素的五件法寶在原本功能（穿擊／連擊／吸蓄／爆發／護盾）之外，
 * 另帶該元素固有的破壞方式，伺服器權威計算，前端只播放回應裡的數字。不改任何敵方基礎數值。
 *   空（SPACE，金）穿透：主擊實際傷害的 30% 貫穿到目標「後一位」存活敵人（右側，沒有就左側）。
 *   風（AIR，木）  擴散：主擊實際傷害的 20% 濺射到目標左右相鄰的存活敵人（各一次）。
 *   水（WATER）     連鎖：主擊實際傷害的 35% → 15% 依序跳到最近的兩位其他存活敵人。
 *   火（FIRE）      灼燒：主擊結束後對同一目標追加一次 25% 灼燒傷害（先吃護盾）。
 *   地（EARTH，土） 碎裂：先把目標剩餘護盾全部擊碎；若目標原本有護盾，再追加主擊 20% 的碎裂傷害。
 * 次要傷害一律以「主擊實際扣到生命的傷害」為基準（不含護盾吸收）、四捨五入、至少 1（基準為 0 時不追擊），走同一個 damageFoe。
 * 地碎裂的「擊碎護盾」不需要基準：只要目標還活著且有護盾就會碎盾（基準為 0 時只碎盾不追擊）。逆轉第 5 階（rare，恰好扣半血＋補半血）不套用破壞邏輯。
 */
import type { BeastElement } from '../elements';
import { damageFoe, type Match3Foe } from './enemies';

export type SignatureKey = 'pierce' | 'spread' | 'chain' | 'burn' | 'shatter';
export const WEAPON_SIGNATURE: Record<BeastElement, { key: SignatureKey; ratios: number[] }> = {
  SPACE: { key: 'pierce', ratios: [0.3] },
  AIR: { key: 'spread', ratios: [0.2, 0.2] },
  WATER: { key: 'chain', ratios: [0.35, 0.15] },
  FIRE: { key: 'burn', ratios: [0.25] },
  EARTH: { key: 'shatter', ratios: [0.2] },
};
export interface SignatureHit { targetId: string; index: number; ratio: number; damage: number; hpBefore: number; hpAfter: number; shieldAbsorbed: number; shieldShattered?: number }
export interface SignatureResult { element: BeastElement; key: SignatureKey; hits: SignatureHit[] }

const living = <F extends Match3Foe>(foes: readonly F[], i: number) => i >= 0 && i < foes.length && foes[i].hp > 0;

export function applyWeaponSignature<F extends Match3Foe>(foesIn: F[], target: number, element: BeastElement, primary: number, available: (foes: F[], i: number) => boolean = living): { foes: F[]; signature: SignatureResult } {
  const spec = WEAPON_SIGNATURE[element];
  let foes = foesIn;
  const hits: SignatureHit[] = [];
  const base = Number.isFinite(primary) && primary > 0 ? primary : 0;
  const strike = (index: number, ratio: number, extra?: Partial<SignatureHit>) => {
    const prior = foes[index], shield = prior.skillRuntime?.shield ?? 0;
    const amount = Math.max(1, Math.round(base * ratio));
    foes = damageFoe(foes, index, amount);
    hits.push({ targetId: prior.id, index, ratio, damage: prior.hp - foes[index].hp, hpBefore: prior.hp, hpAfter: foes[index].hp, shieldAbsorbed: shield - (foes[index].skillRuntime?.shield ?? 0), ...extra });
  };
  if (spec.key === 'shatter' && !(base > 0)) {
    const prior = foes[target], shield = prior.skillRuntime?.shield ?? 0;
    if (prior.hp > 0 && shield > 0 && prior.skillRuntime) { foes = foes.map((f, i) => i === target ? { ...f, skillRuntime: { ...f.skillRuntime!, shield: 0 } } : f); hits.push({ targetId: prior.id, index: target, ratio: 0, damage: 0, hpBefore: prior.hp, hpAfter: prior.hp, shieldAbsorbed: 0, shieldShattered: shield }); }
  }
  if (base > 0) {
    const ok = (i: number) => i !== target && available(foes, i);
    if (spec.key === 'pierce') { const behind = ok(target + 1) ? target + 1 : ok(target - 1) ? target - 1 : -1; if (behind >= 0) strike(behind, spec.ratios[0]); }
    else if (spec.key === 'spread') { for (const i of [target - 1, target + 1]) if (ok(i)) strike(i, spec.ratios[0]); }
    else if (spec.key === 'chain') {
      const order = foes.map((_, i) => i).filter(ok).sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b).slice(0, spec.ratios.length);
      order.forEach((i, n) => strike(i, spec.ratios[n]));
    } else if (spec.key === 'burn') { if (foes[target].hp > 0) strike(target, spec.ratios[0]); }
    else if (spec.key === 'shatter') {
      const prior = foes[target], shield = prior.skillRuntime?.shield ?? 0;
      if (shield > 0 && prior.skillRuntime) {
        foes = foes.map((f, i) => i === target ? { ...f, skillRuntime: { ...f.skillRuntime!, shield: 0 } } : f);
        if (foes[target].hp > 0) strike(target, spec.ratios[0], { shieldShattered: shield }); else hits.push({ targetId: prior.id, index: target, ratio: 0, damage: 0, hpBefore: prior.hp, hpAfter: prior.hp, shieldAbsorbed: 0, shieldShattered: shield });
      }
    }
  }
  return { foes, signature: { element, key: spec.key, hits } };
}
