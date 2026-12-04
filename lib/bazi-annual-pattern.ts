// 流年格局（後端運算，前端只顯示）。
// 依據：《三命通會》引徐子平論格局，以印、食、官、財為綱——官怕傷、財怕劫、印怕財、食怕梟
// （維基文庫《三命通會（四庫全書本）》卷五）。來源狀態 PENDING_POOL：尚未逐頁核對原掃描，
// 不冒稱古籍核定；只收這四組，七殺、傷官、比劫等格沒有收錄的條文，一律如實標「本站未收錄」。
// 流年引動：流年天干等於月令藏干之一，視為該年引動該十神之格（本站取法，非古籍條文）。

export const ANNUAL_PATTERN_VERSION = 'SANMING_FOUR_FEARS_ANNUAL_20261204_V1';
export const ANNUAL_PATTERN_STATUS = 'PENDING_POOL';
export const ANNUAL_PATTERN_SOURCE = '《三命通會》引徐子平論格局：官怕傷、財怕劫、印怕財、食怕梟（原掃描頁待核對）';

/** 本命主格 → 該格所怕的十神（只含出處明載的四組）。 */
const FEARS: Record<string, { fear: readonly string[]; rule: string }> = {
  正官格: { fear: ['傷官'], rule: '官怕傷' },
  正財格: { fear: ['劫財'], rule: '財怕劫' },
  偏財格: { fear: ['劫財'], rule: '財怕劫' },
  正印格: { fear: ['正財', '偏財'], rule: '印怕財' },
  偏印格: { fear: ['正財', '偏財'], rule: '印怕財' },
  食神格: { fear: ['偏印'], rule: '食怕梟' },
};

export interface AnnualPatternInput {
  /** 本命主格局，例如「正官格」；沒有則 null。 */
  primaryPattern: string | null;
  /** 月令藏干（天干＋十神）。 */
  monthHidden: ReadonlyArray<{ stem: string; tenGod: string }>;
  flowStem: string;
  flowStemGod: string;
  flowBranchGod: string;
}

export interface AnnualPattern {
  status: 'COVERED_CLEAR' | 'COVERED_HIT' | 'NOT_COVERED' | 'NO_PATTERN';
  /** 畫面小格用的短字。 */
  shortText: string;
  /** 完整一句，後端組好。 */
  displayText: string;
  activated: string | null;
  rule: string | null;
  version: string;
  sourceStatus: string;
  source: string;
}

export function buildAnnualPattern(input: AnnualPatternInput): AnnualPattern {
  const base = { version: ANNUAL_PATTERN_VERSION, sourceStatus: ANNUAL_PATTERN_STATUS, source: ANNUAL_PATTERN_SOURCE };
  const activatedGod = input.monthHidden.find(h => h.stem === input.flowStem)?.tenGod ?? null;
  const activated = activatedGod ? `${activatedGod}格被引動` : null;
  const activatedNote = activated ? `；流年天干${input.flowStem}透出月令藏干，${activated}` : '';
  if (!input.primaryPattern) {
    return { ...base, status: 'NO_PATTERN', shortText: activated ?? '無格局', displayText: `本命格局未定${activatedNote}`, activated, rule: null };
  }
  const covered = FEARS[input.primaryPattern];
  if (!covered) {
    return { ...base, status: 'NOT_COVERED', shortText: activated ?? '未收錄', displayText: `${input.primaryPattern}：本站未收錄流年條文${activatedNote}`, activated, rule: null };
  }
  const hits = [input.flowStemGod, input.flowBranchGod].filter(g => covered.fear.includes(g));
  if (hits.length) {
    const where = [input.flowStemGod, input.flowBranchGod].map((g, i) => (covered.fear.includes(g) ? (i === 0 ? '天干' : '地支') + g : null)).filter(Boolean).join('、');
    return { ...base, status: 'COVERED_HIT', shortText: `犯${hits[0]}`, displayText: `${input.primaryPattern}：流年${where}，${covered.rule}${activatedNote}`, activated, rule: covered.rule };
  }
  return { ...base, status: 'COVERED_CLEAR', shortText: activated ?? '無犯', displayText: `${input.primaryPattern}：流年未見${covered.fear.join('、')}（${covered.rule}）${activatedNote}`, activated, rule: covered.rule };
}
