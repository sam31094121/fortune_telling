import TaijiCoreVisual from '@/components/taiji/TaijiCoreVisual';
import styles from './TaijiCeremony.module.css';

/**
 * 轉場等待的太極儀式畫面：沿用唯一太極本體（TaijiCoreVisual），只負責顯示。
 * 不顯示漏斗、不假造進度；狀態文字由呼叫端提供。
 */
export default function TaijiCeremony({ label, fullScreen = false, testId }: { label: string; fullScreen?: boolean; testId?: string }) {
  return (
    <div className={fullScreen ? `${styles.ceremony} ${styles.fullScreen}` : styles.ceremony} role="status" aria-label={label} data-testid={testId} data-taiji-ceremony>
      <span className={styles.core} aria-hidden="true">
        <TaijiCoreVisual active stage="taiji" />
      </span>
      <span className={styles.label}>{label}</span>
    </div>
  );
}
