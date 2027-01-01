/**
 * 鬼魅阿修羅解說卡｜驗證
 * 包住既有禁詞表，不改 lib/asura-classical-knowledge.ts。
 * 不改來源登記檔，不自撰任何原文。
 */

import {
  CLASSICAL_PAGE_CITATIONS,
  type ClassicalCitationEntry as PageCitationEntry,
} from '../classical-page-citations';
import {
  GHOST_ASURA_CITATIONS,
  STAR_BEASTS_CITATIONS,
  TAIJI_3D_CITATIONS,
} from '../../components/classical-citations';
import type { ClassicalCitationEntry as TextCitationEntry } from '../../components/ClassicalTextCitation';
import {
  assertNoAmbiguousWording,
} from '../asura-classical-knowledge';
import {
  classicalWikisourceEdition,
  expectedClassicalPassageIds,
  getClassicalPassageSource,
} from '../iching-wikisource-source-gate';
import sidecar from '../../reports/iching/網路直抓來源-20261212.json';
import {
  ASURA_EXPLAIN_HONESTY,
  ASURA_EXPLAIN_OPENING,
  type AsuraExplainCardInput,
  type AsuraExplainMethod,
  type AsuraExplainRegistryHit,
  type AsuraExplainSourceInput,
  type AsuraExplainSourcedText,
  type AsuraExplainTradition,
} from './types';

const WESTERN_PAGE_IDS = new Set([
  'ptolemy-tetrabiblos',
  'waite-pictorial-key',
  'marteau-marseille',
]);

const MODERN_METHODS = new Set<AsuraExplainMethod>([
  'name-scoring',
  'numbers',
  'compatibility',
  'astrology-weighting',
]);

const ALLOWLIST = ['不可能', '可能性'] as const;

type SidecarEntry = { 經?: string; url?: string };
type SidecarArchive = { entries?: Record<string, SidecarEntry> };

export class AsuraExplainWordingError extends Error {
  readonly hits: string[];
  constructor(hits: string[]) {
    super('解說卡含禁用含糊詞，原文不得送上畫面。');
    this.name = 'AsuraExplainWordingError';
    this.hits = hits;
  }
}

function stripAllowlisted(text: string): string {
  let next = text;
  for (const phrase of ALLOWLIST) {
    next = next.split(phrase).join('');
  }
  return next;
}

/** 沿用既有禁詞檢查；不可能、可能性不誤擋。命中即丟錯，不回傳原文。 */
export function assertAsuraExplainWording(text: string): void {
  const scanned = stripAllowlisted(text);
  const result = assertNoAmbiguousWording(scanned);
  if (!result.ok) {
    throw new AsuraExplainWordingError(result.hits);
  }
}

function traditionForPageId(id: string, note?: string): AsuraExplainTradition {
  if (WESTERN_PAGE_IDS.has(id)) return 'western-classic';
  if (note && /不是中國古籍|不是古代中國原典|不是中國古代原典|西方古典/.test(note)) {
    return 'western-classic';
  }
  return 'chinese-classic';
}

function pageEntriesById(): Map<string, PageCitationEntry> {
  const map = new Map<string, PageCitationEntry>();
  for (const page of Object.values(CLASSICAL_PAGE_CITATIONS)) {
    for (const entry of page.entries) {
      if (!map.has(entry.id)) map.set(entry.id, entry);
    }
  }
  return map;
}

function textGroups(): Array<{ prefix: string; entries: readonly TextCitationEntry[] }> {
  return [
    { prefix: 'ghost-asura', entries: GHOST_ASURA_CITATIONS },
    { prefix: 'star-beasts', entries: STAR_BEASTS_CITATIONS },
    { prefix: 'taiji-3d', entries: TAIJI_3D_CITATIONS },
  ];
}

function sidecarQuote(id: string): string | null {
  const archive = sidecar as SidecarArchive;
  const entry = archive.entries?.[id];
  const quote = String(entry?.經 ?? '').trim();
  return quote ? quote : null;
}

const HUAINAN_MARKERS = ['東方，木也', '南方，火也', '中央，土也', '西方，金也', '北方，水也'] as const;

/** 只從已登記原文切出連續子字串，不改字、不加字。 */
export function huainanElementExcerpts(quote: string): string[] {
  const starts = HUAINAN_MARKERS.map((marker) => quote.indexOf(marker));
  if (starts.some((index) => index < 0)) return [];
  for (let i = 1; i < starts.length; i += 1) {
    if (!(starts[i] > starts[i - 1])) return [];
  }
  return starts.map((start, index) => {
    const end = index + 1 < starts.length ? starts[index + 1] : quote.length;
    return quote.slice(start, end);
  }).filter((excerpt) => excerpt && quote.includes(excerpt));
}

export function huainanElementExcerpt(quote: string, element: string): string {
  const order = ['木', '火', '土', '金', '水'];
  const index = order.indexOf(element);
  if (index < 0) return '';
  return huainanElementExcerpts(quote)[index] ?? '';
}

export function lookupRegisteredExplainSource(id: string): AsuraExplainRegistryHit | null {
  const page = pageEntriesById().get(id);
  if (page) {
    return {
      id: page.id,
      title: page.title,
      chapter: page.chapter,
      edition: page.edition,
      url: page.url,
      quotes: [],
      translations: [],
      tradition: traditionForPageId(page.id, page.note),
      registry: 'page-citation',
    };
  }

  for (const group of textGroups()) {
    for (let idx = 0; idx < group.entries.length; idx += 1) {
      const entry = group.entries[idx];
      const generatedId = `${group.prefix}-${idx + 1}`;
      if (id === generatedId || id === entry.href) {
        const quote = String(entry.quote ?? '').trim();
        const excerpts = quote ? huainanElementExcerpts(quote) : [];
        return {
          id: generatedId,
          title: entry.book.replace(/^《|》$/g, ''),
          chapter: entry.chapter,
          edition: entry.hrefLabel,
          url: entry.href,
          quotes: quote ? [quote, ...excerpts.filter((excerpt) => excerpt !== quote)] : [],
          translations: [],
          tradition: 'chinese-classic',
          registry: 'text-citation',
        };
      }
    }
  }

  if (expectedClassicalPassageIds().includes(id)) {
    const gate = getClassicalPassageSource(id);
    const side = sidecarQuote(id);
    if (!gate || !side || gate.經 !== side) return null;
    const edition = classicalWikisourceEdition();
    return {
      id,
      title: '周易注疏',
      chapter: `${gate.label}（段號 ${id}）`,
      edition,
      url: gate.url,
      quotes: [gate.經],
      translations: [],
      tradition: 'chinese-classic',
      registry: 'iching-450',
    };
  }

  return null;
}

export function honestyForMethod(method: AsuraExplainMethod | undefined): string | null {
  const key = method ?? 'classic';
  return ASURA_EXPLAIN_HONESTY[key];
}

export function isModernExplainMethod(method: AsuraExplainMethod | undefined): boolean {
  return Boolean(method && MODERN_METHODS.has(method));
}

export function registeredTextsForSource(hit: AsuraExplainRegistryHit): readonly string[] {
  return [...hit.quotes, ...hit.translations];
}

export function sourcedTextMatchesRegistry(entry: AsuraExplainSourcedText | null | undefined): boolean {
  if (!entry || typeof entry.sourceId !== 'string' || typeof entry.text !== 'string') return false;
  if (!entry.sourceId.trim() || !entry.text.trim()) return false;
  const hit = lookupRegisteredExplainSource(entry.sourceId);
  if (!hit) return false;
  return registeredTextsForSource(hit).includes(entry.text);
}

export type AsuraExplainValidationFailure =
  | 'opening'
  | 'missing-source'
  | 'missing-quote'
  | 'quote-mismatch'
  | 'empty-sources'
  | 'tradition-mismatch'
  | 'empty-conclusion'
  | 'conclusion-mismatch'
  | 'body-mismatch'
  | 'caller-honesty';

export type AsuraExplainValidationResult =
  | { ok: true }
  | { ok: false; reason: AsuraExplainValidationFailure };

function sourceHasQuote(source: AsuraExplainSourceInput): boolean {
  return typeof source.quote === 'string' && source.quote.trim().length > 0;
}

export function validateAsuraExplainCard(input: AsuraExplainCardInput): AsuraExplainValidationResult {
  if (input.opening !== ASURA_EXPLAIN_OPENING) {
    return { ok: false, reason: 'opening' };
  }

  if (Object.prototype.hasOwnProperty.call(input, 'honesty')) {
    return { ok: false, reason: 'caller-honesty' };
  }

  if (!Array.isArray(input.sources) || input.sources.length === 0) {
    return { ok: false, reason: 'empty-sources' };
  }

  const conclusion = input.conclusion;
  if (!conclusion || typeof conclusion.text !== 'string' || !conclusion.text.trim()) {
    return { ok: false, reason: 'empty-conclusion' };
  }
  if (!sourcedTextMatchesRegistry(conclusion)) {
    return { ok: false, reason: 'conclusion-mismatch' };
  }

  const body = input.body ?? [];
  for (const entry of body) {
    if (!sourcedTextMatchesRegistry(entry)) {
      return { ok: false, reason: 'body-mismatch' };
    }
  }

  const wordingParts = [input.opening, conclusion.text, ...body.map((entry) => entry.text)];
  for (const source of input.sources) {
    wordingParts.push(source.quote ?? '');
  }
  const honesty = honestyForMethod(input.method);
  if (honesty) wordingParts.push(honesty);
  assertAsuraExplainWording(wordingParts.join('\n'));

  for (const source of input.sources) {
    if (!sourceHasQuote(source)) {
      return { ok: false, reason: 'missing-quote' };
    }
    const hit = lookupRegisteredExplainSource(source.id);
    if (!hit) {
      return { ok: false, reason: 'missing-source' };
    }
    if (hit.quotes.length === 0) {
      return { ok: false, reason: 'missing-quote' };
    }
    if (!hit.quotes.includes(source.quote)) {
      return { ok: false, reason: 'quote-mismatch' };
    }
    if (source.tradition && source.tradition !== hit.tradition) {
      return { ok: false, reason: 'tradition-mismatch' };
    }
  }

  return { ok: true };
}

export function countRegistryEntriesWithoutQuote(): {
  pageCitationIds: number;
  pageCitationWithoutQuote: number;
  textCitationEntries: number;
  textCitationWithoutQuote: number;
  ichingPassages: number;
  ichingWithoutQuote: number;
} {
  const pageIds = [...pageEntriesById().values()];
  let textTotal = 0;
  let textMissing = 0;
  for (const group of textGroups()) {
    for (const entry of group.entries) {
      textTotal += 1;
      if (!String(entry.quote ?? '').trim()) textMissing += 1;
    }
  }
  const ichingIds = expectedClassicalPassageIds();
  let ichingMissing = 0;
  for (const id of ichingIds) {
    const gate = getClassicalPassageSource(id);
    const side = sidecarQuote(id);
    if (!gate || !side || gate.經 !== side) ichingMissing += 1;
  }
  return {
    pageCitationIds: pageIds.length,
    pageCitationWithoutQuote: pageIds.length,
    textCitationEntries: textTotal,
    textCitationWithoutQuote: textMissing,
    ichingPassages: ichingIds.length,
    ichingWithoutQuote: ichingMissing,
  };
}
