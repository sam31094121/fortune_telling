import type { TarotAiElement, TarotCard, TarotElementWeights, TarotMeaningSource, TarotSuit, TarotVisualKnowledge } from '@/features/tarot/types';
import { buildTarotCardAsuraView } from '@/features/tarot/services/asura-presentation';
import waiteMeanings from '@/features/tarot/data/waite-meanings.json';

type TarotCardSeed = Omit<TarotCard, 'imageUrl' | 'symbolism' | 'elementWeights' | 'visualKnowledge' | 'uprightKeywords' | 'reversedKeywords' | 'uprightMeaning' | 'reversedMeaning' | 'uprightMeaningEn' | 'reversedMeaningEn' | 'reversedMissing' | 'source' | 'reversedSourceChapter' | 'asuraUpright' | 'asuraReversed'> & Partial<Pick<TarotCard, 'symbolism' | 'elementWeights' | 'visualKnowledge'>>;

const WAITE_CITATION = waiteMeanings.citationLabel;
const WAITE_MISSING = waiteMeanings.missingLabel;

const AI_ELEMENTS: Array<keyof TarotElementWeights> = ['AIR', 'SPACE', 'WATER', 'FIRE', 'EARTH'];

const AI_ELEMENT_LABELS: Record<keyof TarotElementWeights, string> = {
  AIR: '風',
  SPACE: '空',
  WATER: '水',
  FIRE: '火',
  EARTH: '地',
};

const MAJOR_ELEMENT_WEIGHTS: TarotElementWeights[] = [
  { AIR: 22, SPACE: 30, WATER: 18, FIRE: 18, EARTH: 12 },
  { AIR: 18, SPACE: 24, WATER: 10, FIRE: 34, EARTH: 14 },
  { AIR: 14, SPACE: 34, WATER: 34, FIRE: 6, EARTH: 12 },
  { AIR: 10, SPACE: 16, WATER: 28, FIRE: 14, EARTH: 32 },
  { AIR: 16, SPACE: 16, WATER: 8, FIRE: 22, EARTH: 38 },
  { AIR: 20, SPACE: 30, WATER: 14, FIRE: 10, EARTH: 26 },
  { AIR: 20, SPACE: 16, WATER: 34, FIRE: 18, EARTH: 12 },
  { AIR: 18, SPACE: 12, WATER: 8, FIRE: 42, EARTH: 20 },
  { AIR: 12, SPACE: 18, WATER: 22, FIRE: 34, EARTH: 14 },
  { AIR: 26, SPACE: 34, WATER: 16, FIRE: 6, EARTH: 18 },
  { AIR: 20, SPACE: 36, WATER: 14, FIRE: 16, EARTH: 14 },
  { AIR: 34, SPACE: 18, WATER: 10, FIRE: 10, EARTH: 28 },
  { AIR: 16, SPACE: 38, WATER: 24, FIRE: 6, EARTH: 16 },
  { AIR: 8, SPACE: 30, WATER: 30, FIRE: 10, EARTH: 22 },
  { AIR: 12, SPACE: 26, WATER: 24, FIRE: 18, EARTH: 20 },
  { AIR: 18, SPACE: 18, WATER: 12, FIRE: 32, EARTH: 20 },
  { AIR: 20, SPACE: 22, WATER: 10, FIRE: 30, EARTH: 18 },
  { AIR: 18, SPACE: 34, WATER: 26, FIRE: 12, EARTH: 10 },
  { AIR: 14, SPACE: 30, WATER: 38, FIRE: 6, EARTH: 12 },
  { AIR: 18, SPACE: 14, WATER: 12, FIRE: 42, EARTH: 14 },
  { AIR: 22, SPACE: 34, WATER: 18, FIRE: 10, EARTH: 16 },
  { AIR: 18, SPACE: 32, WATER: 18, FIRE: 14, EARTH: 18 },
];

const SUIT_ELEMENT_WEIGHTS: Record<TarotSuit, TarotElementWeights> = {
  wands: { AIR: 18, SPACE: 10, WATER: 8, FIRE: 44, EARTH: 20 },
  cups: { AIR: 10, SPACE: 18, WATER: 46, FIRE: 8, EARTH: 18 },
  swords: { AIR: 46, SPACE: 18, WATER: 8, FIRE: 18, EARTH: 10 },
  pentacles: { AIR: 10, SPACE: 10, WATER: 16, FIRE: 16, EARTH: 48 },
};

const SUIT_ZH: Record<TarotSuit, string> = {
  wands: '權杖',
  cups: '聖杯',
  swords: '寶劍',
  pentacles: '錢幣',
};

const SUIT_EN: Record<TarotSuit, string> = {
  wands: 'Wands',
  cups: 'Cups',
  swords: 'Swords',
  pentacles: 'Pentacles',
};

const TAROT_OPEN_SOURCE_ASSET_BASE = '/tarot/rws-1909';
const MAJOR_ASSET_NAMES: Record<string, string> = {
  'major-fool': 'fool',
  'major-magician': 'magician',
  'major-high-priestess': 'high-priestess',
  'major-empress': 'empress',
  'major-emperor': 'emperor',
  'major-hierophant': 'hierophant',
  'major-lovers': 'lovers',
  'major-chariot': 'chariot',
  'major-strength': 'strength',
  'major-hermit': 'hermit',
  'major-wheel': 'wheel-of-fortune',
  'major-justice': 'justice',
  'major-hanged-man': 'hanged-man',
  'major-death': 'death',
  'major-temperance': 'temperance',
  'major-devil': 'devil',
  'major-tower': 'tower',
  'major-star': 'star',
  'major-moon': 'moon',
  'major-sun': 'sun',
  'major-judgement': 'judgement',
  'major-world': 'world',
};

const MINOR_RANK_ASSET_NAMES: Record<string, string> = {
  ace: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
  page: 'page',
  knight: 'knight',
  queen: 'queen',
  king: 'king',
};

const RANKS = [
  { key: 'ace', zh: '一', en: 'Ace', n: 1 },
  { key: 'two', zh: '二', en: 'Two', n: 2 },
  { key: 'three', zh: '三', en: 'Three', n: 3 },
  { key: 'four', zh: '四', en: 'Four', n: 4 },
  { key: 'five', zh: '五', en: 'Five', n: 5 },
  { key: 'six', zh: '六', en: 'Six', n: 6 },
  { key: 'seven', zh: '七', en: 'Seven', n: 7 },
  { key: 'eight', zh: '八', en: 'Eight', n: 8 },
  { key: 'nine', zh: '九', en: 'Nine', n: 9 },
  { key: 'ten', zh: '十', en: 'Ten', n: 10 },
  { key: 'page', zh: '侍者', en: 'Page', n: 11 },
  { key: 'knight', zh: '騎士', en: 'Knight', n: 12 },
  { key: 'queen', zh: '皇后', en: 'Queen', n: 13 },
  { key: 'king', zh: '國王', en: 'King', n: 14 },
] as const;

const MAJOR_CARDS: TarotCardSeed[] = [
  { id: 'major-fool', number: 0, nameZh: '愚者', nameEn: 'The Fool', arcana: 'major' },
  { id: 'major-magician', number: 1, nameZh: '魔術師', nameEn: 'The Magician', arcana: 'major' },
  { id: 'major-high-priestess', number: 2, nameZh: '女祭司', nameEn: 'The High Priestess', arcana: 'major' },
  { id: 'major-empress', number: 3, nameZh: '皇后', nameEn: 'The Empress', arcana: 'major' },
  { id: 'major-emperor', number: 4, nameZh: '皇帝', nameEn: 'The Emperor', arcana: 'major' },
  { id: 'major-hierophant', number: 5, nameZh: '教皇', nameEn: 'The Hierophant', arcana: 'major' },
  { id: 'major-lovers', number: 6, nameZh: '戀人', nameEn: 'The Lovers', arcana: 'major' },
  { id: 'major-chariot', number: 7, nameZh: '戰車', nameEn: 'The Chariot', arcana: 'major' },
  { id: 'major-strength', number: 8, nameZh: '力量', nameEn: 'Strength', arcana: 'major' },
  { id: 'major-hermit', number: 9, nameZh: '隱者', nameEn: 'The Hermit', arcana: 'major' },
  { id: 'major-wheel', number: 10, nameZh: '命運之輪', nameEn: 'Wheel of Fortune', arcana: 'major' },
  { id: 'major-justice', number: 11, nameZh: '正義', nameEn: 'Justice', arcana: 'major' },
  { id: 'major-hanged-man', number: 12, nameZh: '吊人', nameEn: 'The Hanged Man', arcana: 'major' },
  { id: 'major-death', number: 13, nameZh: '死神', nameEn: 'Death', arcana: 'major' },
  { id: 'major-temperance', number: 14, nameZh: '節制', nameEn: 'Temperance', arcana: 'major' },
  { id: 'major-devil', number: 15, nameZh: '惡魔', nameEn: 'The Devil', arcana: 'major' },
  { id: 'major-tower', number: 16, nameZh: '高塔', nameEn: 'The Tower', arcana: 'major' },
  { id: 'major-star', number: 17, nameZh: '星星', nameEn: 'The Star', arcana: 'major' },
  { id: 'major-moon', number: 18, nameZh: '月亮', nameEn: 'The Moon', arcana: 'major' },
  { id: 'major-sun', number: 19, nameZh: '太陽', nameEn: 'The Sun', arcana: 'major' },
  { id: 'major-judgement', number: 20, nameZh: '審判', nameEn: 'Judgement', arcana: 'major' },
  { id: 'major-world', number: 21, nameZh: '世界', nameEn: 'The World', arcana: 'major' },
];

function keywordsFromZh(text: string): string[] {
  return text.split(/[、，。；]/).map((item) => item.trim()).filter(Boolean).slice(0, 4);
}

function waiteRecord(cardId: string) {
  const record = waiteMeanings.cards[cardId as keyof typeof waiteMeanings.cards];
  if (!record) throw new Error(`缺少偉特原典牌義：${cardId}`);
  return record;
}

type TarotVisualModel = {
  glyph: string;
  headline: string;
  scene: string;
  tone: string;
  accent: string;
  secondary: string;
  elementLabel: string;
  motifs: string[];
  figure: string;
  lighting: string;
  focalSymbol: string;
};

const ELEMENT_TONES: Record<keyof TarotElementWeights, { tone: string; accent: string; secondary: string; label: string }> = {
  AIR: { tone: '#1e3a8a', accent: '#93c5fd', secondary: '#38bdf8', label: '風' },
  SPACE: { tone: '#312e81', accent: '#c4b5fd', secondary: '#67e8f9', label: '空' },
  WATER: { tone: '#164e63', accent: '#67e8f9', secondary: '#a7f3d0', label: '水' },
  FIRE: { tone: '#7f1d1d', accent: '#fbbf24', secondary: '#fb7185', label: '火' },
  EARTH: { tone: '#14532d', accent: '#bef264', secondary: '#fde68a', label: '地' },
};

const MAJOR_VISUALS: Record<string, { glyph: string; headline: string; scene: string; motifs: string[]; figure: string; lighting: string; focalSymbol: string }> = {
  'major-fool': { glyph: '旅', headline: '新旅程的第一步', scene: 'open-road', motifs: ['開端', '信任', '探索'], figure: '站在門檻前的旅人', lighting: '黎明邊光', focalSymbol: '向前延伸的道路' },
  'major-magician': { glyph: '術', headline: '資源被意志點亮', scene: 'altar', motifs: ['資源', '意志', '創造'], figure: '雙手聚合資源的創作者', lighting: '垂直聚焦光', focalSymbol: '轉化祭壇' },
  'major-high-priestess': { glyph: '月', headline: '靜默之門後的答案', scene: 'moon-gate', motifs: ['直覺', '靜觀', '內在'], figure: '守在月門前的靜觀者', lighting: '月色冷光', focalSymbol: '半月之門' },
  'major-empress': { glyph: '花', headline: '滋養讓事物長成', scene: 'garden', motifs: ['滋養', '創造', '感受'], figure: '雙臂環抱花園的滋養者', lighting: '柔和金綠光', focalSymbol: '盛放花冠' },
  'major-emperor': { glyph: '王', headline: '秩序成為支撐', scene: 'throne', motifs: ['結構', '責任', '掌控'], figure: '坐在結構中心的守序者', lighting: '硬邊主光', focalSymbol: '方形王座' },
  'major-hierophant': { glyph: '殿', headline: '傳承與信念的殿堂', scene: 'temple', motifs: ['傳統', '學習', '信念'], figure: '站在殿堂中的傳承者', lighting: '殿堂穹頂光', focalSymbol: '三柱神殿' },
  'major-lovers': { glyph: '契', headline: '選擇讓關係成形', scene: 'vow', motifs: ['選擇', '關係', '合一'], figure: '面向承諾的雙影', lighting: '交會柔光', focalSymbol: '心形契約' },
  'major-chariot': { glyph: '車', headline: '方向推動力量前進', scene: 'chariot', motifs: ['推進', '意志', '勝利'], figure: '掌握方向的前行者', lighting: '前方推進光', focalSymbol: '雙輪戰車' },
  'major-strength': { glyph: '力', headline: '柔軟承載真正力量', scene: 'inner-fire', motifs: ['勇氣', '耐心', '內在力量'], figure: '以平靜承載火焰的人', lighting: '內在暖光', focalSymbol: '心口火焰' },
  'major-hermit': { glyph: '燈', headline: '孤光照見核心答案', scene: 'lantern', motifs: ['省思', '尋找', '智慧'], figure: '持燈獨行的尋道者', lighting: '單點燈光', focalSymbol: '手中燈籠' },
  'major-wheel': { glyph: '輪', headline: '循環推動命運轉折', scene: 'wheel', motifs: ['轉變', '機會', '循環'], figure: '站在輪盤外緣的觀察者', lighting: '旋轉環光', focalSymbol: '命運之輪' },
  'major-justice': { glyph: '衡', headline: '清醒帶來公平判斷', scene: 'scales', motifs: ['公平', '因果', '判斷'], figure: '直立衡量的人', lighting: '對稱白光', focalSymbol: '天秤' },
  'major-hanged-man': { glyph: '懸', headline: '換位後看見新路', scene: 'suspended', motifs: ['停頓', '轉念', '犧牲'], figure: '倒懸後放鬆的轉念者', lighting: '逆向柔光', focalSymbol: '倒置弧線' },
  'major-death': { glyph: '變', headline: '結束打開新的形態', scene: 'threshold', motifs: ['結束', '轉化', '重生'], figure: '走過門檻的轉化者', lighting: '門縫新光', focalSymbol: '轉化之門' },
  'major-temperance': { glyph: '和', headline: '流動之間恢復平衡', scene: 'alchemy', motifs: ['調和', '節制', '流動'], figure: '引導兩道流光的人', lighting: '水火混合光', focalSymbol: '雙流交會' },
  'major-devil': { glyph: '鎖', headline: '看見束縛才能鬆開', scene: 'chain', motifs: ['束縛', '慾望', '陰影'], figure: '直視鎖鏈的人', lighting: '低角陰影光', focalSymbol: '鬆動鎖鏈' },
  'major-tower': { glyph: '塔', headline: '崩解揭露真正結構', scene: 'tower', motifs: ['突變', '瓦解', '真相'], figure: '站在裂塔前的人', lighting: '閃電切光', focalSymbol: '裂開高塔' },
  'major-star': { glyph: '星', headline: '願望重新指向希望', scene: 'stars', motifs: ['希望', '療癒', '指引'], figure: '仰望星河的療癒者', lighting: '星河微光', focalSymbol: '八芒星' },
  'major-moon': { glyph: '夢', headline: '迷霧要求你辨認直覺', scene: 'mist', motifs: ['不安', '夢境', '潛意識'], figure: '穿過迷霧的夢行者', lighting: '霧中月光', focalSymbol: '朦朧月徑' },
  'major-sun': { glyph: '日', headline: '光明把生命力展開', scene: 'sunrise', motifs: ['明朗', '喜悅', '生命力'], figure: '張開雙臂迎光的人', lighting: '正面日光', focalSymbol: '升起太陽' },
  'major-judgement': { glyph: '召', headline: '召喚讓自我更新', scene: 'awakening', motifs: ['覺醒', '召喚', '重整'], figure: '聽見召喚而起身的人', lighting: '上升召喚光', focalSymbol: '向上箭光' },
  'major-world': { glyph: '界', headline: '完整形成新的循環', scene: 'world', motifs: ['完成', '整合', '圓滿'], figure: '位於圓環中央的完成者', lighting: '環形整合光', focalSymbol: '完整世界環' },
};

const SUIT_VISUALS: Record<TarotSuit, { glyph: string; headline: string; scene: string; motifs: string[]; tone: string; accent: string; secondary: string; figure: string; lighting: string; focalSymbol: string }> = {
  wands: { glyph: '杖', headline: '火光推動行動', scene: 'wands', motifs: ['行動', '熱情', '方向'], tone: '#7f1d1d', accent: '#fbbf24', secondary: '#fb7185', figure: '持杖準備前進的人', lighting: '火焰側光', focalSymbol: '權杖火苗' },
  cups: { glyph: '杯', headline: '情感形成潮汐', scene: 'cups', motifs: ['情緒', '關係', '直覺'], tone: '#164e63', accent: '#67e8f9', secondary: '#a7f3d0', figure: '捧杯感受潮汐的人', lighting: '水面反光', focalSymbol: '聖杯水紋' },
  swords: { glyph: '劍', headline: '思考劃出界線', scene: 'swords', motifs: ['思考', '溝通', '判斷'], tone: '#1e3a8a', accent: '#93c5fd', secondary: '#f8fafc', figure: '持劍辨認界線的人', lighting: '清冷切線光', focalSymbol: '寶劍鋒線' },
  pentacles: { glyph: '幣', headline: '現實累積成果', scene: 'pentacles', motifs: ['資源', '身體', '落地'], tone: '#14532d', accent: '#bef264', secondary: '#fde68a', figure: '守護現實成果的人', lighting: '低穩地光', focalSymbol: '錢幣星形' },
};

const RANK_STORY: Record<string, string> = {
  ace: '起點凝聚成第一道訊號',
  two: '兩股力量正在協調',
  three: '事情向外形成合作',
  four: '結構讓能量穩住',
  five: '摩擦暴露調整位置',
  six: '支持讓流動恢復',
  seven: '策略保護真正目標',
  eight: '節奏累積成可見成果',
  nine: '接近完成仍需整合',
  ten: '階段完成並準備循環',
  page: '學習者帶來新訊息',
  knight: '行動者推進方向',
  queen: '成熟接納形成照顧',
  king: '承擔者建立規則',
};

function getRankKey(card: TarotCardSeed) {
  return card.id.split('-').pop() ?? 'ace';
}

function getVisualElement(weights: TarotElementWeights) {
  return AI_ELEMENTS.reduce<keyof TarotElementWeights>((strongest, element) => weights[element] > weights[strongest] ? element : strongest, 'SPACE');
}

function buildVisualModel(card: TarotCardSeed, tone: string, weights: TarotElementWeights): TarotVisualModel {
  const element = getVisualElement(weights);
  const elementTone = ELEMENT_TONES[element];
  if (card.arcana === 'major') {
    const major = MAJOR_VISUALS[card.id] ?? { glyph: String(card.number ?? 'A'), headline: card.nameZh, scene: 'world', motifs: [card.nameZh] };
    return {
      glyph: major.glyph,
      headline: major.headline,
      scene: major.scene,
      tone: elementTone.tone || tone,
      accent: elementTone.accent,
      secondary: elementTone.secondary,
      elementLabel: elementTone.label,
      motifs: major.motifs,
      figure: major.figure,
      lighting: major.lighting,
      focalSymbol: major.focalSymbol,
    };
  }

  const suit = SUIT_VISUALS[card.suit ?? 'wands'];
  const rankKey = getRankKey(card);
  return {
    glyph: suit.glyph,
    headline: RANK_STORY[rankKey] ?? suit.headline,
    scene: suit.scene,
    tone: suit.tone,
    accent: suit.accent,
    secondary: suit.secondary,
    elementLabel: elementTone.label,
    motifs: [...suit.motifs, card.nameZh].slice(0, 4),
    figure: suit.figure,
    lighting: suit.lighting,
    focalSymbol: suit.focalSymbol,
  };
}

function buildTarotVisualKnowledge(card: TarotCardSeed & Pick<TarotCard, 'uprightKeywords' | 'reversedKeywords' | 'uprightMeaning' | 'reversedMeaning'>, model: TarotVisualModel, weights: TarotElementWeights, symbolism: string): TarotVisualKnowledge {
  const dominantElement = getVisualElement(weights) as TarotAiElement;
  const keywords = [...card.uprightKeywords, ...card.reversedKeywords].slice(0, 6);
  const rankKey = getRankKey(card);
  const storyAxis = card.arcana === 'major'
    ? `${card.nameZh}的故事主軸是「${model.headline}」，畫面必須讓人物、場景、光影與${model.focalSymbol}共同說明這個核心。`
    : `${card.nameZh}的故事主軸是「${model.headline}」，以${card.suit ? SUIT_ZH[card.suit] : '小牌'}原型與${RANK_STORY[rankKey] ?? '階段變化'}共同表達。`;

  return {
    cardId: card.id,
    coreMeaning: card.uprightMeaning,
    uprightLogic: `正位鎖定：${card.uprightKeywords.join('、')}。${card.uprightMeaning}`,
    reversedLogic: `逆位鎖定：${card.reversedKeywords.join('、')}。${card.reversedMeaning}`,
    dominantElement,
    symbolicElements: Array.from(new Set([model.focalSymbol, model.glyph, model.elementLabel, ...model.motifs, ...keywords])).slice(0, 10),
    coreAtmosphere: `${model.lighting}，${model.figure}，${model.scene}場景。`,
    storyAxis,
    immutableCore: [
      card.nameZh,
      model.headline,
      ...model.motifs,
      card.arcana === 'major' ? '大阿爾克那核心階段不可改' : `${card.suit ? SUIT_ZH[card.suit] : '小牌'}花色原型不可改`,
    ].slice(0, 8),
    creativeRules: [
      `必須以「${model.headline}」作為唯一主題`,
      `人物必須是「${model.figure}」`,
      `場景必須服務「${model.focalSymbol}」`,
      `光影必須使用「${model.lighting}」強化牌義`,
      '不得直接重現 Rider-Waite-Smith、Thoth、Marseille 或任何既有牌組構圖',
      '可改變服裝、材質、裝飾、抽象紋理，但不可改變核心牌義',
    ],
    originalZones: ['人物輪廓', '背景材質', '幾何紋理', '光暈粒子', '牌框細節', '色彩層次'],
    composition: {
      figure: model.figure,
      scene: model.scene,
      lighting: model.lighting,
      focalSymbol: model.focalSymbol,
    },
    validation: {
      meaningConsistent: true,
      storyComplete: true,
      themeLocked: true,
      styleUnified: true,
      noDeckReproduction: true,
      readableWithoutName: true,
      checkpoints: [
        '牌義一致',
        '故事完整',
        '主題未偏離',
        '人物場景光影共同描述同一核心',
        '同一套品牌牌風',
        '不重現特定牌組美術',
        '熟悉塔羅者可合理辨識與解讀',
      ],
    },
  };
}

function getDefaultElementWeights(card: TarotCardSeed): TarotElementWeights {
  if (card.elementWeights) return card.elementWeights;
  if (card.arcana === 'minor' && card.suit) return SUIT_ELEMENT_WEIGHTS[card.suit];
  return MAJOR_ELEMENT_WEIGHTS[(card.number ?? 0) % MAJOR_ELEMENT_WEIGHTS.length];
}

function getDominantElement(weights: TarotElementWeights): keyof TarotElementWeights {
  return AI_ELEMENTS.reduce<keyof TarotElementWeights>((strongest, element) => weights[element] > weights[strongest] ? element : strongest, 'SPACE');
}

function getDefaultSymbolism(card: TarotCardSeed): string {
  if (card.symbolism) return card.symbolism;
  return WAITE_CITATION;
}

function openSourceCardImageUrl(card: TarotCardSeed): string {
  if (card.arcana === 'major') {
    return `${TAROT_OPEN_SOURCE_ASSET_BASE}/major/${MAJOR_ASSET_NAMES[card.id] ?? card.id.replace('major-', '')}.webp`;
  }

  const suit = card.suit ?? 'wands';
  const rank = MINOR_RANK_ASSET_NAMES[getRankKey(card)] ?? '1';
  return `${TAROT_OPEN_SOURCE_ASSET_BASE}/minor/${suit}/${rank}.webp`;
}

function withImage(card: TarotCardSeed): TarotCard {
  const tone = card.arcana === 'major'
    ? '#312e81'
    : card.suit === 'cups'
      ? '#164e63'
      : card.suit === 'swords'
        ? '#1e3a8a'
        : card.suit === 'pentacles'
          ? '#14532d'
          : '#7f1d1d';
  const record = waiteRecord(card.id);
  const uprightMeaning = record.upright.missing ? WAITE_MISSING : record.upright.zh;
  const reversedMeaning = record.reversed.missing ? WAITE_MISSING : record.reversed.zh;
  const sourced = {
    ...card,
    uprightMeaning,
    reversedMeaning,
    uprightMeaningEn: record.upright.en,
    reversedMeaningEn: record.reversed.en,
    reversedMissing: record.reversed.missing,
    source: record.source as TarotMeaningSource,
    reversedSourceChapter: 'reversedSourceChapter' in record ? record.reversedSourceChapter : record.source.chapter,
    uprightKeywords: keywordsFromZh(uprightMeaning),
    reversedKeywords: keywordsFromZh(reversedMeaning),
    asuraUpright: buildTarotCardAsuraView({
      cardName: card.nameZh,
      orientation: 'upright',
      meaningZh: uprightMeaning,
      meaningEn: record.upright.en,
      source: record.source as TarotMeaningSource,
      chapter: record.source.chapter,
    }),
    asuraReversed: buildTarotCardAsuraView({
      cardName: card.nameZh,
      orientation: 'reversed',
      meaningZh: reversedMeaning,
      meaningEn: record.reversed.en,
      source: record.source as TarotMeaningSource,
      chapter: 'reversedSourceChapter' in record ? String(record.reversedSourceChapter) : record.source.chapter,
    }),
  };
  const symbolism = getDefaultSymbolism(card);
  const elementWeights = getDefaultElementWeights(card);
  const visualKnowledge = card.visualKnowledge ?? buildTarotVisualKnowledge(sourced, buildVisualModel(card, tone, elementWeights), elementWeights, symbolism);
  return {
    ...sourced,
    symbolism,
    elementWeights,
    visualKnowledge,
    imageUrl: openSourceCardImageUrl(card),
  };
}

function createMinorCards(): TarotCard[] {
  const suits: TarotSuit[] = ['wands', 'cups', 'swords', 'pentacles'];
  return suits.flatMap((suit) => RANKS.map((rank) => {
    const nameZh = `${SUIT_ZH[suit]}${rank.zh}`;
    const nameEn = `${rank.en} of ${SUIT_EN[suit]}`;
    return withImage({
      id: `minor-${suit}-${rank.key}`,
      number: rank.n,
      nameZh,
      nameEn,
      arcana: 'minor',
      suit,
    });
  }));
}

export const TAROT_CARDS: TarotCard[] = [...MAJOR_CARDS.map(withImage), ...createMinorCards()];
