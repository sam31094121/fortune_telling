/**
 * 首頁「天地人二十五宮格」卡片場景：程式繪製（SVG＋CSS），玄墨星光；不用圖片、不用純白、最暗 #0e1222。
 * 背景（星點、金色弧線）鋪滿卡片；五行小格固定在右上角，標題留出右側空間，不壓字。
 * 動態只有星點 7 秒週期的明暗（遠低於每秒 3 次），「減少動態」設定下停止。
 */
import styles from './GridCardScene.module.css';
import { ELEMENT_TONES } from '@/lib/twenty-five-grid/palette';

const EL = [ELEMENT_TONES['木'].base, ELEMENT_TONES['火'].base, ELEMENT_TONES['土'].base, ELEMENT_TONES['金'].base, ELEMENT_TONES['水'].base];
const STARS: [number, number, number][] = [[6, 12, 1.1], [18, 70, 0.8], [30, 30, 1.2], [44, 88, 0.9], [58, 16, 0.8], [70, 62, 1.1], [84, 92, 0.9], [92, 40, 1.0], [12, 46, 0.7], [64, 84, 0.7]];

export default function GridCardScene() {
  return (
    <>
      <span className={styles.scene} aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.svg} focusable="false">
          <defs>
            <radialGradient id="g25glow" cx="88%" cy="12%" r="70%"><stop offset="0" stopColor="#d6b878" stopOpacity="0.26" /><stop offset="1" stopColor="#d6b878" stopOpacity="0" /></radialGradient>
            <radialGradient id="g25ember" cx="6%" cy="100%" r="60%"><stop offset="0" stopColor="#7a1f2b" stopOpacity="0.28" /><stop offset="1" stopColor="#7a1f2b" stopOpacity="0" /></radialGradient>
          </defs>
          <rect width="100" height="100" fill="url(#g25glow)" />
          <rect width="100" height="100" fill="url(#g25ember)" />
          <path d="M0 78 Q 50 58 100 72" fill="none" stroke="#d6b878" strokeOpacity="0.32" strokeWidth="0.35" vectorEffect="non-scaling-stroke" />
          <path d="M0 86 Q 55 70 100 82" fill="none" stroke="#d6b878" strokeOpacity="0.18" strokeWidth="0.35" vectorEffect="non-scaling-stroke" />
        </svg>
        {STARS.map(([x, y, r], i) => <i key={i} className={styles.star} style={{ left: x + '%', top: y + '%', width: r * 3, height: r * 3, animationDelay: (i * 0.7) + 's' }} />)}
      </span>
      <span className={styles.motif} aria-hidden="true">
        <span className={styles.motifRing} />
        <span className={styles.motifGrid}>
          {Array.from({ length: 25 }, (_, i) => { const r = Math.floor(i / 5), c = i % 5; return <b key={i} style={{ background: EL[(c + 2 * r) % 5] }} className={i === 12 ? styles.motifCore : undefined} />; })}
        </span>
      </span>
    </>
  );
}
