import styles from './BattleResultBanner.module.css';

/**
 * 戰鬥結算橫幅：贏、輸、平手三種畫面完全不同，客戶一眼就知道結果。
 *
 * 純顯示元件：結果（outcome）由後端算好、由父層傳入，這裡不判斷勝負、不連到任何戰鬥函式。
 * 只在「戰鬥已結束」時才可以渲染——演出途中提早出現會劇透（見 tests/beast-battle-mode.test.cjs）。
 *
 * 不靠單一線索區分：圖示、大字、顏色、動作四樣都不同（色盲、螢幕偏色也看得出來）。
 */
export type BattleOutcome = 'win' | 'lose' | 'draw';

const COPY: Record<BattleOutcome, { icon: string; word: string; sub: string }> = {
  win: { icon: '🏆', word: '勝利', sub: '你贏了！' },
  lose: { icon: '💔', word: '戰敗', sub: '這一場沒有贏，再挑戰一次吧。' },
  draw: { icon: '🤝', word: '平手', sub: '雙方勢均力敵，沒有輸贏。' },
};

/** 寶石捷連線用的徽記（2026-11-30 業主：勝負畫面質感升級，不改意義）：勝＝月桂金徽；敗＝斷劍與垂旗（肅穆、不慶祝）。 */
function Crest({ outcome }: { outcome: BattleOutcome }) {
  if (outcome === 'win') return <svg className={styles.crest} viewBox="0 0 96 96" aria-hidden="true">
    <defs><linearGradient id="brWinG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff1c4"/><stop offset=".55" stopColor="#e8bd5c"/><stop offset="1" stopColor="#a8742a"/></linearGradient></defs>
    <path d="M48 12 57 30l20 3-14.5 14 3.4 20L48 57.6 30.1 67l3.4-20L19 33l20-3z" fill="url(#brWinG)" stroke="#6b4a1c" strokeWidth="1.6" strokeLinejoin="round"/>
    {[0, 1, 2, 3, 4].map(i => <g key={i}><ellipse cx={22 - i * 1.5} cy={74 - i * 9} rx="6" ry="3" transform={`rotate(${-50 + i * 14} ${22 - i * 1.5} ${74 - i * 9})`} fill="#d8b25c"/><ellipse cx={74 + i * 1.5} cy={74 - i * 9} rx="6" ry="3" transform={`rotate(${50 - i * 14} ${74 + i * 1.5} ${74 - i * 9})`} fill="#d8b25c"/></g>)}
  </svg>;
  if (outcome === 'lose') return <svg className={styles.crest} viewBox="0 0 96 96" aria-hidden="true">
    <path d="M30 18h36v40l-18 10-18-10z" fill="#3a2630" stroke="#8c5560" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="M38 24 52 52" stroke="#c9b9bd" strokeWidth="4" strokeLinecap="round"/><path d="M55 57 62 70" stroke="#c9b9bd" strokeWidth="4" strokeLinecap="round"/>
    <path d="M33 49 45 43" stroke="#a88f6a" strokeWidth="3" strokeLinecap="round"/><path d="M50 58l3 2" stroke="#c9b9bd" strokeWidth="2" strokeLinecap="round"/>
    <path d="M24 78h48" stroke="#8c5560" strokeWidth="2" strokeLinecap="round" opacity=".8"/>
  </svg>;
  return null;
}

export default function BattleResultBanner({ outcome, subtitle, emblem }: { outcome: BattleOutcome; subtitle?: string; emblem?: 'crest' }) {
  const copy = COPY[outcome];
  const crest = emblem === 'crest' && outcome !== 'draw';
  return (
    <div className={styles.banner} data-outcome={outcome} data-emblem={crest ? 'crest' : undefined} data-battle-result-banner>
      {crest ? <Crest outcome={outcome} /> : <span className={styles.icon} aria-hidden="true">{copy.icon}</span>}
      <strong className={styles.word}>{copy.word}</strong>
      <span className={styles.sub}>{subtitle ?? copy.sub}</span>
    </div>
  );
}
