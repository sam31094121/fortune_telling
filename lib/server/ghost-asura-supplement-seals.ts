/**
 * 四柱印記補齊（後端）：把既有排盤已命中、但原管線不收的項目補進四欄。
 * ①業主 2026-12-07 整批核准的 12 種（業主核准-補充印記.json，AI 擬稿、非古籍）
 * ②只靠補充派法命中、阿修羅技能檔本來就有話術的項目
 * 不另行排盤、不改判定；沒有話術的一律不補。
 */
import approved from '@/docs/技能戰鬥檔案/鬼魅阿修羅/業主核准-補充印記.json';
import { asuraDeepScrub } from '@/lib/asura-display-alias';
import type { AsuraDisplayColumn, AsuraDisplaySeal } from '@/lib/ghost-asura-display-contract';
import { AsuraSkillError, resolveAsuraInterpretation } from '@/features/ghost-asura/skill/resolver';
import { PILLAR_UI, sealStatusLabel } from '@/features/ghost-asura/uiText';

type Hit = { id: string; supplementaryOnly?: boolean };
type Approved = { name: string; declaration: string; action: string };
const APPROVED = approved.seals as Record<string, Approved>;

function sealFor(hit: Hit, key: AsuraDisplayColumn['key']): AsuraDisplaySeal | null {
  const base = { id: hit.id, tone: 'awakened' as const, sealLabel: sealStatusLabel('awakened') };
  const own = APPROVED[hit.id];
  if (own) return { ...base, name: own.name, declaration: own.declaration, meaning: asuraDeepScrub(`落在${PILLAR_UI[key].asura}。`), clash: own.action };
  if (!hit.supplementaryOnly) return null;
  try {
    const copy = resolveAsuraInterpretation(hit.id, { pillars: [key] });
    return asuraDeepScrub({ ...base, name: copy.displayName, declaration: copy.meaningStrong, meaning: copy.coreMeaning, clash: `${copy.battleLine} ${copy.advice}` });
  } catch (error) {
    if (error instanceof AsuraSkillError) return null;
    throw error;
  }
}

export function completeAsuraColumns(
  columns: AsuraDisplayColumn[],
  byPillar: Partial<Record<string, Hit[]>>,
): AsuraDisplayColumn[] {
  return columns.map((column) => {
    const seen = new Set(column.seals.map((seal) => seal.id));
    const extra: AsuraDisplaySeal[] = [];
    for (const hit of byPillar[column.key] ?? []) {
      if (seen.has(hit.id)) continue;
      const seal = sealFor(hit, column.key);
      if (seal) { seen.add(hit.id); extra.push(seal); }
    }
    if (!extra.length) return column;
    const seals = [...column.seals, ...extra];
    return { ...column, seals, lead: seals[0].name, countText: `共 ${seals.length} 枚印記` };
  });
}

/** 統計與四欄清單保持同一個集合（斷語卡以覺醒種數核對）。 */
export function completeAsuraStats<T extends { value: string; label: string; tone?: string }>(
  stats: T[], before: AsuraDisplayColumn[], after: AsuraDisplayColumn[],
): T[] {
  const kinds = (columns: AsuraDisplayColumn[]) => new Set(columns.flatMap((c) => c.seals.map((seal) => seal.id)));
  const old = kinds(before);
  const added = [...kinds(after)].filter((id) => !old.has(id));
  const unlisted = added.filter((id) => APPROVED[id]).length;
  const delta = (stat: T) => stat.tone === 'awakened' ? added.length
    : stat.tone === 'dormant' ? -(added.length - unlisted)
    : stat.tone ? 0 : unlisted;
  return stats.map((stat) => ({ ...stat, value: String(Number(stat.value) + delta(stat)) }));
}
