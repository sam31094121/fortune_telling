'use client';

import { useEffect, useRef, useState } from 'react';
import { withShareVersion } from '@/lib/share-preview';
import styles from './ZiweiBaziShenshaShare.module.css';

/**
 * 「紫微八字神煞」轉傳：沿用首頁分享鈕的做法（先用手機原生分享 navigator.share，
 * 不行再用 LINE 分享），另外提供一鍵複製連結。分享網址一律指向獨立頁 /ziwei-bazi-shensha，
 * 並照 lib/share-preview.ts 的規則補上預覽版本號。
 * 三種方式送出的內容統一為：中文邀請文字一行 ＋ 獨立頁網址一行（LINE 會在下面展開盾牌大圖預覽卡）。
 * 畫面上不顯示英文字母網址，只顯示 0800 盾牌與「0800 零八靈靈命運情報局｜紫微八字神煞」。
 */
const SHARE_PATH = '/ziwei-bazi-shensha';
const SHARE_TITLE = '0800 零八靈靈命運情報局｜紫微八字神煞';
const SHARE_INVITE = '🛡️ 0800 零八靈靈命運情報局｜紫微八字神煞（免費生辰排盤）';
const SHIELD_SRC = '/scroll-top-080-shield.sm.webp';
const RESET_MS = 2500;

function buildShareUrl() {
  // 版本號改成 3：換了新的 1:1 盾牌預覽圖，讓 LINE 把連結當新網址重新抓圖，不沿用舊預覽。
  // 在本機 localhost 點分享時，改送正式站網址，親友才打得開、LINE 才抓得到預覽圖。
  const host = window.location.hostname;
  const origin = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' ? 'https://heaven-earth-humanity-pair.vercel.app' : window.location.origin;
  // 版本號 4：讓 LINE 重新抓取最新預覽圖。
  // 專屬網址上，首頁 / 就是紫微八字神煞頁，分享時直接給專屬網址首頁。
  const path = host.toLowerCase() === 'ziwei-0800.vercel.app' ? '/' : SHARE_PATH;
  return withShareVersion(origin + path).replace(/([?&])v=[^&#]*/, '$1v=4');
}
function buildShareMessage() {
  return SHARE_INVITE + '\n' + buildShareUrl();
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

function Shield({ className }: { className: string }) {
  return <img className={className} src={SHIELD_SRC} alt="" aria-hidden="true" draggable={false} decoding="async" />;
}

function LinkIcon() {
  return (
    <svg className={styles.svgIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
      <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg className={styles.svgIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

type Notice = { kind: 'copied' | 'info' | 'error'; text: string } | null;

export default function ZiweiBaziShenshaShare() {
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [manualUrl, setManualUrl] = useState('');
  const timer = useRef<number | null>(null);

  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);

  const resetLater = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setCopied(false); setNotice(null); }, RESET_MS);
  };

  const copyLink = async () => {
    const ok = await copyText(buildShareMessage());
    if (ok) {
      setManualUrl('');
      setCopied(true);
      setNotice({ kind: 'copied', text: '已複製！直接貼到 LINE 或聊天室，親友點了就能看' });
    } else {
      setCopied(false);
      setManualUrl(buildShareUrl());
      setNotice({ kind: 'error', text: '這台裝置無法自動複製，請長按下面的網址複製。' });
    }
    resetLater();
  };

  const forward = async () => {
    if (typeof navigator.share === 'function') {
      const url = buildShareUrl();
      try {
        await navigator.share({ title: SHARE_TITLE, text: SHARE_INVITE + '\n' + url, url });
        setNotice({ kind: 'info', text: '已開啟分享，選一位親友就能轉傳。' });
        resetLater();
        return;
      } catch (error) {
        if ((error as { name?: string })?.name === 'AbortError') return;
      }
    }
    await copyLink();
  };

  const lineShare = () => {
    // 用 LINE 文字訊息分享，親友收到的內容才會帶中文邀請文字＋網址；LINE 會自動展開網址的盾牌預覽卡。
    const url = 'https://line.me/R/msg/text/?' + encodeURIComponent(buildShareMessage());
    window.open(url, '_blank', 'noopener,noreferrer');
    setNotice({ kind: 'info', text: '已開啟 LINE，選好親友就能送出。' });
    resetLater();
  };

  return (
    <section className={styles.share} aria-label="轉傳給親友" lang="zh-Hant" data-zbs-share>
      <button type="button" className={styles.main} onClick={() => void forward()} data-share="forward">
        <Shield className={styles.mainShield} />
        <span>轉傳給親友</span>
        <span className={styles.mainArrow} aria-hidden="true">↗</span>
      </button>

      {/* 邀請卡預覽：盾牌＋品牌標題，旁邊是複製連結按鈕；不露出英文字母網址 */}
      <div className={styles.inviteCard} data-share-preview>
        <div className={styles.inviteInfo}>
          <span className={styles.inviteShieldWrap}><Shield className={styles.inviteShield} /></span>
          <span className={styles.inviteText}>
            <span className={styles.inviteBrand}><span className={styles.inviteCode}>0800</span> 零八靈靈命運情報局</span>
            
          </span>
        </div>
        <div className={styles.inviteActions}>
          <button type="button" className={styles.line} onClick={lineShare} data-share="line">
            <Shield className={styles.btnShield} />
            <span>LINE 轉傳</span>
          </button>
          <button type="button" className={styles.copy} data-copied={copied ? 'true' : 'false'} onClick={() => void copyLink()} data-share="copy">
            <span className={styles.copyIcons} aria-hidden="true">
              <Shield className={styles.btnShield} />
              <span className={styles.copyGlyph}>{copied ? <CheckIcon /> : <LinkIcon />}</span>
            </span>
            <span className={styles.copyLabel}>{copied ? '已複製連結' : '複製連結'}</span>
          </button>
        </div>
      </div>

      <div className={styles.statusSlot}>
        <p className={styles.status} data-kind={notice?.kind ?? 'none'} role="status" aria-live="polite" data-share-status>
          {notice && <span className={styles.capsule}>{notice.kind === 'copied' && <CheckIcon />}{notice.text}</span>}
        </p>
      </div>
      {manualUrl && <input className={styles.manual} readOnly value={manualUrl} aria-label="分享網址" onFocus={e => e.currentTarget.select()} />}
    </section>
  );
}
