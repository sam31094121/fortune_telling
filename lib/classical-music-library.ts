import manifest from '@/public/audio/classical/tracks-manifest.json';

export type ClassicalCategory = 'relaxation' | 'epic';
export type FiveElement = '木' | '火' | '土' | '金' | '水';
export type ListenerAgeGroup = 'young' | 'middle' | 'senior';

export interface ClassicalTrack {
  order: number;
  id: string;
  category: ClassicalCategory;
  file: string;
  url: string;
  title: string;
  composer: string;
  performer: string;
  sourcePage: string;
  sourceCredit: string;
  compositionCopyright: string;
  recordingLicense: string;
  listeningFeel: string;
  layerType: string;
  layerNote: string;
  comfortScore: number;
  elements: FiveElement[];
  ageGroups: ListenerAgeGroup[];
  styles: string[];
  scenes: string[];
  durationSec: number;
  integratedLufs: number;
  truePeakDbtp: number;
}

export interface PersonalizedTrackQuery {
  element?: string | null;
  ageGroup?: string | null;
  style?: string | null;
  mood?: string | null;
}

export interface PersonalizedTrackResult {
  input: {
    element: FiveElement | null;
    ageGroup: ListenerAgeGroup | null;
    style: string | null;
    mood: string | null;
    category: ClassicalCategory | null;
  };
  selected: ClassicalTrack;
  reasons: string[];
  alternatives: ClassicalTrack[];
}

export const CLASSICAL_MUSIC_BASE = '/audio/classical';

export const CLASSICAL_CORE_AESTHETIC = {
  principle: manifest.coreAesthetic.layerConcept,
  ultimateGoal: manifest.coreAesthetic.highestGoal,
  rejectRule: manifest.coreAesthetic.rejectRule,
} as const;

export const CLASSICAL_TRACKS: ClassicalTrack[] = manifest.tracks.map((t) => ({
  order: t.order,
  id: t.id,
  category: t.category as ClassicalCategory,
  file: t.file,
  url: `${CLASSICAL_MUSIC_BASE}/${t.file}`,
  title: t.title,
  composer: t.composer,
  performer: t.performer,
  sourcePage: t.sourcePage,
  sourceCredit: t.sourceCredit,
  compositionCopyright: t.compositionCopyright,
  recordingLicense: t.recordingLicense,
  listeningFeel: t.listeningFeel,
  layerType: t.layerType,
  layerNote: t.layerNote,
  comfortScore: t.comfortScore,
  elements: t.elements as FiveElement[],
  ageGroups: t.ageGroups as ListenerAgeGroup[],
  styles: t.styles,
  scenes: t.scenes,
  durationSec: t.measured.durationSec,
  integratedLufs: t.measured.integratedLufs,
  truePeakDbtp: t.measured.truePeakDbtp,
}));

export interface ElementSignature {
  element: FiveElement;
  mood: string;
  tone: string;
  relaxationPrimary: ClassicalTrack;
  relaxationSecondary: ClassicalTrack;
  epicPrimary: ClassicalTrack;
}

interface ElementSignatureRaw {
  氣質: string;
  relaxationPrimary: string;
  relaxationSecondary: string;
  epicPrimary: string;
}

const ELEMENT_SIGNATURES = (manifest.personalization as unknown as { elementSignature: Record<FiveElement, ElementSignatureRaw> })
  .elementSignature;
const ELEMENT_TONES = manifest.personalization.elementTone as Record<FiveElement, string>;

export function getElementSignature(element: FiveElement): ElementSignature {
  const sig = ELEMENT_SIGNATURES[element];
  return {
    element,
    mood: sig.氣質,
    tone: ELEMENT_TONES[element],
    relaxationPrimary: getClassicalTrackById(sig.relaxationPrimary),
    relaxationSecondary: getClassicalTrackById(sig.relaxationSecondary),
    epicPrimary: getClassicalTrackById(sig.epicPrimary),
  };
}

export const CARD_BGM_ASSIGNMENTS = {
  home: {
    cardName: '全站共用背景音（首頁系統）',
    route: '/',
    trackId: 'bach-air-on-the-g-string',
    reason: '雙層疊合（厚實低音弦樂＋溫柔高音旋律），穩重柔和且久聽放鬆。',
  },
  'ghost-asura': {
    cardName: '鬼魅阿修羅',
    route: '/ghost-asura',
    trackId: 'holst-planets-mars',
    reason: '厚實基底由輕而重穩步推進，莊嚴大氣但不刺耳、不轟耳。',
  },
  tarot: {
    cardName: '古老塔羅牌',
    route: '/tarot',
    trackId: 'satie-gymnopedie-no1',
    reason: '單層溫柔慢板鋼琴，取代舊 piano.mp3，起伏舒緩、舒適度 10/10。',
  },
  music: {
    cardName: '易經聲音歌曲',
    route: '/music',
    trackId: 'bach-air-on-the-g-string',
    reason: '完整接入 13 首公領域古典樂庫與金木水火土五行專屬個人化選曲（依八字五行、年齡層與情境自動配對）。',
  },
} as const;

export function getClassicalTrackById(id: string): ClassicalTrack {
  return CLASSICAL_TRACKS.find((t) => t.id === id) ?? CLASSICAL_TRACKS[0];
}

const ELEMENT_ALIAS: Record<string, FiveElement> = {
  '木': '木',
  wood: '木',
  '火': '火',
  fire: '火',
  '土': '土',
  earth: '土',
  '金': '金',
  metal: '金',
  '水': '水',
  water: '水',
};

const AGE_ALIAS: Record<string, ListenerAgeGroup> = {
  young: 'young',
  '年輕': 'young',
  '青年': 'young',
  '少年': 'young',
  middle: 'middle',
  '中壯年': 'middle',
  '中年': 'middle',
  '壯年': 'middle',
  senior: 'senior',
  '長輩': 'senior',
  '長者': 'senior',
  '年長': 'senior',
  '老年': 'senior',
};

const EPIC_WORDS = ['震撼', '莊嚴', '氣勢', '開場', '神獸', '戰鬥', '史詩', 'epic', 'battle', 'opening', 'grand'];
const RELAX_WORDS = ['放鬆', '靜心', '命盤', '閱讀', '柔和', '冥想', 'relax', 'calm', 'meditation', 'reading'];
const SENIOR_EPIC_EXCLUDE = new Set(['beethoven-symphony-no5-mvt1', 'wagner-ride-of-the-valkyries']);

function resolveAlias<T extends string>(map: Record<string, T>, value?: string | null): T | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return map[trimmed.toLowerCase()] ?? map[trimmed] ?? null;
}

function resolveCategory(style?: string | null, mood?: string | null): ClassicalCategory | null {
  const text = [style, mood].filter(Boolean).join(' ').toLowerCase();
  if (!text) return null;
  if (EPIC_WORDS.some((w) => text.includes(w.toLowerCase()))) return 'epic';
  if (RELAX_WORDS.some((w) => text.includes(w.toLowerCase()))) return 'relaxation';
  return null;
}

type PrefTable = Record<string, Record<ClassicalCategory, string[]>>;

export function selectPersonalizedClassicalTrack(query: PersonalizedTrackQuery = {}): PersonalizedTrackResult {
  const element = resolveAlias(ELEMENT_ALIAS, query.element);
  const ageGroup = resolveAlias(AGE_ALIAS, query.ageGroup);
  const category = resolveCategory(query.style, query.mood);
  const elementPref = manifest.personalization.elementPreference as PrefTable;
  const agePref = manifest.personalization.agePreference as PrefTable;

  const scored = CLASSICAL_TRACKS.map((track) => {
    let score = 0;
    const reasons: string[] = [];

    if (category) {
      if (track.category === category) {
        score += 100;
        reasons.push(`情境類別相符（${category === 'relaxation' ? '放鬆舒緩' : '莊嚴厚實'}）`);
      } else {
        score -= 100;
      }
    }

    if (element) {
      if (track.elements.includes(element)) {
        score += 10;
        reasons.push(`八字五行「${element}」氣質相合`);
      }
      const pref = elementPref[element]?.[track.category] ?? [];
      const idx = pref.indexOf(track.id);
      if (idx >= 0) {
        score += 6 - idx;
        reasons.push(`五行「${element}」優先序第 ${idx + 1}`);
        // 五行主推薦：偏好序第 1 首額外 +30（長輩震撼類除外，仍以舒適度優先）
        if (idx === 0 && !(ageGroup === 'senior' && track.category === 'epic')) {
          score += 30;
          reasons.push(`五行「${element}」專屬主推薦`);
        }
      }
    }

    if (ageGroup === 'senior' && track.category === 'epic') {
      if (SENIOR_EPIC_EXCLUDE.has(track.id)) {
        score -= 20;
        reasons.push('長輩模式排除強弱起伏過大的曲目');
      }
      score += track.comfortScore * 6;
      reasons.push('長輩聽感優先選擇厚實平穩曲目');
    } else if (ageGroup) {
      if (track.ageGroups.includes(ageGroup)) {
        score += 4;
        reasons.push(`符合年齡層聽感習慣`);
      }
      const pref = agePref[ageGroup]?.[track.category] ?? [];
      const idx = pref.indexOf(track.id);
      if (idx >= 0) {
        score += 5 - idx;
      }
    }

    score += track.comfortScore * 0.1;
    return { score, tie: -track.order, track, reasons };
  });

  scored.sort((a, b) => b.score - a.score || b.tie - a.tie);
  const best = scored[0];

  return {
    input: {
      element,
      ageGroup,
      style: query.style ?? null,
      mood: query.mood ?? null,
      category,
    },
    selected: best.track,
    reasons: best.reasons.length > 0 ? best.reasons : ['依溫柔＋厚實、舒服放鬆標準預設配對'],
    alternatives: scored.slice(1, 3).map((x) => x.track),
  };
}
