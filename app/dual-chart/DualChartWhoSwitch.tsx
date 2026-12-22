'use client';

import styles from './who-switch.module.css';

/** /dual-chart 表單最上方的「我自己／親朋好友」切換。for=family 對應全站既有身分 guest（親朋好友）。 */
export type DualChartWho = 'self' | 'family';

const OPTIONS: Array<{ who: DualChartWho; icon: string; label: string; sub: string }> = [
  { who: 'self', icon: '🙂', label: '我自己', sub: '會記住我的資料' },
  { who: 'family', icon: '👨‍👩‍👧', label: '親朋好友', sub: '每次重新填寫' },
];

export default function DualChartWhoSwitch({ value, disabled, onChange }: { value: DualChartWho; disabled?: boolean; onChange: (who: DualChartWho) => void }) {
  return (
    <div className={styles.wrap} lang="zh-Hant">
      <p className={styles.title} id="dual-chart-who-title">這次要幫誰看？</p>
      <div className={styles.grid} role="group" aria-labelledby="dual-chart-who-title">
        {OPTIONS.map(option => {
          const active = value === option.who;
          return (
            <button
              key={option.who}
              type="button"
              className={styles.button}
              data-who={option.who}
              data-active={active ? 'true' : 'false'}
              aria-pressed={active}
              disabled={disabled}
              onClick={() => onChange(option.who)}
            >
              <span className={styles.icon} aria-hidden="true">{option.icon}</span>
              <span className={styles.text}>
                <span className={styles.label}>{option.label}{active && <span className={styles.badge}>已選</span>}</span>
                <span className={styles.sub}>{option.sub}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
