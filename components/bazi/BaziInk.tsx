import type { ReactNode } from 'react';
import styles from './BaziInk.module.css';

export default function BaziInk({ children, element }: { children: ReactNode; element?: string }) {
  return <span className={styles.ink} data-element={element}>{children}</span>;
}
