'use client';

import { useEffect, useRef, useState } from 'react';
import { detectInAppBrowser, externalOpenFailed, isSamsungInternet, stripInstallParams, wantsInstallSheet, withOpenExternalBrowser } from '../lib/install-shield';
import { takeCapturedInstallPrompt, clearCapturedInstallPrompt, copyCurrentLink } from '../lib/install-prompt-capture';
import styles from './InstallDesktopShortcut.module.css';

/**
 * 「加到桌面捷徑」：讓親友在自己的電腦或手機，把 /ziwei-bazi-shensha 加成 0800 盾牌桌面捷徑。
 * 支援一鍵安裝的瀏覽器（電腦 Chrome／Edge、Android Chrome、三星網際網路）會收到 beforeinstallprompt，按下按鈕直接跳出系統安裝視窗。
 * 系統安裝事件若在畫面準備好之前就送出，由 app/layout.tsx 的早期腳本先接住，這裡掛載時再取用，不會漏接。
 * 其他情況（iPhone Safari、LINE／臉書／IG 內建瀏覽器、尚未觸發安裝提示的電腦瀏覽器）按下後展開對應裝置的簡單步驟。
 */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};
type Guide = 'line' | 'inapp' | 'ios' | 'samsung' | 'android' | 'desktop';
type Mode = 'checking' | 'ready' | 'standalone' | 'installed';

const GUIDES: Record<Guide, { title: string; steps: string[] }> = {
  line: {
    title: '你正在 LINE 裡看這個網頁，這裡不能直接安裝',
    steps: [
      '點右下角或右上角的「⋯」選單。',
      '選「以預設瀏覽器開啟」（有的版本寫「在其他瀏覽器開啟」），就會換到 Chrome 或 Safari。',
      '也可以按下面的「一鍵複製本頁網址」，再打開 Chrome 或 Safari 貼上前往。',
      '換到瀏覽器後，再點一次「安裝到桌面」。',
    ],
  },
  inapp: {
    title: '你正在 App 內建的瀏覽器，這裡不能直接安裝',
    steps: [
      '點右上角或右下角的「⋯」或「⋮」選單。',
      '選「用瀏覽器開啟」（或「在 Safari 中開啟」、「以其他應用程式開啟」）。',
      '也可以按下面的「一鍵複製本頁網址」，再打開 Chrome 或 Safari 貼上前往。',
      '換到瀏覽器後，再點一次「安裝到桌面」。',
    ],
  },
  ios: {
    title: 'iPhone／iPad 這樣加到桌面',
    steps: [
      '點畫面下方（或上方）的「分享」圖示，就是一個方框加向上箭頭。',
      '往下滑，點「加入主畫面」。',
      '按右上角「新增」，桌面就會出現 0800 盾牌。',
    ],
  },
  samsung: {
    title: '三星手機這樣加到桌面',
    steps: [
      '點畫面下方的「≡」選單。',
      '點「加入頁面至」，再選「主畫面」。',
      '按「新增」，桌面就會出現 0800 盾牌。',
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

function detectGuide(): Guide {
  const ua = navigator.userAgent || '';
  if (/\bLine\//i.test(ua)) return 'line';
  if (detectInAppBrowser(ua) || /MicroMessenger|TikTok|BytedanceWebview|FBMessenger|ThreadsApp|;\s*wv\b/i.test(ua)) return 'inapp';
  const iPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/i.test(ua) || iPadOS) return 'ios';
  if (/Android/i.test(ua)) return isSamsungInternet(ua) ? 'samsung' : 'android';
  return 'desktop';
}

function isStandalone() {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: window-controls-overlay)').matches || nav.standalone === true;
}

export default function InstallDesktopShortcut() {
  const [phone, setPhone] = useState(false);
  const triedExternal = useRef(false);
  const [mode, setMode] = useState<Mode>('checking');
  const [open, setOpen] = useState(false);
  const [guide, setGuide] = useState<Guide>('desktop');
  const [note, setNote] = useState('');
  const [prompting, setPrompting] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'fail'>('idle');
  // 從桌面 App 模式打開時，伺服器先畫出的是安裝按鈕；交給 CSS 依 display-mode 直接顯示「已安裝在桌面」，畫面就不會先閃按鈕再跳掉（避免跳動）。
  const [cssStandaloneSafe, setCssStandaloneSafe] = useState(true);
  const promptRef = useRef<InstallPromptEvent | null>(null);

  useEffect(() => {
    const ua = navigator.userAgent;
    const mobile = /iPhone|iPod/i.test(ua) || (/Android/i.test(ua) && /\bMobile\b/i.test(ua));
    const platform = detectGuide();
    const inApp = platform === 'line' || platform === 'inapp';
    setCssStandaloneSafe(!(mobile && inApp));
    setPhone(mobile);
    setGuide(platform);
    if (mobile) {
      const { search, href } = window.location;
      triedExternal.current = platform === 'line' && (externalOpenFailed(search, 'line') || wantsInstallSheet(search));
      if (triedExternal.current || (platform === 'ios' && wantsInstallSheet(search))) setOpen(true);
      if (platform !== 'line' && wantsInstallSheet(search)) {
        window.history.replaceState(window.history.state, '', stripInstallParams(href));
      }
    }
    // 已經從桌面／主畫面的 App 模式打開：顯示「已安裝在桌面」，不再推銷安裝。內建瀏覽器仍須能轉出。
    setMode(isStandalone() && !(mobile && inApp) ? 'standalone' : 'ready');
    const adopt = (event: InstallPromptEvent | null) => {
      if (event) promptRef.current = event;
    };
    const onPrompt = (event: Event) => {
      event.preventDefault();
      adopt(event as InstallPromptEvent);
    };
    // 畫面準備好之前就送出的系統安裝事件：早期腳本已存起來，直接取用。
    adopt(takeCapturedInstallPrompt() as InstallPromptEvent | null);
    const onEarlyPrompt = () => adopt(takeCapturedInstallPrompt() as InstallPromptEvent | null);
    const onInstalled = () => {
      if (mobile && platform === 'line') return;
      promptRef.current = null;
      clearCapturedInstallPrompt();
      setOpen(false);
      setNote('');
      setPrompting(false);
      setMode('installed');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('tdh:installprompt', onEarlyPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('tdh:installprompt', onEarlyPrompt);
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
    const pending = promptRef.current ?? (takeCapturedInstallPrompt() as InstallPromptEvent | null);
    if (pending && guide !== 'inapp') {
      promptRef.current = null;
      clearCapturedInstallPrompt();
      setPrompting(true);
      try {
        await pending.prompt();
        const choice = await pending.userChoice;
        setPrompting(false);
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
          setNote('剛才按了取消，沒有安裝。想再裝一次，可以照下面的步驟加到桌面。');
          setOpen(true);
        }
      } catch {
        setPrompting(false);
        setNote('');
        setOpen(true);
      }
      return;
    }
    setNote('');
    setOpen(value => phone || !value);
  };

  const doneBox = (text: string, cssOnly: boolean) => (
    <p className={cssOnly ? styles.done + ' ' + styles.doneCss : styles.done} role="status" data-install-done={cssOnly ? 'css' : 'js'}>
      <img className={styles.doneShield} src="/pwa/shensha-0800-192.png" alt="" aria-hidden="true" width={36} height={36} draggable={false} />
      <span>{text}</span>
    </p>
  );

  if (mode === 'standalone' || mode === 'installed') {
    return (
      <section className={styles.wrap} lang="zh-Hant" data-install-shortcut data-install-state={mode} data-phone={phone}>
        {doneBox(mode === 'standalone' ? '✓ 已安裝在桌面，歡迎回來' : phone ? '✓ 已安裝在桌面，回到主畫面點 0800 盾牌就能打開' : '✓ 已安裝在桌面，之後點 0800 盾牌就能直接打開', false)}
      </section>
    );
  }

  const current = GUIDES[guide];
  const inAppGuide = guide === 'line' || guide === 'inapp';
  return (
    <section className={styles.wrap} lang="zh-Hant" data-install-shortcut data-install-state={mode} data-phone={phone} data-css-standalone={cssStandaloneSafe ? 'on' : 'off'}>
      {cssStandaloneSafe && doneBox('✓ 已安裝在桌面，歡迎回來', true)}
      <div className={styles.installUi}>
      <button
        type="button"
        className={styles.button}
        onClick={() => void onClick()}
        aria-expanded={open}
        aria-controls="zbs-install-guide"
        aria-busy={prompting || undefined}
        data-install-button
      >
        <img className={styles.shield} src="/pwa/shensha-0800-192.png" alt="" aria-hidden="true" width={40} height={40} draggable={false} />
        <span className={styles.label}>
          <span className={styles.main}>{prompting ? '安裝中…' : !phone ? '加到桌面捷徑' : '安裝到桌面'}</span>
          {!phone && <span className={styles.sub}>下次點桌面的 0800 盾牌，就能直接打開</span>}
        </span>
        {!phone && <span className={styles.plus} aria-hidden="true">＋</span>}
      </button>

      {open && (
        <div id="zbs-install-guide" className={styles.guide} data-install-guide={guide}>
          {note && <p className={styles.note} role="status">{note}</p>}
          <p className={styles.guideTitle}>{current.title}</p>
          <ol className={styles.steps}>
            {current.steps.map((step) => (
              <li key={step}>
                <span className={styles.stepNo} aria-hidden="true">{current.steps.indexOf(step) + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          {inAppGuide && (
            <>
              <button
                type="button"
                className={styles.copy}
                data-install-copy
                onClick={async () => setCopyState((await copyCurrentLink()) ? 'ok' : 'fail')}
              >
                一鍵複製本頁網址
              </button>
              {copyState !== 'idle' && (
                <p className={styles.note} role="status">
                  {copyState === 'ok' ? '已複製！請打開 Chrome 或 Safari，在網址列貼上後前往。' : '這個瀏覽器不讓自動複製，請直接複製網址列上的網址。'}
                </p>
              )}
            </>
          )}
          <button type="button" className={styles.close} onClick={() => setOpen(false)} data-install-close>知道了，收起來</button>
        </div>
      )}
      </div>
    </section>
  );
}
