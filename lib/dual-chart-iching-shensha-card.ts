/**
 * 特星神煞卡的後端檢視：八字核心與神煞延伸算完後，在後端決定每一柱要顯示什麼。
 * 前端 ShenShaCard 只照印這份結果，不再自行過濾、判斷待確認或組句。
 * 只可使用型別匯入：測試會用 transpile 直接載入本檔。
 */
import type { BaziShenShaItem } from './bazi/engine';
import type { ShenShaTone } from './iching-shensha-teacher-readings';

export type ShenShaCardPillar = 'year' | 'month' | 'day' | 'hour';
const ALL: ShenShaCardPillar[] = ['year', 'month', 'day', 'hour'];
const CARD_ORDER: ShenShaCardPillar[] = ['year', 'month', 'day', 'hour'];
const LABEL: Record<ShenShaCardPillar, string> = { year: '年柱', month: '月柱', day: '日柱', hour: '時柱' };

/**
 * 各規則實際會落在哪幾柱（與 lib/bazi/engine.ts computeShenSha、lib/dual-chart-shensha.ts 的查柱範圍一致）。
 * 未完成的規則只讓它查得到的柱位顯示「待確認」，不拖累其他柱。
 * 不在表內的規則一律視為四柱皆查，寧可多標待確認，也不冒充未命中。
 */
export const SHENSHA_INSPECTED_PILLARS: Record<string, ShenShaCardPillar[]> = {
  tianyi: ALL, wenchang: ALL, yima: ALL, jiangxing: ALL, muyu: ALL,
  tiande: ALL, yuede: ALL, tiandehe: ALL, xueren: ALL, fude: ['month', 'day', 'hour'], fuyin: ALL,
  taohua: ['year', 'month', 'hour'], gejiao: ['year', 'month', 'hour'], ripo: ['year', 'month', 'hour'],
  huagai: ['year', 'month', 'hour'], yangren: ['year', 'month', 'hour'],
  longde: ['month', 'day', 'hour'], tiangou: ['month', 'day', 'hour'], wugui: ['month', 'day', 'hour'],
  jinkui: ['month', 'day', 'hour'], zaisha: ['month', 'day', 'hour'], liue: ['month', 'day', 'hour'],
  yuepo: ['year', 'day', 'hour'],
  yuanchen: ['hour'], tiantu: ['hour'], waiTaohua: ['hour'],
  kuigang: ['day'], kongwang: ['year', 'month', 'hour'], jinyu: ALL, xuetang: ALL, hongyan: ALL,
  suipo: ['month', 'day', 'hour'], yuekong: ALL, jielu: ['hour'], tianzhuan: ['day'], dizhuan: ['day'], shiling: ['day'], ride: ['day'], rigui: ['day'],
  panan: ['year', 'month', 'hour'], anlu: ALL, jinshenDay: ['day'], tuishen: ['day'], gonglu: ['day', 'hour'],
  sangmen: ['month', 'day', 'hour'], baihu: ['month', 'day', 'hour'], bingfu: ['month', 'day', 'hour'], pima: ['month', 'day', 'hour'],
  yuedehe: ALL, feiren: ['year', 'month', 'hour'], jinshen: ['day', 'hour'], bazhuan: ['day', 'hour'], yinyangSha: ['day'], jiuchou: ['day'], liuxiu: ['day'],
  guoyin: ALL, tianchu: ALL, liuxia: ALL, sanqi: ALL, wangshen: ALL,
  tianshe: ['day'], yinyangChacuo: ['day'], guluan: ['day'], shieDabai: ['day'], sifei: ['day'],
  lushen: ALL, tianyiDoctor: ['year', 'day', 'hour'], jiesha: ['month', 'day', 'hour'], guchen: ['month', 'day', 'hour'], guasu: ['month', 'day', 'hour'],
};

/** reference＝依太極紫微易經派取法（本站自家一派），尚無原典頁碼；前端以＊標註。 */
/** 四柱格子與逐項細看共用的跳轉錨點（後端給，前端不自己組）。 */
export const shenShaItemAnchor = (pillar: ShenShaCardPillar, id: string) => `shensha-item-${pillar}-${id}`;
export interface ShenShaCardHit { displayOnlyName?: boolean; id: string; name: string; rule: string; sourceLabel: string; reference: boolean; tone: ShenShaTone | null; anchor: string }
export interface ShenShaCardColumn {
  pillar: ShenShaCardPillar;
  label: string;
  state: 'HIT' | 'NONE' | 'PENDING';
  hits: ShenShaCardHit[];
  /** 本柱仍待確認的規則名稱（有命中時也可能另有待確認項）。 */
  pendingNames: string[];
  /** 無命中時顯示的字：待確認／—；有命中時為 null。 */
  emptyText: string | null;
  /** 有命中但本柱另有規則未完成時的補充說明。 */
  note: string | null;
}
export interface ShenShaCardView {
  state: 'received' | 'partial' | 'unavailable';
  notice: string | null;
  unavailableNotice?: string | null;
  referenceNotice?: string | null;
  /** 卡片底部說明：資料從哪裡衍生、＊代表什麼。 */
  footnote: string | null;
  columns: ShenShaCardColumn[];
}

interface CoverageLike { id: string; name: string; status: string }
type CardItem = Omit<BaziShenShaItem, 'source'> & { source?: BaziShenShaItem['source']; supplementaryOnly?: boolean; supplementaryEvidence?: { version: string; sourceUrl: string; rule: string }[] };
interface SpecialStarsLike { byPillar?: Partial<Record<ShenShaCardPillar, CardItem[]>>; coverage?: CoverageLike[]; raw?: unknown; unavailableRules?: { id: string; name: string; status: 'BLOCKED_SOURCE'; reason: string }[] }

const DONE = new Set(['MATCHED', 'NOT_MATCHED']);

export function buildShenShaCardView(stars: SpecialStarsLike | undefined, coreReady: boolean, pillarMismatches?: string[], toneOf: (id: string) => ShenShaTone | null = () => null): ShenShaCardView {
  const complete = Boolean(stars && Array.isArray(stars.raw) && Array.isArray(stars.coverage) && stars.coverage.length
    && ALL.every(key => Array.isArray(stars.byPillar?.[key])));
  if (!complete) return { state: 'unavailable', notice: '神煞資料尚未完整，暫不能判斷有無結果。', footnote: null, columns: [] };
  const pending = coreReady ? stars!.coverage!.filter(item => !DONE.has(item.status)) : [];
  const pendingFor = (key: ShenShaCardPillar) => pending
    .filter(item => (SHENSHA_INSPECTED_PILLARS[item.id] ?? ALL).includes(key)).map(item => item.name);

  const columns = CARD_ORDER.map((key): ShenShaCardColumn => {
    const hits = coreReady ? stars!.byPillar![key]!.map(hit => ({
      displayOnlyName: Boolean(hit.supplementaryOnly), id: hit.id, name: hit.name, rule: hit.supplementaryEvidence ? (hit.supplementaryOnly ? hit.supplementaryEvidence.map(item=>item.rule) : [hit.rule,...hit.supplementaryEvidence.map(item => item.rule)]).join('；') : hit.rule,
      sourceLabel: hit.supplementaryOnly ? (hit.id === 'muku' ? '子平真詮印13–14明文墓庫通根三組；未冒稱全面核定' : ['tiantu', 'bazhuan', 'yinyangSha'].includes(hit.id) ? '三命通會卷三原頁起例；版本及位置見後端推導，未冒稱全面核定' : 'Starcrawler官方公開現代參考（非古籍核定；版本及連結見推導）') : hit.id === 'xueren' ? '血刃現代參考取法（各命中版本見推導，非古籍核定）' : hit.source ? `${hit.source.title}，${/^\d/.test(hit.source.printedPage) ? `印頁${hit.source.printedPage}` : hit.source.printedPage}${hit.supplementaryEvidence?.length ? '；另有現代參考命中，見推導' : ''}` : '太極紫微易經派取法（原典頁碼待補）',
      reference: !hit.source || Boolean(hit.supplementaryEvidence?.length),
      tone: hit.supplementaryOnly ? null : toneOf(hit.id),
      anchor: hit.id === 'xueren' || hit.supplementaryOnly ? '' : shenShaItemAnchor(key, hit.id),
    })) : [];
    const pendingNames = coreReady ? pendingFor(key) : [];
    const state = hits.length ? 'HIT' : !coreReady || pendingNames.length ? 'PENDING' : 'NONE';
    return {
      pillar: key, label: LABEL[key], state, hits, pendingNames,
      emptyText: state === 'HIT' ? null : state === 'PENDING' ? '待確認' : '—',
      note: hits.length && pendingNames.length ? `另有${pendingNames.join('、')}待確認` : null,
    };
  });

  const notice = pillarMismatches?.length ? `八字與紫微四柱不一致，神煞暫不判定。${pillarMismatches.join('；')}。`
    : !coreReady ? '基礎四柱尚未通過驗證，神煞暫不判定。'
    : pending.length ? `部分項目尚未完成，不代表沒有神煞。待確認：${pending
      .map(item => `${item.name}（${(SHENSHA_INSPECTED_PILLARS[item.id] ?? ALL).map(p => LABEL[p]).join('、')}）`).join('、')}。`
    : null;
  const hasReference = columns.some(col => col.hits.some(hit => hit.reference));
  const hasBloodblade = columns.some(col => col.hits.some(hit => hit.id === 'xueren'));
  const referenceNotice = hasBloodblade ? '血刃＊採問真月支法及Starcrawler年／日支法，逐法判定，非古籍核定。' : null;
  const footnote = coreReady ? `神煞由已核對一致的八字、紫微四柱衍生。${hasReference ? `${hasBloodblade ? '其餘' : ''}標＊者依本站太極紫微易經派取法，原典頁碼待補。` : ''}` : null;
  const unavailableNotice = stars?.unavailableRules?.length
    ? stars.unavailableRules.map(item => `${item.name}尚未提供：${item.reason}`).join('；') : null;
  // state 描述既有判定集的送達；未啟用項獨立披露，不改下游既有放行語義。
  return { state: !coreReady || pending.length ? 'partial' : 'received', notice, unavailableNotice, referenceNotice, footnote, columns };
}
