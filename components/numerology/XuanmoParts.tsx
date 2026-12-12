'use client';
/**
 * 玄墨星光的小零件（只給首頁「數字好壞速測」卡與 /numerology 內容頁使用）。
 * 全部以 SVG／CSS 程式繪製，沒有任何外部或 AI 生圖素材；動畫在 prefers-reduced-motion 時由 CSS 關閉。
 * 文案原則：新文案只寫一句友善短引導，不放長篇說明、禁止事項或免責聲明。
 */
import { useId, type ReactNode } from 'react';
import x from './xuanmo.module.css';

/** 金色細線光粒組成的太極環；children 放在環中央（例如核心數字）。 */
export function XuanmoRing({ size, className, children }: { size?: number; className?: string; children?: ReactNode }) {
  const gid = useId().replace(/:/g, '');
  const style = size ? { width: size, height: size } : undefined;
  return (
    <span className={`${x.ringWrap} ${className ?? ''}`} style={style}>
      <svg className={x.ring} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ece3cc" />
            <stop offset="0.5" stopColor="#c9a45c" />
            <stop offset="1" stopColor="#8f7340" />
          </linearGradient>
        </defs>
        <circle cx="100" cy="100" r="96" fill="none" stroke="#c9a45c" strokeOpacity="0.32" strokeWidth="0.7" />
        <circle cx="100" cy="100" r="90" fill="none" stroke={`url(#${gid})`} strokeWidth="3.6" strokeLinecap="round" strokeDasharray="0.01 7.07" />
        <circle cx="100" cy="100" r="82" fill="none" stroke={`url(#${gid})`} strokeOpacity="0.6" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="0.01 12.9" />
        <path d="M18 100 A41 41 0 0 1 100 100 A41 41 0 0 0 182 100" fill="none" stroke="#c9a45c" strokeOpacity="0.4" strokeWidth="0.9" />
        <circle cx="59" cy="100" r="2.4" fill="#c9a45c" fillOpacity="0.7" />
        <circle cx="141" cy="100" r="2.4" fill="#8f7340" fillOpacity="0.85" />
      </svg>
      {children !== undefined && <span className={x.core}>{children}</span>}
    </span>
  );
}

/** 五行只用五顆小色點（木火土金水）；純裝飾，不帶文字。 */
export function XuanmoDots({ className }: { className?: string }) {
  return (
    <span className={`${x.dots} ${className ?? ''}`} aria-hidden="true">
      <i /><i /><i /><i /><i />
    </span>
  );
}

/** 結果頁極短步驟引導：看數字 → 看顏色 → 看解讀，每步一行。 */
export function XuanmoSteps() {
  return (
    <ol className={x.steps}>
      <li><i>1</i><span>看數字</span></li>
      <li><i>2</i><span>看顏色</span></li>
      <li><i>3</i><span>看解讀</span></li>
    </ol>
  );
}
