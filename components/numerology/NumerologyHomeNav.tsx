'use client';

import Link from 'next/link';
import { useInterfaceLanguage } from '@/components/InterfaceLanguage';
import type { InterfaceLanguage } from '@/lib/interface-languages';
import styles from '@/app/numerology/numerology-visual.module.css';

const HOME_COPY: Record<InterfaceLanguage, string> = {
  'zh-Hant': '返回首頁',
  'zh-Hans': '返回首页',
  en: 'Back to home',
  ja: 'ホームに戻る',
  ko: '홈으로 돌아가기',
};

/** 易經八卦頁外層導覽：只提供返回首頁，不改 DaishiCard。 */
export default function NumerologyHomeNav() {
  const { language } = useInterfaceLanguage();
  const label = HOME_COPY[language] ?? HOME_COPY['zh-Hant'];
  return (
    <nav className={styles.nav} aria-label={label}>
      <Link href="/" className={styles.homeLink}>
        <span aria-hidden="true" className={styles.homeMark}>⌂</span>
        {label}
      </Link>
    </nav>
  );
}
