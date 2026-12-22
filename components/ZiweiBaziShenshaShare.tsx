'use client';

import { useEffect, useRef, useState } from 'react';
import { withShareVersion } from '@/lib/share-preview';
import styles from './ZiweiBaziShenshaShare.module.css';

/**
 * 「紫微八字神煞」轉傳：沿用首頁分享鈕的做法（先用手機原生分享 navigator.share，
 * 不行再用 LINE 分享頁），另外提供一鍵複製連結。分享網址一律指向獨立頁 /ziwei-bazi-shensha，
 * 並照 lib/share-preview.ts 的規則補上預覽版本號。
 */
const SHARE_PATH = '/ziwei-bazi-shensha';
const SHARE_TITLE = '08000 零八靈靈命運情報局｜紫微八字神煞';
const SHARE_TEXT = '免費生辰排盤：填一份出生資料，一次看八字、紫微斗數與紫微八字神煞。';
const COPIED = '已複製連結，可直接貼給親友';

function buildShareUrl() {
  return withShareVersion(window.location.origin + SHARE_PATH);
}

async function copyText(text: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 改用舊方法 */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export default function ZiweiBaziShenshaShare() {
  const [status, setStatus] = useState('');
  const [manualUrl, setManualUrl] = useState('');
  const timer = useRef<number | null>(null);

  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);

  const announce = (text: string) => {
    setStatus(text);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus(''), 8000);
  };

  const copyLink = async () => {
    const url = buildShareUrl();
    const ok = await copyText(url);
    if (ok) {
      setManualUrl('');
      announce(COPIED);
    } else {
      setManualUrl(url);
      announce('這台裝置無法自動複製，請長按下面的網址複製。');
    }
  };

  const forward = async () => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: SHARE_TITLE, text: SHARE_TEXT, url: buildShareUrl() });
        announce('已開啟分享，選一位親友就能轉傳。');
        return;
      } catch (error) {
        if ((error as { name?: string })?.name === 'AbortError') return;
      }
    }
    await copyLink();
  };

  const lineShare = () => {
    const url = 'https://social-plugins.line.me/lineit/share?url=' + encodeURIComponent(buildShareUrl());
    window.open(url, '_blank', 'noopener,noreferrer');
    announce('已開啟 LINE 分享頁，選好親友就能送出。');
  };

  return (
    <section className={styles.share} aria-label="轉傳給親友" lang="zh-Hant" data-zbs-share>
      <button type="button" className={styles.main} onClick={() => void forward()} data-share="forward">
        <span className={styles.mainIcon} aria-hidden="true">↗</span>
        <span>轉傳給親友</span>
      </button>
      <div className={styles.row}>
        <button type="button" className={styles.sub} onClick={lineShare} data-share="line">
          <span aria-hidden="true">💬</span><span>LINE 轉傳</span>
        </button>
        <button type="button" className={styles.sub} onClick={() => void copyLink()} data-share="copy">
          <span aria-hidden="true">🔗</span><span>複製連結</span>
        </button>
      </div>
      <p className={styles.status} role="status" aria-live="polite" data-share-status>{status}</p>
      {manualUrl && <input className={styles.manual} readOnly value={manualUrl} aria-label="分享網址" onFocus={e => e.currentTarget.select()} />}
    </section>
  );
}
