'use client';

import type { DualChartResult } from '@/lib/dual-chart';
import BaziChart, { ShenShaCard } from './BaziChart';
import styles from './dual-chart.module.css';

/** 顯示層拿掉內部編號、版本小數與「權重」字樣，不改來源資料。 */
function hideInternalMarks(text: string) {
  return String(text ?? '')
    .replace(/[A-Z][A-Z0-9_]{7,}/g, '')
    .replace(/權重/g, '')
    .replace(/[：:]\s*[；;]/g, '；')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * 融合卡片：八字神煞命盤
 * 完全融合展示：八字四柱 + 特星神煞 + 易經解讀
 */
export default function BaziIChingShenShaCard({ result, colorPrint = false, language = 'zh', monochrome = false, printWho }: { result: DualChartResult; colorPrint?: boolean; language?: string; monochrome?: boolean; printWho?: 'self' | 'family' }) {
  return (
    <article className={`${styles.panel} ${styles.fusedChart}`} data-card="bazi-iching-shensha" data-print-fit>
      <h2><img className={styles.baziPrintTitle} src="/bazi-masa-heading.svg" alt="八字神煞命盤" /></h2>

      {/* 八字命盤部分 - 保留核心，隱藏ShenShaCard（在融合卡片中單獨顯示） */}
      <BaziChart colorPrint={colorPrint} result={result} monochrome={monochrome} language={language} hideShenShaCard={true} printWho={printWho} />
      {result.baziSourceGuide && <details className={styles.baziSourceGuide} data-bazi-source-guide>
        <summary>{result.baziSourceGuide.title}</summary>
        <div>
          <p>{hideInternalMarks(result.baziSourceGuide.intro)}</p>
          <ol>{result.baziSourceGuide.steps.map(step => <li key={step}>{hideInternalMarks(step)}</li>)}</ol>
          {result.baziSourceGuide.sections.map(section => <section key={section.title}>
            <h3>{hideInternalMarks(section.title)}</h3><p className={styles.sourceStatus}>{hideInternalMarks(section.status)}</p>
            <p>{hideInternalMarks(section.text)}</p>
            <ul>{section.links.map(link => <li key={link.url}><a href={link.url} target="_blank" rel="noopener noreferrer">{link.label}</a></li>)}</ul>
          </section>)}
          <p className={styles.sourceStatus}>{hideInternalMarks(result.baziSourceGuide.versionText)}</p>
        </div>
      </details>}

      {/* 特星神煞 + 易經融合部分 */}
      <section className={styles.shenshaIchingFused} aria-label="特星神煞易經融合">
        <ShenShaCard result={result} printMode={false} hideShenShaGrid={false} hidePillarCards />
      </section>
    </article>
  );
}
