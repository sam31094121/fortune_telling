/**
 * 結果頁古籍出典：只讀既有四百五十段閘門與技能檔欄位，不補寫、不自標 VERIFIED。
 */
import {
  CLASSICAL_SOURCE_UNAVAILABLE,
  classicalWikisourceCoverage,
  classicalWikisourceEdition,
  expectedClassicalPassageIds,
  getClassicalPassageSource,
} from './iching-wikisource-source-gate';

export const CLASSICAL_CITATION_UNAVAILABLE = CLASSICAL_SOURCE_UNAVAILABLE;
export const CLASSICAL_CITATION_TITLE = '《周易注疏（四庫全書本）》';
export const CLASSICAL_CITATION_HISTORY_HREF = '/yijing-history';

export type ClassicalCitationPassage = {
  id: string;
  label: string;
  volume: string | null;
  url: string;
  zhengyiUrl: string | null;
  經: string;
  注: string | null;
  疏: string;
  缺欄: string[];
  原因: string | null;
};

export type ClassicalCitationCatalog = {
  status: 'READY' | 'UNAVAILABLE';
  title: string;
  edition: string;
  expected: number;
  present: number;
  missingZhuCount: number;
  historyHref: string;
  unavailable: string | null;
};

export type ClassicalCitationView = ClassicalCitationCatalog & {
  passages: ClassicalCitationPassage[];
};

const EXPECTED_IDS = new Set(expectedClassicalPassageIds());

/** 卷次只從已驗證來源網址讀出；網址沒有卷次就不顯示。 */
export function volumeFromClassicalUrl(url: string): string | null {
  try {
    const decoded = decodeURIComponent(url);
    const match = decoded.match(/卷\s*0*(\d{1,2})/);
    if (!match) return null;
    const volume = Number(match[1]);
    if (!Number.isInteger(volume) || volume < 1 || volume > 10) return null;
    return `卷${String(volume).padStart(2, '0')}`;
  } catch {
    return null;
  }
}

export function parseClassicalCitationIds(raw: unknown): string[] {
  const values = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(',')
      : [];
  const ids: string[] = [];
  for (const value of values) {
    const id = String(value ?? '').trim();
    if (!id || !EXPECTED_IDS.has(id) || ids.includes(id)) continue;
    ids.push(id);
  }
  return ids;
}

function missingZhuCount(): number {
  return expectedClassicalPassageIds().filter((id) => {
    const entry = getClassicalPassageSource(id);
    return Boolean(entry) && !String(entry?.注 ?? '').trim();
  }).length;
}

export function buildClassicalCitationCatalog(): ClassicalCitationCatalog {
  const coverage = classicalWikisourceCoverage();
  const edition = classicalWikisourceEdition();
  if (!coverage.ready || !edition) {
    return {
      status: 'UNAVAILABLE',
      title: CLASSICAL_CITATION_TITLE,
      edition,
      expected: coverage.expected,
      present: coverage.present,
      missingZhuCount: 0,
      historyHref: CLASSICAL_CITATION_HISTORY_HREF,
      unavailable: CLASSICAL_CITATION_UNAVAILABLE,
    };
  }
  return {
    status: 'READY',
    title: CLASSICAL_CITATION_TITLE,
    edition,
    expected: coverage.expected,
    present: coverage.present,
    missingZhuCount: missingZhuCount(),
    historyHref: CLASSICAL_CITATION_HISTORY_HREF,
    unavailable: null,
  };
}

function citationPassage(id: string): ClassicalCitationPassage | null {
  const entry = getClassicalPassageSource(id);
  if (!entry) return null;
  const zhu = String(entry.注 ?? '').trim();
  const zhengyi = String(entry.周易正義url ?? '').trim();
  return {
    id,
    label: entry.label,
    volume: volumeFromClassicalUrl(entry.url),
    url: entry.url,
    zhengyiUrl: zhengyi || null,
    經: entry.經,
    注: zhu || null,
    疏: entry.疏,
    缺欄: Array.isArray(entry.缺欄) ? [...entry.缺欄] : [],
    原因: String(entry.原因 ?? '').trim() || null,
  };
}

export function buildClassicalCitationView(ids: readonly string[] = []): ClassicalCitationView {
  const catalog = buildClassicalCitationCatalog();
  if (catalog.status !== 'READY') return { ...catalog, passages: [] };
  const passages: ClassicalCitationPassage[] = [];
  for (const id of parseClassicalCitationIds(ids)) {
    const passage = citationPassage(id);
    if (!passage) {
      return {
        ...catalog,
        status: 'UNAVAILABLE',
        unavailable: CLASSICAL_CITATION_UNAVAILABLE,
        passages: [],
      };
    }
    passages.push(passage);
  }
  return { ...catalog, passages };
}
