'use client';

import { useEffect, useRef, useState } from 'react';
import { detectDesktopBrowser, detectInAppBrowser, externalOpenFailed, isSamsungInternet, stripInstallParams, wantsInstallSheet, withOpenExternalBrowser } from '../lib/install-shield';
import { takeCapturedInstallPrompt, clearCapturedInstallPrompt, copyCurrentLink, wasAppInstalledEarly } from '../lib/install-prompt-capture';
import styles from './InstallDesktopShortcut.module.css';

/**
 * 「安裝到桌面」：讓親友在自己的電腦或手機，把 /ziwei-bazi-shensha 加成 0800 盾牌桌面捷徑。
 * 先自動：瀏覽器已經準備好系統安裝視窗（beforeinstallprompt，由 app/layout.tsx 的早期腳本先接住）時，
 * 按一下按鈕就直接跳出系統安裝視窗，不用看任何步驟。
 * 不能自動時：依偵測到的瀏覽器，顯示 2～3 個簡單步驟，一步一步帶著做到好。
 */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};
type Guide = 'line' | 'inapp' | 'ios' | 'samsung' | 'android' | 'desktop' | 'desktop-safari' | 'desktop-other';
type Mode = 'checking' | 'ready' | 'standalone' | 'installed';

const GUIDES: Record<Guide, { title: string; lead: string; steps: string[] }> = {
  line: {
    title: '先換到手機的瀏覽器，就能安裝',
    lead: '你正在 LINE 裡面看，這裡沒辦法直接安裝。',
    steps: [
      '按下面的「一鍵複製網址」，或點右上角、右下角的「⋯」，選「以預設瀏覽器開啟」。',
      '打開手機的 Chrome 或 Safari，貼上網址前往，再點一次「安裝到桌面」。',
    ],
  },
  inapp: {
    title: '先換到手機的瀏覽器，就能安裝',
    lead: '你正在 App 裡面看，這裡沒辦法直接安裝。',
    steps: [
      '按下面的「一鍵複製網址」，或點右上角的「⋯」，選「用瀏覽器開啟」（或「在 Safari 中開啟」）。',
      '打開手機的 Chrome 或 Safari，貼上網址前往，再點一次「安裝到桌面」。',
    ],
  },
  ios: {
    title: 'iPhone／iPad 這樣加到桌面',
    lead: '跟著下面兩步做，大約 10 秒就完成。',
    steps: [
      '點畫面下方（或上方）的「分享」圖示，就是一個方框加向上箭頭。',
      '往下滑，點「加入主畫面」，再點右上角「加入」，桌面就會出現 0800 盾牌。',
    ],
  },
  samsung: {
    title: '三星手機這樣加到桌面',
    lead: '安裝視窗還沒出現，先照下面兩步做就可以。',
    steps: [
      '點畫面下方的「≡」選單。',
      '點「加入頁面至」，選「主畫面」，再按「新增」，桌面就會出現 0800 盾牌。',
    ],
  },
  android: {
    title: 'Android 手機這樣加到桌面',
    lead: '安裝視窗還沒出現，先照下面兩步做就可以。',
    steps: [
      '點瀏覽器右上角的「⋮」選單。',
      '點「加到主畫面」或「安裝應用程式」，再按「安裝」，桌面就會出現 0800 盾牌。',
    ],
  },
  desktop: {
    title: '電腦這樣加到桌面',
    lead: '安裝視窗還沒出現，先照下面兩步做就可以。',
    steps: [
      '看網址列最右邊，有一個小螢幕加向下箭頭的「安裝」圖示就點它；沒看到的話，點右上角的「⋮」或「⋯」選單。',
      'Chrome 選「投放、儲存及分享」，Edge 選「應用程式」，再點「安裝」或「建立捷徑」，桌面就會出現 0800 盾牌。',
    ],
  },
  'desktop-safari': {
    title: 'Mac 的 Safari 這樣加到 Dock',
    lead: '跟著下面兩步做就可以。',
    steps: [
      '點畫面最上方選單列的「檔案」。',
      '選「加入 Dock」，Dock 就會出現 0800 盾牌。',
    ],
  },
  'desktop-other': {
    title: '這個瀏覽器這樣把本頁存起來',
    lead: '建議改用 Chrome 或 Edge 開啟本頁，就能一鍵安裝。',
    steps: [
      '按 Ctrl + D（Mac：⌘ + D），把本頁加入書籤。',
      '下次從書籤列直接開啟。',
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
  const desktop = detectDesktopBrowser(ua);
  if (desktop === 'safari-mac') return 'desktop-safari';
  if (desktop === 'other') return 'desktop-other';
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
  const [canAuto, setCanAuto] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'fail'>('idle');
  // 使用者在系統安裝視窗按了「安裝」：只顯示進度，等安裝完成；這時不顯示「安裝視窗還沒出現」的手動步驟。
  const [awaitingInstall, setAwaitingInstall] = useState(false);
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
    setMode(isStandalone() && !(mobile && inApp) ? 'standalone' : wasAppInstalledEarly() && !inApp ? 'installed' : 'ready');
    const adopt = (event: InstallPromptEvent | null) => {
      if (!event) return;
      promptRef.current = event;
      setCanAuto(true);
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
      setCanAuto(false);
      setOpen(false);
      setNote('');
      setPrompting(false);
      setAwaitingInstall(false);
      setMode('installed');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('tdh:installprompt', onEarlyPrompt);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('tdh:appinstalled-early', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('tdh:installprompt', onEarlyPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('tdh:appinstalled-early', onInstalled);
    };
  }, []);

  const runPrompt = async (pending: InstallPromptEvent) => {
    promptRef.current = null;
    clearCapturedInstallPrompt();
    setCanAuto(false);
    setPrompting(true);
    setNote('');
    setAwaitingInstall(false);
    try {
      await pending.prompt();
      const choice = await pending.userChoice;
      setPrompting(false);
      if (choice.outcome === 'accepted') {
        // 接受邀請不等於安裝完成，等 appinstalled 再顯示「已安裝在桌面」。
        setNote('好的！正在幫你安裝到桌面，完成後這裡會顯示「已安裝在桌面」。');
        setAwaitingInstall(true);
        setOpen(true);
      } else {
        setNote('剛才按了取消，還沒有安裝。想再裝一次，可以照下面的步驟加到桌面。');
        setOpen(true);
      }
    } catch {
      setPrompting(false);
      setNote('安裝視窗這次沒有跳出來，照下面的步驟也可以加到桌面。');
      setOpen(true);
    }
  };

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
    if (pending && guide !== 'inapp' && guide !== 'line') {
      setOpen(false);
      await runPrompt(pending);
      return;
    }
    setNote('');
    setAwaitingInstall(false);
    setOpen(value => phone || !value);
  };

  const retryAuto = async () => {
    const pending = promptRef.current ?? (takeCapturedInstallPrompt() as InstallPromptEvent | null);
    if (!pending) {
      setCanAuto(false);
      return;
    }
    await runPrompt(pending);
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
  const showRetry = canAuto && !inAppGuide;
  return (
    <section className={styles.wrap} lang="zh-Hant" data-install-shortcut data-install-state={mode} data-phone={phone} data-css-standalone={cssStandaloneSafe ? 'on' : 'off'} data-install-auto={canAuto ? 'ready' : 'wait'}>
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
          {!awaitingInstall && <p className={styles.guideTitle}>{current.title}</p>}
          {!awaitingInstall && <p className={styles.lead}>{current.lead}</p>}
          {inAppGuide && !awaitingInstall && (
            <>
              <button
                type="button"
                className={styles.copy}
                data-install-copy
                onClick={async () => setCopyState((await copyCurrentLink()) ? 'ok' : 'fail')}
              >
                {copyState === 'ok' ? '已複製！' : '一鍵複製網址'}
              </button>
              {copyState !== 'idle' && (
                <p className={styles.note} role="status">
                  {copyState === 'ok' ? '已複製！請打開 Chrome 或 Safari，在網址列貼上後前往。' : '這個瀏覽器不讓自動複製，請直接複製網址列上的網址。'}
                </p>
              )}
            </>
          )}
          {!awaitingInstall && <ol className={styles.steps}>
            {current.steps.map((step, index) => (
              <li key={step}>
                <span className={styles.stepNo} aria-hidden="true">{index + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>}
          {showRetry && !awaitingInstall && (
            <button type="button" className={styles.copy} data-install-retry onClick={() => void retryAuto()}>
              重新嘗試一鍵安裝
            </button>
          )}
          <button type="button" className={styles.close} onClick={() => setOpen(false)} data-install-close>知道了，收起來</button>
        </div>
      )}
      </div>
    </section>
  );
}
