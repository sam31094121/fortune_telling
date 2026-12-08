'use client';

import type { DualChartResult } from '@/lib/dual-chart';
import { useEffect, useRef, type ReactNode } from 'react';
import BaziChart from './BaziChart';
import { BaziSourceNotes, ShenShaCard } from './BaziChart';
import styles from './dual-chart.module.css';

/**
 * 融合卡片：八字易經神煞命盤
 * 完全融合展示：八字四柱 + 特星神煞 + 易經解讀
 */
function ScreenPaper({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    const observer = new ResizeObserver(([entry]) => {
      frame.style.setProperty('--a4-screen-scale', String(Math.min(1, entry.contentRect.width / (210 * 96 / 25.4))));
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className={`${styles.printPreview} ${styles.screenPaper}`}><div className={styles.results}>{children}</div></div>;
}

export default function BaziIChingShenShaCard({ result, language = 'zh', monochrome = false, screenPaper = false }: { result: DualChartResult; language?: string; monochrome?: boolean; screenPaper?: boolean }) {
  const title = <h2><img className={styles.baziPrintTitle} src="/bazi-masa-heading.svg" alt="八字易經神煞命盤" /></h2>;
  const chart = <BaziChart result={result} monochrome={monochrome} language={language} hideShenShaCard={true} />;
  const props = {className: `${styles.panel} ${styles.fusedChart}`, 'data-card': 'bazi-iching-shensha', 'data-print-fit': true};
  const extras = <>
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
  </>;
  const sheet = <article {...props}>{title}{chart}</article>;
  return screenPaper ? <><ScreenPaper>{sheet}</ScreenPaper><section className={styles.screenShenShaNotes} aria-label={language === 'en' ? 'Shensha source status' : '神煞來源狀態'}><BaziSourceNotes result={result} language={language} /></section>{extras}</> : <article {...props}>{title}{chart}{extras.props.children}</article>;
}
