import styles from './current-year-highlight.module.css';

/** 「今年」小徽章，只放在當年那一格／卡片內。 */
export function CurrentYearBadge({ inline = false, block = false }: { inline?: boolean; block?: boolean }) {
  return <span className={`${styles.badge} ${inline ? styles.badgeInline : ''} ${block ? styles.badgeBlock : ''}`} data-current-year-badge data-word-label="今年">今年</span>;
}

export { styles as currentYearStyles };
