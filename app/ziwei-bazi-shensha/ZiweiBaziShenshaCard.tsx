'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import HomeTranslatedText from '@/components/HomeTranslatedText';
import { useInterfaceLanguage } from '@/components/InterfaceLanguage';
import dualChartEntryStyles from '../dual-chart-entry.module.css';
import { DUAL_CHART_PASSWORD_REQUIRED } from '@/lib/dual-chart-password-toggle';
import '../home-leather.css';
import styles from './standalone.module.css';
import HomeGuestbook from '@/components/HomeGuestbook';
import ZiweiBaziShenshaShare from '@/components/ZiweiBaziShenshaShare';
import InstallDesktopShortcut from '@/components/InstallDesktopShortcut';
import ClassicalPageCitation from '@/components/common/ClassicalPageCitation';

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
    <div className={`app-bg min-h-screen overflow-x-hidden ${styles.page}`}>
      <main className="relative z-10 mx-auto max-w-5xl px-4 pt-4 pb-10 sm:px-6 sm:pt-6 lg:pt-8 lg:pb-14">
        <h1 className={styles.srOnly}>紫微八字神煞</h1>
        <section id="home-eight-card-route" className={`home-eight-card-route mb-8 scroll-mt-6 ${styles.stage}`} data-home-step="4">
          <p className={styles.brand} lang="zh-Hant"><span className={styles.brandBadge}><span className={styles.brandStar} aria-hidden="true">✦</span><span className={styles.brandCode}>0800</span><span className={styles.brandName}>零八靈靈命運情報局</span><span className={styles.brandStar} aria-hidden="true">✦</span></span></p>
          <div className="home-feature-stack home-feature-stack--expanded flex w-full flex-col gap-3 sm:gap-4">
            <Link href="/dual-chart?for=self" lang={readingLanguage} aria-label={DUAL_CHART_PASSWORD_REQUIRED ? readingCopy.enter : readingCopy.dual} className={`${dualChartEntryStyles.entry} home-feature-launch home-feature-violet home-feature-tier-primary order-[13] w-full mb-3 relative group overflow-hidden rounded-3xl border border-violet-500/30 bg-gradient-to-r from-slate-950 via-violet-950/20 to-slate-950 p-5 sm:p-6 text-left shadow-[0_0_30px_rgba(139,92,246,0.15)] transition-[border-color,box-shadow,transform] duration-500 hover:border-violet-400 hover:shadow-[0_0_50px_rgba(139,92,246,0.3)] active:scale-[0.99] flex flex-wrap items-center justify-between gap-5 sm:gap-6 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-300`}>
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
          <nav className={styles.whoChooser} aria-label="選擇要幫誰看" lang="zh-Hant">
            <p className={styles.whoTitle}>這次要幫誰看？</p>
            <div className={styles.whoGrid}>
              <Link href="/dual-chart?for=self" className={styles.whoButton} data-who="self">
                <span className={styles.whoIcon} aria-hidden="true">🙂</span>
                <span className={styles.whoText}>
                  <span className={styles.whoMain}>我自己</span>
                  <span className={styles.whoSub}>幫自己看・會記住我的資料，下次不用重填</span>
                </span>
              </Link>
              <Link href="/dual-chart?for=family" className={styles.whoButton} data-who="family">
                <span className={styles.whoIcon} aria-hidden="true">👨‍👩‍👧</span>
                <span className={styles.whoText}>
                  <span className={styles.whoMain}>親朋好友</span>
                  <span className={styles.whoSub}>幫親友看・每次重新填寫，不會動到我的資料</span>
                </span>
              </Link>
            </div>
          </nav>
          <ZiweiBaziShenshaShare />
          <InstallDesktopShortcut />
        </section>

        {/* 命理老師解說／引導區：之後要換成老師影片或語音，只要替換這個區塊的內容即可 */}
        <section className={styles.teacher} aria-labelledby="zbs-teacher-title" lang="zh-Hant" data-teacher-slot>
          <p className={styles.teacherBadge}>命理老師小提醒</p>
          <h2 id="zbs-teacher-title" className={styles.teacherTitle}>第一次來？老師帶你看懂怎麼排</h2>
          <ol className={styles.teacherSteps}>
            <li><span className={styles.stepNo} aria-hidden="true">1</span><span>先選「我自己」或「親朋好友」。選我自己，下次會自動帶入你的資料；選親朋好友，每次都重新填寫，不會動到你的資料。</span></li>
            <li><span className={styles.stepNo} aria-hidden="true">2</span><span>填出生日期、性別和出生時辰。知道大概時間就好，系統會用萬年曆自動換算。</span></li>
            <li><span className={styles.stepNo} aria-hidden="true">3</span><span>按下排盤，就會一次看到八字、紫微斗數和紫微八字神煞三張命盤，可以慢慢對照著看。</span></li>
          </ol>
          <p className={styles.teacherNote}>這是免費的生辰排盤，不用密碼。看完有任何想法或問題，歡迎在下面留言告訴我們。</p>
          <p className={styles.teacherNote}><Link href="/privacy-0800">隱私說明</Link></p>
        </section>

        {/* 留言板：直接沿用首頁的留言板元件與 /api/guestbook，免登入、免密碼 */}
        <div className={styles.guestbook} lang="zh-Hant">
          <HomeGuestbook enhancedFeedback />
        </div>

        {/* 古籍來源：頁尾一般文件流，預設收合，放在首屏之外，不影響首屏載入與畫面穩定 */}
        <ClassicalPageCitation pageId="ziwei-bazi-shensha" placement="footer" />
      </main>
    </div>
  );
}
