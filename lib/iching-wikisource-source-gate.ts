import skill from '../data/iching-skill-file.generated.json';

export const CLASSICAL_SOURCE_UNAVAILABLE = '暫時無法取得對應古籍來源，暫不提供解卦。';

const EXPECTED_IDS: readonly string[] = (() => {
  const ids: string[] = [];
  for (let king = 1; king <= 64; king += 1) {
    ids.push(`${king}-0`);
    for (let line = 1; line <= 6; line += 1) ids.push(`${king}-${line}`);
  }
  ids.push('1-7', '2-7');
  return ids;
})();

type WikisourceEntry = {
  label: string;
  經: string;
  注: string;
  疏: string;
  缺欄: string[];
  url: string;
  原因?: string;
  周易正義url?: string;
};

type WikisourceArchive = {
  段數: number;
  版本?: string;
  entries: Record<string, WikisourceEntry>;
};

function archive(): WikisourceArchive {
  const block = (skill as { classicalCollation?: { 網路直抓?: WikisourceArchive } }).classicalCollation?.網路直抓;
  if (!block?.entries) throw new Error(CLASSICAL_SOURCE_UNAVAILABLE);
  return block;
}

export function expectedClassicalPassageIds(): readonly string[] {
  return EXPECTED_IDS;
}

export function classicalWikisourceCoverage() {
  const entries = archive().entries;
  const missing = EXPECTED_IDS.filter((id) => {
    const entry = entries[id];
    return !entry || !entry.url || !String(entry.經 ?? '').trim() || !String(entry.疏 ?? '').trim();
  });
  return {
    expected: EXPECTED_IDS.length,
    present: EXPECTED_IDS.length - missing.length,
    missing,
    ready: missing.length === 0 && Object.keys(entries).length >= EXPECTED_IDS.length,
  };
}

export function assertClassicalSourcesReady(): void {
  const coverage = classicalWikisourceCoverage();
  if (!coverage.ready) throw new Error(CLASSICAL_SOURCE_UNAVAILABLE);
}

export function getClassicalPassageSource(id: string): WikisourceEntry | null {
  const entry = archive().entries[id];
  if (!entry || !entry.url || !String(entry.經 ?? '').trim() || !String(entry.疏 ?? '').trim()) return null;
  return entry;
}

export function requireClassicalPassageSource(id: string): WikisourceEntry {
  assertClassicalSourcesReady();
  const entry = getClassicalPassageSource(id);
  if (!entry) throw new Error(CLASSICAL_SOURCE_UNAVAILABLE);
  return entry;
}

/** 技能檔已登記的四庫全書本版本名稱；缺欄則回空字串，不自行補寫。 */
export function classicalWikisourceEdition(): string {
  return String(archive().版本 ?? '').trim();
}
