'use client';
import { useEffect, useRef, useState } from 'react';
import TaijiCoreVisual from '@/components/taiji/TaijiCoreVisual';
import styles from './BattleSettleTaiji.module.css';

/**
 * GB-12：分出勝負到結算畫面之間的過渡。沿用專案唯一太極本體（components/taiji/TaijiCoreVisual，
 * 與 TaijiCeremony「讀取中」同一個），不新畫、不用外部素材、不加文字；
 * 只用 opacity／transform，不改版面。waiting 為真時展開並緩轉，結算畫面出現後淡出（opacity）再卸載。
 */
export default function BattleSettleTaiji({ waiting, outcome }: { waiting: boolean; outcome: 'win' | 'lose' | null }) {
  const [phase, setPhase] = useState<'off' | 'in' | 'out'>('off');
  const was = useRef(false);
  useEffect(() => {
    if (waiting) { was.current = true; setPhase('in'); return; }
    if (!was.current) return;
    was.current = false;
    setPhase('out');
    const t = window.setTimeout(() => setPhase('off'), 380);
    return () => window.clearTimeout(t);
  }, [waiting]);
  if (phase === 'off') return null;
  return (
    <div className={styles.settle} data-testid="match3-settle-taiji" data-phase={phase} data-outcome={outcome ?? undefined} aria-hidden="true">
      <span className={styles.disk} />
      <span className={styles.core}><TaijiCoreVisual active stage="taiji" /></span>
    </div>
  );
}
