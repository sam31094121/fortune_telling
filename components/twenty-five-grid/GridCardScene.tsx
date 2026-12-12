/**
 * 首頁「天地人二十五宮格」卡片的場景：程式繪製（SVG＋CSS），玄墨星光風格；不用圖片、不用純白。
 * 動態只有緩慢的星點明暗（週期 7 秒，遠低於每秒 3 次），且在「減少動態」設定下停止。
 */
import styles from './GridCardScene.module.css';

const EL = ['#2f8f5b', '#c0392b', '#b8862b', '#8e97a6', '#2b6cb0'];
const STARS: [number, number, number][] = [[18, 22, 1.2], [60, 14, 0.9], [112, 30, 1.1], [168, 12, 0.8], [226, 26, 1.2], [282, 14, 0.9], [330, 34, 1.1], [44, 150, 0.9], [150, 168, 1.1], [250, 160, 0.9], [340, 140, 1.2]];

export default function GridCardScene() {
  return (
    <span className={styles.scene} aria-hidden="true">
      <svg viewBox="0 0 360 180" preserveAspectRatio="xMidYMid slice" className={styles.svg} focusable="false">
        <defs>
          <radialGradient id="g25glow" cx="78%" cy="45%" r="60%"><stop offset="0" stopColor="#d6b878" stopOpacity="0.28" /><stop offset="1" stopColor="#d6b878" stopOpacity="0" /></radialGradient>
          <linearGradient id="g25gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0dca8" /><stop offset="1" stopColor="#b8934c" /></linearGradient>
        </defs>
        <rect width="360" height="180" fill="url(#g25glow)" />
        {STARS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} className={styles.star} style={{ animationDelay: (i * 0.7) + 's' }} />)}
        <circle cx="280" cy="90" r="64" fill="none" stroke="url(#g25gold)" strokeWidth="1" strokeDasharray="3 7" opacity="0.55" />
        <circle cx="280" cy="90" r="46" fill="none" stroke="url(#g25gold)" strokeWidth="0.8" opacity="0.35" />
        <g transform="translate(244 54)" opacity="0.8">
          {Array.from({ length: 25 }, (_, i) => { const r = Math.floor(i / 5), c = i % 5; return <rect key={i} x={c * 15} y={r * 15} width="13" height="13" rx="3" fill={EL[(c + 2 * r) % 5]} opacity="0.85" />; })}
        </g>
      </svg>
    </span>
  );
}
