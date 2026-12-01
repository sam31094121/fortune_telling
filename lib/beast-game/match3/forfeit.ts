/**
 * 認輸／重選（2026-11-30 業主 #U）：伺服器權威。
 * 認輸＝把我方全員生命歸零，走「原本的戰敗結算」：同一個 orbOutcome（lose）、同一筆寫入、同樣更新挑戰次數紀錄（comeback），
 * 不給任何獎勵、不觸發敗部復活／魔王復活、不換盤面、不推進關卡、不重抽敵方。
 * 重選＝先認輸（同上），再由畫面回到選卡（沿用既有「返回我的卡片」流程）。
 * 只接受空路徑；戰局已結束時由呼叫端原本的「本局已結束」檢查擋下。
 */
import type { TurnInput } from './resolve-turn';

export function resolveForfeit(input: TurnInput) {
  const team = input.team.map(u => ({ ...u, hp: 0 }));
  return { forfeit: true as const, team, foes: input.foes, description: '認輸：本局以戰敗結算' };
}

/**
 * 業主 12-01（B 方案 2）：「已出手」以伺服端戰局版本判定——版本 > 0 表示伺服器已接受過至少一手
 * （連珠攻擊、卡片能量／連攜攻擊、法寶），不看前端旗標。版本只在伺服端結算出手時 +1（親友＝簽章憑據、共同卡庫＝CAS 寫入的 orbRun）。
 * 出手前離開（我的卡片／重選／認輸）＝走原本的「放開戰局」不記敗；出手後離開＝走認輸，記一敗（同自然戰敗）。
 */
export function orbHasActed(version: number | undefined): boolean {
  return typeof version === 'number' && Number.isSafeInteger(version) && version > 0;
}
