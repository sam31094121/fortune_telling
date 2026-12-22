'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import HomeTranslatedText from '@/components/HomeTranslatedText';
import { useInterfaceLanguage } from '@/components/InterfaceLanguage';
import dualChartEntryStyles from '../dual-chart-entry.module.css';
import { DUAL_CHART_PASSWORD_REQUIRED } from '@/lib/dual-chart-password-toggle';
import '../home-leather.css';
import styles from './standalone.module.css';

/**
 * 與首頁 app/page.tsx 的「紫微八字神煞」入口卡完全相同的結構與 class，
 * 外層也沿用首頁的 app-bg ＞ main ＞ #home-eight-card-route ＞ .home-feature-stack，
 * 讓所有首頁卡片樣式原封不動套用，外觀與首頁一致。首頁本身不動。
 */
export default function ZiweiBaziShenshaCard() {
  const { language: readingLanguage, copy: readingCopy } = useInterfaceLanguage();

  // 與首頁相同：觸控時讓卡片進入按下狀態，按鈕顯示按下的顏色。
  useEffect(() => {
    let pressed: Element | null = null;
    const release = () => { pressed?.classList.remove('is-pressed'); pressed = null; };
    const press = (e: Event) => {
      const card = (e.target as Element | null)?.closest?.('#home-eight-card-route .home-feature-launch');
      if (!card) return;
      release();
      pressed = card;
      card.classList.add('is-pressed');
    };
    document.addEventListener('touchstart', press, { passive: true });
    document.addEventListener('touchend', release, { passive: true });
    document.addEventListener('touchcancel', release, { passive: true });
    window.addEventListener('scroll', release, { passive: true });
    return () => {
      document.removeEventListener('touchstart', press);
      document.removeEventListener('touchend', release);
      document.removeEventListener('touchcancel', release);
      window.removeEventListener('scroll', release);
    };
  }, []);

  return (
    <div className={`app-bg min-h-screen overflow-hidden ${styles.page}`}>
      <main className="relative z-10 mx-auto max-w-5xl px-4 pt-4 pb-10 sm:px-6 sm:pt-6 lg:pt-8 lg:pb-14">
        <h1 className={styles.srOnly}>紫微八字神煞</h1>
        <section id="home-eight-card-route" className={`home-eight-card-route mb-8 scroll-mt-6 ${styles.stage}`} data-home-step="4">
          <p className={styles.brand} lang="zh-Hant"><span className={styles.brandCode}>08000</span> 零八靈靈命運情報局</p>
          <div className="home-feature-stack home-feature-stack--expanded flex w-full flex-col gap-3 sm:gap-4">
            <Link href="/dual-chart" lang={readingLanguage} aria-label={DUAL_CHART_PASSWORD_REQUIRED ? readingCopy.enter : readingCopy.dual} className={`${dualChartEntryStyles.entry} home-feature-launch home-feature-violet home-feature-tier-primary order-[13] w-full mb-3 relative group overflow-hidden rounded-3xl border border-violet-500/30 bg-gradient-to-r from-slate-950 via-violet-950/20 to-slate-950 p-5 sm:p-6 text-left shadow-[0_0_30px_rgba(139,92,246,0.15)] transition-[border-color,box-shadow,transform] duration-500 hover:border-violet-400 hover:shadow-[0_0_50px_rgba(139,92,246,0.3)] active:scale-[0.99] flex flex-wrap items-center justify-between gap-5 sm:gap-6 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-300`}>
              <span className={dualChartEntryStyles.title}>{readingCopy.dual}</span>
              <div className={`absolute ${dualChartEntryStyles.phoenixArtwork}`} aria-hidden="true">
                <img loading="eager" decoding="async" src="/home-entry/zhuque-tail-repaired-ai-v1.thumb.webp" alt="" draggable={false} />
              </div>
              <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute', pointerEvents: 'none' }}><defs><filter id="shensha-tail-detail" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%"><feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  24 -24 0 0 -0.12" /></filter></defs></svg>
              <div className={`absolute ${dualChartEntryStyles.phoenixTail}`} aria-hidden="true">
                <img loading="eager" decoding="async" src="/home-entry/zhuque-tail-repaired-ai-v1.thumb.webp" alt="" draggable={false} />
              </div>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-violet-500/10 to-transparent -translate-x-full group-hover:animate-[shimmer_2s_infinite] pointer-events-none" />

              <div className="flex min-w-0 flex-1 items-center gap-4 sm:gap-4.5">
                <div className="min-w-0 flex-1">
                  <span className="hidden rounded-full bg-violet-500/10 border border-violet-500/25 px-3 py-0.5 text-[10px] font-bold tracking-widest text-violet-300 uppercase animate-pulse">八字 · 紫微 · 神煞</span>

                  <p className="mt-1 text-xs font-bold text-violet-200/85">{readingCopy.systems}</p>
                  <p className="mt-1.5 text-xs text-[color:var(--text-sub)] leading-relaxed">{readingCopy.description}</p>
                  {DUAL_CHART_PASSWORD_REQUIRED && <p className="mt-2 text-xs leading-6 text-violet-300/75">{readingCopy.password}</p>}
                </div>
              </div>

              <div className="home-feature-cta flex items-center gap-2 rounded-xl border border-violet-500/40 bg-violet-950/30 px-5 py-3 text-xs font-bold text-violet-200 transition group-hover:bg-violet-500/25">
                <span><HomeTranslatedText text={DUAL_CHART_PASSWORD_REQUIRED ? '輸入密碼' : '請點我開啟'} /></span>
                <span className="transition-transform group-hover:translate-x-1.5">➜</span>
              </div>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
