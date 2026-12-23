'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { lineFromCoinFaces, TAIJI_REVEAL_MS } from './daishi-cast-visual';
import styles from './DaishiCastVisual.module.css';

export function DaishiCoinSpin({ flip, children }: { flip: number; children: ReactNode }) {
  return (
    <span className={styles.coinSpin} data-coin-flip={flip > 0 ? String(flip) : undefined} key={flip}>
      {children}
      <span className={styles.shine} aria-hidden="true" />
    </span>
  );
}

export function DaishiHexagramProgress({
  values,
  confirmed,
}: {
  values: string[][];
  confirmed: boolean[];
}) {
  return (
    <div className={styles.canvas} data-cast-progress="hexagram" aria-hidden="true">
      <div className={styles.stack}>
        {Array.from({ length: 6 }, (_, index) => {
          const line = confirmed[index] ? lineFromCoinFaces(values[index]) : null;
          return (
            <div
              key={index}
              className={styles.slot}
              data-yao={String(index + 1)}
              data-ready={line ? 'true' : 'false'}
              data-yang={line ? String(line.yang) : undefined}
              data-moving={line ? (line.moving ? 'true' : 'false') : undefined}
            >
              {line ? (
                line.yang === 1 ? (
                  <span className={styles.yang} data-draw="yang" />
                ) : (
                  <>
                    <span className={styles.yinLeft} data-draw="yin" />
                    <span className={styles.yinRight} data-draw="yin" />
                  </>
                )
              ) : (
                <span className={styles.slotIdle} />
              )}
              {line?.moving ? <span className={styles.movingMark} data-moving-mark="true" /> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DaishiTaijiReveal({ active, children }: { active: boolean; children: ReactNode }) {
  const [phase, setPhase] = useState<'idle' | 'play' | 'done'>('idle');

  useEffect(() => {
    if (!active) {
      setPhase('idle');
      return;
    }
    const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setPhase('done');
      return;
    }
    setPhase('play');
    const timer = window.setTimeout(() => setPhase('done'), TAIJI_REVEAL_MS);
    return () => window.clearTimeout(timer);
  }, [active]);

  return (
    <div className={styles.reveal} data-cast-taiji={active ? phase : 'idle'}>
      {active && phase === 'play' ? (
        <div className={styles.overlay} data-cast-taiji-overlay="play" aria-hidden="true">
          <svg className={styles.taijiSvg} viewBox="0 0 120 120" fill="none">
            <circle className={styles.ring} cx="60" cy="60" r="54" />
            <circle className={styles.ringInner} cx="60" cy="60" r="34" />
            {Array.from({ length: 8 }, (_, k) => (
              <g key={k} transform={`rotate(${k * 45} 60 60)`} className={styles.trigram}>
                {[0, 1, 2].map((row) =>
                  ((k >> row) & 1) === 1 ? (
                    <line key={row} x1="52" x2="68" y1={10 + row * 5} y2={10 + row * 5} />
                  ) : (
                    <g key={row}>
                      <line x1="52" x2="58.2" y1={10 + row * 5} y2={10 + row * 5} />
                      <line x1="61.8" x2="68" y1={10 + row * 5} y2={10 + row * 5} />
                    </g>
                  ),
                )}
              </g>
            ))}
            <g className={styles.taijiCore}>
              <circle cx="60" cy="60" r="16" className={styles.taijiDisk} />
              <path d="M60 44a16 16 0 0 1 0 32 8 8 0 0 1 0-16 8 8 0 0 0 0-16z" className={styles.taijiYang} />
              <circle cx="60" cy="52" r="2.1" className={styles.taijiDotYin} />
              <circle cx="60" cy="68" r="2.1" className={styles.taijiDotYang} />
            </g>
          </svg>
        </div>
      ) : null}
      <div className={styles.revealShow}>{children}</div>
    </div>
  );
}
