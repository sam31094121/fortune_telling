/**
 * 技能貫通層（Skill Hub）— 統一解析入口 resolveSkillScene
 *
 * 給定「已產生的二十五宮格結果」＋「場景」，回傳該場景唯一負責模組產生的話術；全部委派既有模組，不重算、不改寫。
 * 閘門：宮格沒過獨立驗算（assertVerifiedTwentyFiveGrid＋recomputeTwentyFiveGridVerified）＝ BLOCKED，不出任何話術。
 * 禁詞：每一句都再過阿修羅既有禁詞檢查（asuraTwelveCoreForbiddenHits）；命中＝BLOCKED（不上線）。
 * 永遠不丟例外：任何異常都轉成 BLOCKED＋原因碼。
 * 去重：同時叫多個場景（resolveSkillBundle）時，相同句子只保留先出現的場景（依呼叫端給的順序），避免互相重複。
 */
import { assertVerifiedTwentyFiveGrid, recomputeTwentyFiveGridVerified, type TwentyFiveGridResult } from '../twenty-five-grid/engine';
import { buildTwentyFiveGridAsura } from '../twenty-five-grid/asura';
import { buildLifeCodes } from '../twenty-five-grid/life-codes';
import { buildTwentyFiveGridTwelveCore } from '../twenty-five-grid/asura-twelve-core';
import { buildAsuraThreeThemes, type AsuraSourceKind } from '../twenty-five-grid/asura-three-themes';
import { asuraTwelveCoreForbiddenHits } from '../asura/twelve-core-reading';
import { pickAsuraWisdom, ASURA_TWELVE_REALM_WISDOM_ORIGIN } from '../asura/twelve-realm-wisdom';
import type { AsuraCoreId } from '../asura/twelve-core-four-realms';
import { SKILL_HUB_MODULE, SKILL_HUB_VERSION, getSkillHubEntry, type SkillHubScene, type SkillHubStatus } from './registry';

export interface SkillHubLine {
  /** 給客戶看的句子（由負責模組產生，本層不改寫）。 */
  readonly text: string;
  readonly sourceKind: AsuraSourceKind;
  /** 出處標籤；沒有可核原文一律是「來源待核」或平台／使用者原創標示，絕不寫成「出自」除非原模組已核對。 */
  readonly sourceLabel: string;
  /** 小標（例如 你自己／聽看行／投胎出生密碼）。 */
  readonly tag?: string;
  readonly quote?: string;
}

export interface SkillHubOptions {
  /** 只有 realm-wisdom 需要：依當事人真實處境挑的核心（不得十二全選）。 */
  coreIds?: readonly AsuraCoreId[];
}

export type SkillHubResult =
  | {
      status: 'OK'; module: typeof SKILL_HUB_MODULE; version: typeof SKILL_HUB_VERSION;
      scene: SkillHubScene; entryId: string; entryStatus: SkillHubStatus; statusLabel: string; provisional: boolean;
      lines: SkillHubLine[]; note?: string;
    }
  | { status: 'BLOCKED'; module: typeof SKILL_HUB_MODULE; version: typeof SKILL_HUB_VERSION; scene: string; reasons: string[] };

const blocked = (scene: string, reasons: string[]): SkillHubResult => ({ status: 'BLOCKED', module: SKILL_HUB_MODULE, version: SKILL_HUB_VERSION, scene, reasons });

/** 閘門：只有獨立驗算通過才放行。 */
export function skillHubGridGate(g: TwentyFiveGridResult | null | undefined): { ok: true } | { ok: false; reasons: string[] } {
  if (!g) return { ok: false, reasons: ['GRID_MISSING'] };
  try {
    assertVerifiedTwentyFiveGrid(g);
    if (g.verified !== true || !recomputeTwentyFiveGridVerified(g)) return { ok: false, reasons: ['GRID_NOT_VERIFIED'] };
  } catch { return { ok: false, reasons: ['GRID_NOT_VERIFIED'] }; }
  // 加嚴（只比對、不計算）：話術會讀 firstRow／commonSum／lineSums，這些欄位必須和已驗證的矩陣一致，否則不放行。
  try {
    const row0 = g.matrix[0];
    const same = Array.isArray(g.firstRow) && Array.isArray(row0) && g.firstRow.length === row0.length && g.firstRow.every((v, i) => v === row0[i]);
    if (!same) return { ok: false, reasons: ['GRID_FIELDS_INCONSISTENT'] };
  } catch { return { ok: false, reasons: ['GRID_FIELDS_INCONSISTENT'] }; }
  return { ok: true };
}

function gridOverviewLines(g: TwentyFiveGridResult): { lines: SkillHubLine[]; note: string } {
  const a = buildTwentyFiveGridAsura(g);
  return {
    lines: a.lines.map((l) => ({ text: l.text, sourceKind: 'PLATFORM' as const, sourceLabel: a.label + '｜' + l.basis, tag: l.mode })),
    note: a.note,
  };
}

function lifeCodeLines(g: TwentyFiveGridResult): SkillHubLine[] | null {
  const c = buildLifeCodes(g);
  if (!c) return null;
  const L = '二十五宮格引擎已驗證輸出（唯讀）';
  const line = (tag: string, text: string): SkillHubLine => ({ text, sourceKind: 'ENGINE', sourceLabel: L, tag });
  return [
    line('投胎出生密碼', c.birthCode.map((x) => x.display + x.element).join('・') + '（' + c.calc.parts + '；' + c.calc.digits + '）'),
    line('影響生命密碼', c.lifeCode.display + '（' + c.calc.total + '）'),
    line('終身幸運密碼', c.luckyCode.display + c.luckyCode.element),
  ];
}

export function resolveSkillScene(grid: TwentyFiveGridResult | null | undefined, scene: SkillHubScene | string, options: SkillHubOptions = {}): SkillHubResult {
  const entry = getSkillHubEntry(String(scene));
  if (!entry) return blocked(String(scene), ['SCENE_UNKNOWN']);
  const gate = skillHubGridGate(grid);
  if (!gate.ok) return blocked(entry.scenes[0], gate.reasons);
  const g = grid as TwentyFiveGridResult;
  const sc = entry.scenes[0];
  try {
    let lines: SkillHubLine[] = [];
    let note: string | undefined;
    switch (entry.id) {
      case 'grid-overview': { const r = gridOverviewLines(g); lines = r.lines; note = r.note; break; }
      case 'life-codes': {
        const l = lifeCodeLines(g);
        if (!l) return blocked(sc, ['LIFE_CODES_UNAVAILABLE']);
        lines = l; break;
      }
      case 'twelve-core': {
        const r = buildTwentyFiveGridTwelveCore(g);
        if (r.status !== 'OK') return blocked(sc, r.reasons);
        lines = r.segments.map((s) => ({
          text: s.text, sourceKind: s.category === '宗教或哲學觀點' ? ('USER_ORIGINAL' as const) : ('ENGINE' as const),
          sourceLabel: s.basis, tag: s.stageLabel + '｜' + s.category,
        }));
        note = r.note; break;
      }
      case 'three-themes': {
        const r = buildAsuraThreeThemes(g);
        if (r.status !== 'OK') return blocked(sc, r.reasons);
        lines = r.themes.flatMap((t) => t.lines.map((l) => ({ text: l.text, sourceKind: l.sourceKind, sourceLabel: l.sourceLabel, tag: t.title, ...(l.quote ? { quote: l.quote } : {}) })));
        note = r.note; break;
      }
      case 'realm-wisdom': {
        const ids = options.coreIds ?? [];
        if (!ids.length) return blocked(sc, ['WISDOM_CORE_SELECTION_REQUIRED']);
        let picked;
        try { picked = pickAsuraWisdom(ids); } catch { return blocked(sc, ['WISDOM_NO_MECHANICAL_FULL_SET']); }
        if (!picked.length) return blocked(sc, ['WISDOM_CORE_UNKNOWN']);
        lines = picked.map((w) => ({ text: w.name + '：' + w.line + '。', sourceKind: 'USER_ORIGINAL' as const, sourceLabel: ASURA_TWELVE_REALM_WISDOM_ORIGIN.label, tag: w.name }));
        break;
      }
      default: return blocked(sc, ['SCENE_UNKNOWN']);
    }
    if (!lines.length) return blocked(sc, ['EMPTY_RESULT']);
    const hits = lines.flatMap((l) => asuraTwelveCoreForbiddenHits(l.text + (l.tag ?? '')));
    if (hits.length) return blocked(sc, hits.map((h) => 'FORBIDDEN_TERM:' + h));
    return {
      status: 'OK', module: SKILL_HUB_MODULE, version: SKILL_HUB_VERSION, scene: sc, entryId: entry.id, entryStatus: entry.status,
      statusLabel: entry.statusLabel, provisional: entry.status === 'PROVISIONAL_PENDING_REFINE' || entry.status === 'DRAFT', lines, ...(note ? { note } : {}),
    };
  } catch {
    return blocked(sc, ['RESOLVER_ERROR']);
  }
}

export interface SkillHubBundle { scenes: SkillHubResult[]; duplicatesDropped: { scene: string; text: string; keptIn: string }[] }

/** 同時叫多個場景：依給定順序，重複句子只保留先出現者（不改任何句子）。 */
export function resolveSkillBundle(grid: TwentyFiveGridResult | null | undefined, scenes: readonly (SkillHubScene | string)[], options: SkillHubOptions = {}): SkillHubBundle {
  const seen = new Map<string, string>();
  const duplicatesDropped: SkillHubBundle['duplicatesDropped'] = [];
  const out: SkillHubResult[] = [];
  for (const sc of scenes) {
    const r = resolveSkillScene(grid, sc, options);
    if (r.status !== 'OK') { out.push(r); continue; }
    const lines = r.lines.filter((l) => {
      const first = seen.get(l.text);
      if (first) { duplicatesDropped.push({ scene: r.scene, text: l.text, keptIn: first }); return false; }
      seen.set(l.text, r.scene);
      return true;
    });
    out.push({ ...r, lines });
  }
  return { scenes: out, duplicatesDropped };
}
