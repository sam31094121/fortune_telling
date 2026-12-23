'use client';

import { useEffect, useRef, useState } from 'react';
import { detectInAppBrowser, externalOpenFailed, stripInstallParams, wantsInstallSheet, withOpenExternalBrowser } from '../lib/install-shield';
import styles from './InstallDesktopShortcut.module.css';

/**
 * 「加到桌面捷徑」：讓親友在自己的電腦或手機，把 /ziwei-bazi-shensha 加成 0800 盾牌桌面捷徑。
 * 支援一鍵安裝的瀏覽器（電腦 Chrome／Edge、Android Chrome）會收到 beforeinstallprompt，按下按鈕直接跳出系統安裝視窗。
 * 其他情況（iPhone Safari、LINE 內建瀏覽器、尚未觸發安裝提示的電腦瀏覽器）按下後展開對應裝置的簡單步驟。
 */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};
type Guide = 'line' | 'ios' | 'android' | 'desktop';
type Mode = 'checking' | 'ready' | 'standalone' | 'installed';

const GUIDES: Record<Guide, { title: string; steps: string[] }> = {
  line: {
    title: '你正在 LINE 裡看這個網頁，請先換到一般瀏覽器',
    steps: [
      '點右下角或右上角的「⋯」選單。',
      '選「以預設瀏覽器開啟」（有的版本寫「在其他瀏覽器開啟」）。',
      '換到瀏覽器後，再點一次「加到桌面捷徑」。',
    ],
  },
  ios: {
    title: 'iPhone 這樣加到桌面',
    steps: [
      '點畫面下方（或上方）的「分享」圖示，就是一個方框加向上箭頭。',
      '往下滑，點「加入主畫面」。',
      '按右上角「新增」，桌面就會出現 0800 盾牌。',
    ],
  },
  android: {
    title: 'Android 手機這樣加到桌面',
    steps: [
      '點瀏覽器右上角的「⋮」選單。',
      '點「加到主畫面」或「安裝應用程式」。',
      '按「安裝」，桌面就會出現 0800 盾牌。',
    ],
  },
  desktop: {
    title: '電腦這樣加到桌面',
    steps: [
      '看網址列最右邊，如果有一個小螢幕加向下箭頭的「安裝」圖示，點它再按「安裝」。',
      '沒看到的話，點瀏覽器右上角的「⋮」或「⋯」選單。',
      'Chrome 選「投放、儲存及分享」（舊版叫「儲存並分享」），Edge 選「應用程式」，再點「建立捷徑」或「安裝」。',
    ],
  },
};

const PHONE_GUIDES = {
  embedded: '點選單 → 用外部瀏覽器開啟',
  line: 'LINE ⋯ → 以預設瀏覽器開啟',
  ios: 'Safari 分享 → 加入主畫面 → 新增',
  android: 'Chrome ⋮ → 加到主畫面或安裝',
};

function detectGuide(): Guide {
  const ua = navigator.userAgent || '';
  if (/\bLine\//i.test(ua)) return 'line';
  const iPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/i.test(ua) || iPadOS) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

function isStandalone() {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: window-controls-overlay)').matches || nav.standalone === true;
}

export default function InstallDesktopShortcut() {
  const [phone, setPhone] = useState(false);
  const [embedded, setEmbedded] = useState(false);
  const triedExternal = useRef(false);
  const [mode, setMode] = useState<Mode>('checking');
  const [open, setOpen] = useState(false);
  const [guide, setGuide] = useState<Guide>('desktop');
  const [note, setNote] = useState('');
  const promptRef = useRef<InstallPromptEvent | null>(null);

  useEffect(() => {
    const ua = navigator.userAgent;
    const mobile = /iPhone|iPod/i.test(ua) || (/Android/i.test(ua) && /\bMobile\b/i.test(ua));
    const platform = detectGuide();
    const inApp = platform === 'line' || !!detectInAppBrowser(ua) || /MicroMessenger|TikTok|BytedanceWebview|FBMessenger|ThreadsApp|;\s*wv\b/i.test(ua);
    setPhone(mobile);
    setGuide(platform);
    if (mobile) {
      const { search, href } = window.location;
      setEmbedded(platform !== 'line' && inApp);
      triedExternal.current = platform === 'line' && (externalOpenFailed(search, 'line') || wantsInstallSheet(search));
      if (triedExternal.current || (platform === 'ios' && wantsInstallSheet(search))) setOpen(true);
      if (platform !== 'line' && wantsInstallSheet(search)) {
        window.history.replaceState(window.history.state, '', stripInstallParams(href));
      }
    }
    // 全站與獨立盾牌共用 scope，視窗模式無法識別桌面圖示。內建瀏覽器仍須能轉出。
    setMode(isStandalone() && !(mobile && inApp) ? 'standalone' : 'ready');
    const onPrompt = (event: Event) => {
      event.preventDefault();
      promptRef.current = event as InstallPromptEvent;
      setMode(current => current === 'checking' ? 'ready' : current);
    };
    const onInstalled = () => {
      if (mobile && platform === 'line') return;
      promptRef.current = null;
      setOpen(false);
      setNote('');
      setMode('installed');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const onClick = async () => {
    if (phone && guide === 'line') {
      setOpen(true);
      if (!triedExternal.current) {
        triedExternal.current = true;
        try {
          window.location.assign(withOpenExternalBrowser(window.location.href));
        } catch {
          // LINE 拒絕導覽時保留同一行手動操作。
        }
      }
      return;
    }
    const pending = promptRef.current;
    if (pending) {
      promptRef.current = null;
      try {
        await pending.prompt();
        const choice = await pending.userChoice;
        if (choice.outcome === 'accepted') {
          if (phone) {
            // 接受邀請不等於安裝完成，只有 appinstalled 能確認。
            setNote('已送出要求，請稍後查看主畫面');
            setOpen(true);
            return;
          }
          setOpen(false);
          setMode('installed');
        } else {
          setNote(phone ? '' : '剛才沒有安裝。想再試一次，可以照下面的步驟加到桌面。');
          setOpen(true);
        }
      } catch {
        setNote('');
        setOpen(true);
      }
      return;
    }
    setOpen(value => phone || !value);
  };

  if ((!phone && mode === 'standalone') || mode === 'installed') {
    return (
      <section className={styles.wrap} lang="zh-Hant" data-install-shortcut data-install-state={mode} data-phone={phone}>
        <p className={styles.done} role="status">
          <img className={styles.doneShield} src="/pwa/shensha-0800-192.png" alt="" aria-hidden="true" width={36} height={36} draggable={false} />
          <span>{phone ? '瀏覽器已確認安裝' : mode === 'standalone' ? '已從桌面捷徑開啟' : '已加到桌面，之後點 0800 盾牌就能直接打開'}</span>
        </p>
      </section>
    );
  }

  const current = GUIDES[guide];
  return (
    <section className={styles.wrap} lang="zh-Hant" data-install-shortcut data-install-state={mode} data-phone={phone}>
      <button
        type="button"
        className={styles.button}
        onClick={() => void onClick()}
        aria-expanded={phone ? undefined : open}
        aria-controls="zbs-install-guide"
        data-install-button
      >
        <img className={styles.shield} src="/pwa/shensha-0800-192.png" alt="" aria-hidden="true" width={40} height={40} draggable={false} />
        <span className={styles.label}>
          <span className={styles.main}>{!phone ? '加到桌面捷徑' : mode === 'standalone' ? '找不到桌面圖示？' : '安裝到桌面'}</span>
          {!phone && <span className={styles.sub}>下次點桌面的 0800 盾牌，就能直接打開</span>}
        </span>
        {!phone && <span className={styles.plus} aria-hidden="true">＋</span>}
      </button>

      {open && phone && guide !== 'desktop' ? (
        <div id="zbs-install-guide" className={styles.guide} data-install-guide={guide} role="status">
          {note || PHONE_GUIDES[embedded ? 'embedded' : guide]}
        </div>
      ) : open && (
        <div id="zbs-install-guide" className={styles.guide} data-install-guide={guide}>
          {note && <p className={styles.note}>{note}</p>}
          <p className={styles.guideTitle}>{current.title}</p>
          <ol className={styles.steps}>
            {current.steps.map((step, index) => (
              <li key={step}>
                <span className={styles.stepNo} aria-hidden="true">{index + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <button type="button" className={styles.close} onClick={() => setOpen(false)} data-install-close>知道了，收起來</button>
        </div>
      )}
    </section>
  );
}
