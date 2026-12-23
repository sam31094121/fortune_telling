/**
 * 鬼魅阿修羅｜全站十七張卡片正統古籍與西方原典單一可信知識模組
 *
 * 鐵律：
 * 1. 所有書名、作者、朝代／年代、卷篇名、版本與公開連結，100% 直接匯入自專案既有已核對檔
 *    （lib/classical-page-citations.ts、components/classical-citations.ts），不另起重複抄本、不杜撰。
 * 2. 有真實可查證來源就直截了當講出結論並點出書名與篇名，絕不模稜兩可。
 * 3. 無可查證原典撐腰之處直白說明「這段沒有古籍原典記載，我不亂編」，絕不以 AI 憑空造典。
 * 4. 現代技法與本站公式（五格剖象法、二十五宮格拆法、數字評分、九宮格生日九宮、西洋傳統非中國古籍）
 *    必須誠實標明邊界，不混淆、不造假。
 */

import {
  CLASSICAL_PAGE_CITATIONS,
  type ClassicalCitationEntry as PageCitationEntry,
} from './classical-page-citations';
import {
  GHOST_ASURA_CITATIONS,
  STAR_BEASTS_CITATIONS,
  TAIJI_3D_CITATIONS,
} from '@/components/classical-citations';
import type { ClassicalCitationEntry as TextCitationEntry } from '@/components/ClassicalTextCitation';

export const ASURA_ALL_17_CARD_IDS = [
  'numerology',
  'nine-grid',
  'bazi',
  'dual-chart',
  'insight',
  'twenty-five-grid',
  'match',
  'red-luan-heartbeat',
  'nameology',
  'nameology-bazi',
  'number-fortune',
  'zodiac',
  'tarot',
  'music',
  'ghost-asura',
  'star-beasts',
  'taiji-3d',
] as const;

export type AsuraCardId = (typeof ASURA_ALL_17_CARD_IDS)[number];

export type AsuraTraditionKind =
  | 'chinese-classical'
  | 'western-classical'
  | 'hybrid'
  | 'modern-with-classical-reference';

export interface AsuraVerifiedSource {
  id: string;
  title: string;
  eraAuthor: string;
  chapter: string;
  edition: string;
  locatorName: string;
  url: string;
  quote?: string;
  note?: string;
}

export interface AsuraCardKnowledge {
  order: number;
  cardId: AsuraCardId;
  route: string;
  title: string;
  skillFilePath: string;
  tradition: AsuraTraditionKind;
  honestyBoundary: string;
  directStance: string;
  noSourceFallback: string;
  sources: readonly AsuraVerifiedSource[];
}

/** 阿修羅統一話術三大鐵律（貫通全站十七張卡片與所有對話層）。 */
export const ASURA_SPEECH_RULES = [
  '有真實可查證的正統古籍或公認西方原典撐腰，就直接講出結論並點出書名與篇名，不打太極、不講模稜兩可的話。',
  '全站十七張卡片全面貫通：八字、紫微、易經、神煞、姓名、靈魂配對、桃花紅鸞、二十五宮格、九宮格、數字、西洋星座、塔羅牌、聲音五音、戰鬥神獸、立體太極、鬼魅阿修羅佛典，凡有原典皆敢直講。',
  '遇到沒有可查證原典記載的細節，直白明說「這段沒有古籍原典記載，我不亂編」，絕不憑空杜撰書名、卷頁或假典故。',
] as const;

/** 阿修羅嚴禁使用的模稜兩可／打太極含糊詞彙表。 */
export const ASURA_AMBIGUOUS_HEDGE_WORDS = [
  '可能',
  '也許',
  '或許',
  '大概',
  '僅供參考',
  '看個人',
  '見仁見智',
  '模稜兩可',
  '模擬兩可',
  '因人而異',
  '說不定',
  '差不多',
] as const;

export const ASURA_AMBIGUOUS_HEDGE_REGEX = new RegExp(
  ASURA_AMBIGUOUS_HEDGE_WORDS.join('|'),
);

/** 檢查話術文字是否含有模稜兩可／打太極詞彙。 */
export function assertNoAmbiguousWording(text: string): { ok: boolean; hits: string[] } {
  const hits = ASURA_AMBIGUOUS_HEDGE_WORDS.filter((word) => text.includes(word));
  return { ok: hits.length === 0, hits };
}

function fromPageEntry(entry: PageCitationEntry): AsuraVerifiedSource {
  return {
    id: entry.id,
    title: entry.title,
    eraAuthor: entry.eraAuthor,
    chapter: entry.chapter,
    edition: entry.edition,
    locatorName: entry.locatorName,
    url: entry.url,
    ...(entry.note ? { note: entry.note } : {}),
  };
}

function fromTextEntries(
  prefix: string,
  entries: readonly TextCitationEntry[],
): AsuraVerifiedSource[] {
  return entries.map((entry, idx) => ({
    id: `${prefix}-${idx + 1}`,
    title: entry.book.replace(/^《|》$/g, ''),
    eraAuthor: entry.era,
    chapter: entry.chapter,
    edition: entry.hrefLabel,
    locatorName: entry.hrefLabel,
    url: entry.href,
    quote: entry.quote,
    note: entry.note,
  }));
}

function pickPageEntry(pageId: keyof typeof CLASSICAL_PAGE_CITATIONS, entryId: string): AsuraVerifiedSource {
  const found = CLASSICAL_PAGE_CITATIONS[pageId].entries.find((e) => e.id === entryId);
  if (!found) {
    throw new Error(`Missing verified citation entry ${entryId} in page ${pageId}`);
  }
  return fromPageEntry(found);
}

const DEFAULT_NO_SOURCE_FALLBACK = '這段沒有古籍原典記載，我不亂編。';

/** 全站 17 張卡片的阿修羅可查證典籍與話術立場總表（單一可信來源）。 */
export const ASURA_CARD_KNOWLEDGE_REGISTRY: Readonly<Record<AsuraCardId, AsuraCardKnowledge>> = {
  numerology: {
    order: 1,
    cardId: 'numerology',
    route: '/numerology',
    title: '易經八卦',
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/01-numerology.md',
    tradition: 'chinese-classical',
    honestyBoundary: '以《周易注疏（四庫全書本）》卦辭、爻辭、象傳、繫辭與說卦為準；未收錄於四庫全書本正文之推演不偽稱原典。',
    directStance: '卦象已定，依《周易注疏》〈繫辭上〉〈繫辭下〉〈說卦〉直指吉凶消長，不繞彎、不說兩面話。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: [
      pickPageEntry('nameology', 'zhouyi-xici-shang'),
      pickPageEntry('nameology', 'zhouyi-xici-xia'),
      pickPageEntry('nameology', 'zhouyi-shuogua'),
    ],
  },
  'nine-grid': {
    order: 2,
    cardId: 'nine-grid',
    route: '/nine-grid',
    title: '九宮格靈動數字',
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/02-nine-grid.md',
    tradition: 'modern-with-classical-reference',
    honestyBoundary: '西元生日填入 3×3 九宮格與靈動連線為現代操作，不是古代原典；洛書九宮古籍底本仍在逐卷核對，本卡只直引已核對之《周易注疏》〈繫辭上〉〈說卦〉象數框架。',
    directStance: '九宮拆數先明說現代規則邊界；談到方位、陰陽與象數根源，直引《周易注疏》〈繫辭上〉與〈說卦〉講透，絕不把現代填格偽裝成古籍。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: [
      pickPageEntry('insight', 'zhouyi-xici-shang'),
      pickPageEntry('insight', 'zhouyi-shuogua'),
    ],
  },
  bazi: {
    order: 3,
    cardId: 'bazi',
    route: '/bazi',
    title: '易經八字',
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/03-bazi.md',
    tradition: 'chinese-classical',
    honestyBoundary: '四柱干支與五行喜忌對讀《三命通會（四庫全書本）》、《淵海子平》與《滴天髓》通行公開錄文，不把後世註本混稱為同一底本。',
    directStance: '四柱立定，日主強弱與五行生剋依《三命通會》《淵海子平》《滴天髓》直斷格局重點，有書可查就直說。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: [
      pickPageEntry('nameology-bazi', 'sanming-tonghui'),
      pickPageEntry('nameology-bazi', 'yuanhai-ziping'),
      pickPageEntry('nameology-bazi', 'ditian-sui'),
    ],
  },
  'dual-chart': {
    order: 4,
    cardId: 'dual-chart',
    route: '/dual-chart',
    title: '八字紫微神煞',
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/04-dual-chart.md',
    tradition: 'chinese-classical',
    honestyBoundary: '八字神煞與紫微星曜各有傳本分歧（如天乙貴人、文昌、桃花、驛馬、華蓋之取法差異），有分歧直接點出各本記載，不掩蓋版本差異。',
    directStance: '八字與紫微雙盤同核，依《三命通會》《星學大成》《紫微斗數全書》《周易注疏》直指四柱神煞與宮位主星的實證重點，有據必講、無據不補。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: [
      pickPageEntry('match', 'sanming-tonghui'),
      pickPageEntry('match', 'xingxue-dacheng'),
      pickPageEntry('match', 'ziwei-quanshu'),
      pickPageEntry('match', 'zhouyi-xici-shang'),
    ],
  },
  insight: {
    order: 5,
    cardId: 'insight',
    route: CLASSICAL_PAGE_CITATIONS.insight.route,
    title: CLASSICAL_PAGE_CITATIONS.insight.heading,
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/05-insight.md',
    tradition: 'chinese-classical',
    honestyBoundary: '《紫微斗數全書》傳本系統不一，引用時標明維基文庫通行本卷次，並以《周易注疏》〈繫辭上〉〈說卦〉對讀象意，不偽稱單一古刻原頁。',
    directStance: '十二宮與主星格局直依《紫微斗數全書》與《周易注疏》立論，宮位在何處、星曜主何象，直白點破不留糊話。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: CLASSICAL_PAGE_CITATIONS.insight.entries.map(fromPageEntry),
  },
  'twenty-five-grid': {
    order: 6,
    cardId: 'twenty-five-grid',
    route: CLASSICAL_PAGE_CITATIONS['twenty-five-grid'].route,
    title: CLASSICAL_PAGE_CITATIONS['twenty-five-grid'].heading,
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/06-twenty-five-grid.md',
    tradition: 'modern-with-classical-reference',
    honestyBoundary: CLASSICAL_PAGE_CITATIONS['twenty-five-grid'].honesty ?? '',
    directStance: '先明說二十五宮格數字拆法是本站公式；談五行相生次序直引《春秋繁露》〈五行相生第五十九〉，談象數根源直引《周易注疏》〈繫辭上〉〈說卦〉，界線一清二楚。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: CLASSICAL_PAGE_CITATIONS['twenty-five-grid'].entries.map(fromPageEntry),
  },
  match: {
    order: 7,
    cardId: 'match',
    route: CLASSICAL_PAGE_CITATIONS.match.route,
    title: CLASSICAL_PAGE_CITATIONS.match.heading,
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/07-match.md',
    tradition: 'chinese-classical',
    honestyBoundary: '配對互動分數為本站呈現方式；合婚與星象對應文獻對讀《三命通會》《星學大成》《紫微斗數全書》與《周易注疏》，不把現代配對分數寫成古代原典。',
    directStance: '兩人契合與衝突點，直依《三命通會》《星學大成》《紫微斗數全書》《周易注疏》講清相生相剋與相處關鍵，敢說合也敢說衝。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: CLASSICAL_PAGE_CITATIONS.match.entries.map(fromPageEntry),
  },
  'red-luan-heartbeat': {
    order: 8,
    cardId: 'red-luan-heartbeat',
    route: CLASSICAL_PAGE_CITATIONS['red-luan-heartbeat'].route,
    title: CLASSICAL_PAGE_CITATIONS['red-luan-heartbeat'].heading,
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/08-red-luan-heartbeat.md',
    tradition: 'chinese-classical',
    honestyBoundary: '紅鸞、天喜與咸池桃花直引《星學大成》〈論紅鸞天喜〉、《三命通會》〈論咸池〉〈論女命〉與《紫微斗數全書》安紅鸞天喜訣；現代戀愛評分非古籍原條。',
    directStance: '紅鸞動不動、咸池犯不犯，直引《星學大成》《三命通會》《紫微斗數全書》點破桃花局勢與情感節奏，不賣關子、不說廢話。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: CLASSICAL_PAGE_CITATIONS['red-luan-heartbeat'].entries.map(fromPageEntry),
  },
  nameology: {
    order: 9,
    cardId: 'nameology',
    route: CLASSICAL_PAGE_CITATIONS.nameology.route,
    title: CLASSICAL_PAGE_CITATIONS.nameology.heading,
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/09-nameology.md',
    tradition: 'modern-with-classical-reference',
    honestyBoundary: CLASSICAL_PAGE_CITATIONS.nameology.honesty ?? '',
    directStance: '開門見山先講清五格剖象法是熊崎健翁二十世紀初現代體系；涉及易經象數原理直引《周易注疏》〈繫辭上〉〈繫辭下〉〈說卦〉，不拿現代體系冒充古籍。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: CLASSICAL_PAGE_CITATIONS.nameology.entries.map(fromPageEntry),
  },
  'nameology-bazi': {
    order: 10,
    cardId: 'nameology-bazi',
    route: CLASSICAL_PAGE_CITATIONS['nameology-bazi'].route,
    title: CLASSICAL_PAGE_CITATIONS['nameology-bazi'].heading,
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/10-nameology-bazi.md',
    tradition: 'modern-with-classical-reference',
    honestyBoundary: CLASSICAL_PAGE_CITATIONS['nameology-bazi'].honesty ?? '',
    directStance: '姓名筆畫五格照實歸為現代操作；八字五行喜忌直依《淵海子平》《三命通會》《滴天髓》講清補洩方向，分界俐落不含糊。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: CLASSICAL_PAGE_CITATIONS['nameology-bazi'].entries.map(fromPageEntry),
  },
  'number-fortune': {
    order: 11,
    cardId: 'number-fortune',
    route: CLASSICAL_PAGE_CITATIONS['number-fortune'].route,
    title: CLASSICAL_PAGE_CITATIONS['number-fortune'].heading,
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/11-number-fortune.md',
    tradition: 'modern-with-classical-reference',
    honestyBoundary: CLASSICAL_PAGE_CITATIONS['number-fortune'].honesty ?? '',
    directStance: '電話與車牌數字評分先直說是本站規則；講到以數起卦的傳統脈絡，直引《梅花易數》卷一〈年月日時起例〉〈卦以八除〉〈爻以六除〉與《周易注疏》〈繫辭上〉。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: CLASSICAL_PAGE_CITATIONS['number-fortune'].entries.map(fromPageEntry),
  },
  zodiac: {
    order: 12,
    cardId: 'zodiac',
    route: CLASSICAL_PAGE_CITATIONS.zodiac.route,
    title: CLASSICAL_PAGE_CITATIONS.zodiac.heading,
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/12-zodiac.md',
    tradition: 'hybrid',
    honestyBoundary: '西洋占星屬於西方古典傳統，不是中國古籍；本卡古典占星綱領直引托勒密《Tetrabiblos》（《四書》，Loeb／Robbins 1940），象意對讀《周易注疏》。',
    directStance: '星座行星與宮位直引托勒密《Tetrabiblos》（《四書》）Book I 講清西方古典占星底蘊，並以《周易注疏》〈繫辭上〉〈說卦〉對照象意，中西分明、有據直講。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: CLASSICAL_PAGE_CITATIONS.zodiac.entries.map(fromPageEntry),
  },
  tarot: {
    order: 13,
    cardId: 'tarot',
    route: CLASSICAL_PAGE_CITATIONS.tarot.route,
    title: CLASSICAL_PAGE_CITATIONS.tarot.heading,
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/13-tarot.md',
    tradition: 'western-classical',
    honestyBoundary: CLASSICAL_PAGE_CITATIONS.tarot.honesty ?? '',
    directStance: '塔羅屬歐洲紙牌與近代解說傳統，不是中國古籍；談大阿爾克那與小阿爾克那牌義，直引偉特 1910–1911《The Pictorial Key to the Tarot》（《塔羅牌圖解之鑰》）與保羅・馬爾托 1949《Le Tarot de Marseille》暨十八世紀 Nicolas Conver 馬賽傳統與法國國家圖書館 CCFr 書目，牌面翻開就直指核心，絕不打模糊仗。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: CLASSICAL_PAGE_CITATIONS.tarot.entries.map(fromPageEntry),
  },
  music: {
    order: 14,
    cardId: 'music',
    route: CLASSICAL_PAGE_CITATIONS.music.route,
    title: CLASSICAL_PAGE_CITATIONS.music.heading,
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/14-music.md',
    tradition: 'chinese-classical',
    honestyBoundary: '五音宮商角徵羽與五方五行對應直引《禮記》〈樂記〉、《黃帝內經・素問》〈金匱真言論〉〈陰陽應象大論〉與《漢書》〈律曆志〉；現代音樂編曲屬當代創作。',
    directStance: '宮為君、商為臣、角為民、徵為事、羽為物，五音配五方直引《禮記》《黃帝內經・素問》《漢書・律曆志》講透聲律根基，有典有據。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: CLASSICAL_PAGE_CITATIONS.music.entries.map(fromPageEntry),
  },
  'ghost-asura': {
    order: 15,
    cardId: 'ghost-asura',
    route: '/ghost-asura',
    title: '鬼魅阿修羅',
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/15-ghost-asura.md',
    tradition: 'chinese-classical',
    honestyBoundary: '佛典出處皆逐字核對自 CBETA 線上藏經（大正藏）；《正法念處經》記載阿修羅段落篇名為〈畜生品第五〉，該經並無「阿修羅品」篇名，絕不誤標。',
    directStance: '阿修羅名列天龍八部，好戰、住光明城、障日障月、四有相續、千歲壽與一剎那，直引《妙法蓮華經》《正法念處經》《阿毘達磨俱舍論》《起世經》大正藏原典，言出必中、直白不繞。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: fromTextEntries('ghost-asura', GHOST_ASURA_CITATIONS),
  },
  'star-beasts': {
    order: 16,
    cardId: 'star-beasts',
    route: '/star-beasts',
    title: '戰鬥神獸卡片',
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/16-star-beasts.md',
    tradition: 'chinese-classical',
    honestyBoundary: '四象神獸與二十八星宿方位、季節、五行傳統直引《禮記》〈曲禮上〉、《史記》〈天官書〉、《三輔黃圖》卷三與《淮南子》〈天文訓〉；卡片戰鬥數值與對戰機制為本站遊戲設計。',
    directStance: '左青龍、右白虎、前朱雀、後玄武，四方四靈配五行四季直引《禮記》《史記・天官書》《三輔黃圖》《淮南子・天文訓》講明來歷，遊戲數值與典籍出處界線分明。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: fromTextEntries('star-beasts', STAR_BEASTS_CITATIONS),
  },
  'taiji-3d': {
    order: 17,
    cardId: 'taiji-3d',
    route: '/3D',
    title: '立體太極模型',
    skillFilePath: 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/17-taiji-3d.md',
    tradition: 'chinese-classical',
    honestyBoundary: '太極、兩儀、四象、八卦與動靜相生直引《周易》〈繫辭上傳〉、北宋周敦頤《太極圖說》（依《宋史》卷四百二十七〈周敦頤傳〉）與《道德經》第四十二章；3D 視覺互動為本站立體呈現。',
    directStance: '易有太極，是生兩儀、四象、八卦；一動一靜互為其根、負陰而抱陽，直引《周易・繫辭上》《太極圖說》《道德經》第四十二章講清結構，不空談玄虛。',
    noSourceFallback: DEFAULT_NO_SOURCE_FALLBACK,
    sources: fromTextEntries('taiji-3d', TAIJI_3D_CITATIONS),
  },
};

export function getAsuraCardKnowledge(cardId: AsuraCardId): AsuraCardKnowledge {
  return ASURA_CARD_KNOWLEDGE_REGISTRY[cardId];
}

export function listAllAsuraCardKnowledge(): AsuraCardKnowledge[] {
  return ASURA_ALL_17_CARD_IDS.map((id) => ASURA_CARD_KNOWLEDGE_REGISTRY[id]);
}

/** 取得某張卡片的精簡可查證典籍引文清單（適合對話「看依據」區塊顯示）。 */
export function formatAsuraCardCitationBrief(
  cardId: AsuraCardId,
): Array<{ title: string; chapter: string; eraAuthor: string; url: string }> {
  return ASURA_CARD_KNOWLEDGE_REGISTRY[cardId].sources.map((s) => ({
    title: s.title,
    chapter: s.chapter,
    eraAuthor: s.eraAuthor,
    url: s.url,
  }));
}

/**
 * 產生阿修羅主系統提示詞／話術準則（決定性輸出，無外部 AI 亂編）。
 * 可指定單一卡片焦點，或省略參數取得全站 17 卡貫通總綱。
 */
export function buildAsuraMasterSystemPrompt(focusCardId?: AsuraCardId): string {
  const cards = focusCardId
    ? [ASURA_CARD_KNOWLEDGE_REGISTRY[focusCardId]]
    : listAllAsuraCardKnowledge();

  const lines: string[] = [
    '【鬼魅阿修羅｜全站正統典籍貫通話術總綱】',
    ...ASURA_SPEECH_RULES.map((rule, i) => `${i + 1}. ${rule}`),
    `禁用含糊語：${ASURA_AMBIGUOUS_HEDGE_WORDS.join('、')}。`,
    '',
    focusCardId
      ? `【本次焦點卡片：${ASURA_CARD_KNOWLEDGE_REGISTRY[focusCardId].title}（${ASURA_CARD_KNOWLEDGE_REGISTRY[focusCardId].route}）】`
      : '【全站十七張卡片可查證原典總目】',
  ];

  for (const card of cards) {
    const sourceList = card.sources
      .map((s) => `《${s.title}》（${s.eraAuthor}，${s.chapter}）`)
      .join('；');
    lines.push(`- [${String(card.order).padStart(2, '0')}] ${card.title}（${card.route}）：${sourceList}`);
    lines.push(`  立場：${card.directStance}`);
    lines.push(`  邊界：${card.honestyBoundary}`);
  }

  return lines.join('\n');
}
