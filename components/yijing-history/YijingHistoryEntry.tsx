'use client';

import Link from 'next/link';
import { useInterfaceLanguage } from '@/components/InterfaceLanguage';
import type { InterfaceLanguage } from '@/lib/interface-languages';
import styles from '@/app/numerology/numerology-visual.module.css';

const COPY: Record<InterfaceLanguage, { title: string; hint: string }> = {
  'zh-Hant': {
    title: '易經真實完整歷史故事',
    hint: '先讀九千年演變，再回來占卦。本頁只講歷史，不保證吉凶。',
  },
  'zh-Hans': {
    title: '易经真实完整历史故事',
    hint: '先读九千年演变，再回来占卦。本页只讲历史，不保证吉凶。',
  },
  en: {
    title: 'Full verified history of the I Ching',
    hint: 'Read the nine-thousand-year history first, then return to cast. This page covers history only and does not promise outcomes.',
  },
  ja: {
    title: '易経の検証済み通史',
    hint: 'まず九千年の変遷を読み、それから占筮に戻ります。この頁は歴史だけを扱い、吉凶は保証しません。',
  },
  ko: {
    title: '주역의 검증된 역사',
    hint: '먼저 구천 년의 변천을 읽은 뒤 점괘로 돌아갑니다. 이 페이지는 역사만 다루며 길흉을 보장하지 않습니다.',
  },
};

/** 易經八卦頁外層入口：不改 DaishiCard 既有文案與邏輯。 */
export default function YijingHistoryEntry() {
  const { language } = useInterfaceLanguage();
  const copy = COPY[language] ?? COPY['zh-Hant'];
  return (
    <Link href="/yijing-history" className={styles.historyCapsule} aria-label={`${copy.title}。${copy.hint}`}>
      <span className={styles.capsuleTitle}>{copy.title}</span>
      <span aria-hidden="true" className={styles.capsuleArrow}>➜</span>
    </Link>
  );
}
