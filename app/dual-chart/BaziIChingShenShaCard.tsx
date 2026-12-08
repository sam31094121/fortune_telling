'use client';

import type { DualChartResult } from '@/lib/dual-chart';
import BaziChart from './BaziChart';
import { ShenShaCard } from './BaziChart';
import styles from './dual-chart.module.css';

/**
 * 融合卡片：八字易經神煞命盤
 * 完全融合展示：八字四柱 + 特星神煞 + 易經解讀
 */
export default function BaziIChingShenShaCard({ result, language = 'zh', monochrome = false }: { result: DualChartResult; language?: string; monochrome?: boolean }) {
  return (
    <article className={`${styles.panel} ${styles.fusedChart}`} data-card="bazi-iching-shensha" data-print-fit>
      <h2><span className={styles.baziScreenTitle}>八字易經神煞命盤</span><img className={styles.baziPrintTitle} src="/bazi-masa-heading.svg" alt="八字易經神煞命盤" /></h2>
      {false && <p className={styles.fusedSubtitle}>八字 → 特星神煞 → 易經 · 完全融合一體</p>}

      {/* 八字命盤部分 - 保留核心，隱藏ShenShaCard（在融合卡片中單獨顯示） */}
      <BaziChart result={result} monochrome={monochrome} language={language} hideShenShaCard={true} />
      {result.baziSourceGuide && <details className={styles.baziSourceGuide} data-bazi-source-guide>
        <summary>{result.baziSourceGuide.title}</summary>
        <div>
          <p>{result.baziSourceGuide.intro}</p>
          <ol>{result.baziSourceGuide.steps.map(step => <li key={step}>{step}</li>)}</ol>
          {result.baziSourceGuide.sections.map(section => <section key={section.title}>
            <h3>{section.title}</h3><p className={styles.sourceStatus}>{section.status}</p>
            <p>{section.text}</p>
            <ul>{section.links.map(link => <li key={link.url}><a href={link.url} target="_blank" rel="noopener noreferrer">{link.label}</a></li>)}</ul>
          </section>)}
          <p className={styles.sourceStatus}>{result.baziSourceGuide.versionText}</p>
        </div>
      </details>}

      {/* 特星神煞 + 易經融合部分 */}
      <section className={styles.shenshaIchingFused} aria-label="特星神煞易經融合">
        <ShenShaCard result={result} printMode={false} hideShenShaGrid={false} hidePillarCards />
      </section>
    </article>
  );
}
