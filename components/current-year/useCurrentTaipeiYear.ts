'use client';

import { useEffect, useState } from 'react';
import { getCurrentTaipeiYear } from '@/lib/current-year-highlight';

/**
 * 目前台灣年份。伺服器與瀏覽器都以 Asia/Taipei 計算，第一次畫面一致，不會有 hydration 警告；
 * 之後每分鐘校正一次，頁面一直開著跨過台灣時間元旦 00:00 也會自動換到新年份。
 */
export function useCurrentTaipeiYear(): number {
  const [year, setYear] = useState<number>(() => getCurrentTaipeiYear());
  useEffect(() => {
    const sync = () => setYear(prev => {
      const next = getCurrentTaipeiYear();
      return prev === next ? prev : next;
    });
    sync();
    const timer = window.setInterval(sync, 60_000);
    const onVisible = () => { if (document.visibilityState === 'visible') sync(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  return year;
}
