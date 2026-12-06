// 第三種判格：五行成局格（曲直、炎上、稼穡、從革、潤下）。與《子平真詮》月令十神取格是不同的派系。
// 來源：《三命通會（四庫全書本）》維基文庫「全覽」頁，卷六〈曲直〉〈炎上〉〈從革〉〈潤下〉〈稼穡〉各條：
//   曲直＝甲乙日得亥卯未局；炎上＝丙丁日遇寅午戌局；從革＝庚辛日見巳酉丑局；潤下＝壬癸日見申子辰全；
//   稼穡＝戊己日逢四季（辰戌丑未月）。卷四〈論十干坐支〉另有炎上、曲直同類說法。
// 本站只取「日干＋地支成局」這個成格名稱；原文另列的各格忌諱（如炎上忌水、從革不可火多）不影響成格名，不在這裡判斷。
// 版本：維基文庫轉錄，經子代理逐段讀取，尚未用原典影像（頁碼）核對，狀態 PENDING_POOL，不得宣稱已通過交叉比對。
// 後端運算、前端只顯示名稱。

export const ELEMENT_PATTERN_VERSION = 'ELEMENT_PATTERN_20261206_V2_SANMING_VOL6';
export const ELEMENT_PATTERN_STATUS = 'PENDING_POOL';

const RULES: Array<{ stems: string[]; trine: string[]; name: string; clause: string }> = [
  { stems: ['甲', '乙'], trine: ['亥', '卯', '未'], name: '曲直格', clause: '卷六〈曲直〉：甲乙日得亥卯未局' },
  { stems: ['丙', '丁'], trine: ['寅', '午', '戌'], name: '炎上格', clause: '卷六〈炎上〉：丙丁日遇寅午戌局' },
  { stems: ['庚', '辛'], trine: ['巳', '酉', '丑'], name: '從革格', clause: '卷六〈從革〉：庚辛日見巳酉丑局' },
  { stems: ['壬', '癸'], trine: ['申', '子', '辰'], name: '潤下格', clause: '卷六〈潤下〉：壬癸日見申子辰全' },
];

export interface ElementPattern { name: string; displayText: string; basis: string; clause: string; version: string; sourceStatus: string; }

export function buildElementPattern(input: { dayStem: string; monthBranch: string; branches: readonly string[]; ready: boolean }): ElementPattern {
  const base = { version: ELEMENT_PATTERN_VERSION, sourceStatus: ELEMENT_PATTERN_STATUS };
  if (!input.ready) return { ...base, name: '', displayText: '資料核對未通過', basis: 'BLOCKED_CORE', clause: '' };
  const hit = RULES.find(r => r.stems.includes(input.dayStem) && r.trine.every(b => input.branches.includes(b)));
  if (hit) return { ...base, name: hit.name, displayText: hit.name, basis: 'FULL_TRINE', clause: hit.clause };
  if (['戊', '己'].includes(input.dayStem) && ['辰', '戌', '丑', '未'].includes(input.monthBranch)) {
    return { ...base, name: '稼穡格', displayText: '稼穡格', basis: 'FOUR_SEASON_MONTH', clause: '卷六〈稼穡〉：戊己日逢四季' };
  }
  return { ...base, name: '', displayText: '未成五行專旺格', basis: 'NO_ELEMENT_FORMATION', clause: '' };
}
