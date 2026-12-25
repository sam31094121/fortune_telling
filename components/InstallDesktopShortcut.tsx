'use client';

import { useEffect, useRef, useState } from 'react';
import { detectDesktopBrowser, detectInAppBrowser, externalOpenFailed, isSamsungInternet, stripInstallParams, wantsInstallSheet, withOpenExternalBrowser } from '../lib/install-shield';
import { takeCapturedInstallPrompt, clearCapturedInstallPrompt, copyCurrentLink, wasAppInstalledEarly } from '../lib/install-prompt-capture';
import styles from './InstallDesktopShortcut.module.css';

/**
 * 「安裝到桌面」：讓親友在自己的電腦或手機，把 /ziwei-bazi-shensha 加成 0800 盾牌桌面捷徑。
 * 老人家也看得懂：畫面只放「一個大按鈕＋一句短話」，需要步驟時才展開 2～3 個大字步驟，不放長段落。
 * 先自動：瀏覽器已經準備好系統安裝視窗（beforeinstallprompt，由 app/layout.tsx 的早期腳本先接住）時，
 * 按一下按鈕就直接跳出系統安裝視窗。
 * 安卓 Chrome 沒有跳出系統安裝視窗（常見原因：手機已經裝過主站「太極命理」，系統就不讓同一網站再自動安裝第二個）：
 * 自動改走「建立捷徑」三步驟，讓舊的「太極命理」和新的「0800 盾牌」兩個圖示都留在桌面。
 */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};
export type Guide = 'line' | 'inapp' | 'ios' | 'samsung' | 'android' | 'desktop' | 'desktop-safari' | 'desktop-other';
type Mode = 'checking' | 'ready' | 'standalone' | 'installed';
type Step = { text: string; hint?: string };

/** 系統安裝視窗通常在開頁後很快送出；等這麼久還沒來，才判定「這次不能自動安裝」。 */
export const AUTO_PROMPT_WAIT_MS = 2500;

/** 紫微八字神煞的專屬獨立網址：在這裡安卓 Chrome 會把它當成全新的 App，一鍵就能跳出安裝視窗。 */
export const DEDICATED_INSTALL_HOST = 'ziwei-0800.vercel.app';
export const DEDICATED_INSTALL_URL = 'https://ziwei-0800.vercel.app/?install=1';

export function isDedicatedInstallHost(host: string) {
  return (host || '').split(':')[0].trim().toLowerCase() === DEDICATED_INSTALL_HOST;
}

export const GUIDES: Record<Guide, { title: string; steps: Step[] }> = {
  line: {
    title: '先換到手機瀏覽器',
    steps: [
      { text: '按「一鍵複製網址」' },
      { text: '打開 Chrome 或 Safari 貼上' },
      { text: '再點一次安裝按鈕' },
    ],
  },
  inapp: {
    title: '先換到手機瀏覽器',
    steps: [
      { text: '按「一鍵複製網址」' },
      { text: '打開 Chrome 或 Safari 貼上' },
      { text: '再點一次安裝按鈕' },
    ],
  },
  ios: {
    title: 'iPhone 這樣加',
    steps: [
      { text: '點「分享」圖示', hint: '方框加向上箭頭' },
      { text: '點「加入主畫面」' },
      { text: '點「加入」' },
    ],
  },
  samsung: {
    title: '三步放上 0800 盾牌',
    steps: [
      { text: '點「≡」選單' },
      { text: '點「將頁面新增至主螢幕」' },
      { text: '點「新增」', hint: '盾牌和「太極命理」各自獨立' },
    ],
  },
  android: {
    title: '三步多放一個盾牌',
    steps: [
      { text: '點右上角「⋮」' },
      { text: '點「加到主畫面」' },
      { text: '選「建立捷徑」', hint: '不選安裝，桌面多一個盾牌' },
    ],
  },
  desktop: {
    title: '電腦這樣加到桌面',
    steps: [
      { text: '點網址列右邊的安裝圖示' },
      { text: '或點右上角「⋮」選單' },
      { text: '點「安裝」' },
    ],
  },
  'desktop-safari': {
    title: 'Mac 這樣加到 Dock',
    steps: [
      { text: '點上方「檔案」' },
      { text: '選「加入 Dock」' },
    ],
  },
  'desktop-other': {
    title: '建議改用 Chrome 或 Edge',
    steps: [
      { text: '按 Ctrl + D 加入書籤' },
      { text: '下次從書籤打開' },
    ],
  },
};

/** 已經從桌面 App 打開、但想再多放一個 0800 盾牌時的步驟。 */
export const STANDALONE_EXTRA_STEPS: Step[] = [
  { text: '點「⋮」→「在 Chrome 中開啟」' },
  { text: '加到主畫面 → 建立捷徑' },
];

export function detectGuideFrom(ua: string, platform = '', maxTouchPoints = 0): Guide {
  if (/\bLine\//i.test(ua)) return 'line';
  if (detectInAppBrowser(ua) || /MicroMessenger|TikTok|BytedanceWebview|FBMessenger|ThreadsApp|;\s*wv\b/i.test(ua)) return 'inapp';
  const iPadOS = platform === 'MacIntel' && maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/i.test(ua) || iPadOS) return 'ios';
  if (/Android/i.test(ua)) return isSamsungInternet(ua) ? 'samsung' : 'android';
  const desktop = detectDesktopBrowser(ua);
  if (desktop === 'safari-mac') return 'desktop-safari';
  if (desktop === 'other') return 'desktop-other';
  return 'desktop';
}

function detectGuide(): Guide {
  return detectGuideFrom(navigator.userAgent || '', navigator.platform || '', navigator.maxTouchPoints || 0);
}

export type InstallView = {
  /** native＝系統安裝視窗可用；manual＝要照步驟；wait＝還在等系統安裝視窗；jump＝舊網址上的安卓 Chrome 一鍵前往專屬網址安裝 */
  path: 'native' | 'manual' | 'wait' | 'jump';
  button: string;
  line: string;
  /** 安卓 Chrome 不能自動安裝：主站裝過也能再放一個盾牌 */
  dual: boolean;
};

/** 依瀏覽器與「系統安裝視窗有沒有來」決定按鈕文字與那一句短話。 */
export function chooseInstallView(guide: Guide, canAuto: boolean, settled: boolean, phone: boolean, dedicatedHost = false): InstallView {
  const inApp = guide === 'line' || guide === 'inapp';
  if (canAuto && !inApp) return { path: 'native', button: '一鍵裝上 0800 盾牌', line: '點一下，把 0800 盾牌放上桌面', dual: false };
  if (guide === 'android') {
    if (!settled) return { path: 'wait', button: '安裝到桌面', line: '點一下，把 0800 盾牌放上桌面', dual: false };
    // 舊網址：手機已裝過主站時系統不給安裝視窗，改成一鍵帶去專屬網址，到那裡再點一下就能跳出安裝視窗。
    if (!dedicatedHost) return { path: 'jump', button: '前往專屬頁一鍵裝 0800 盾牌', line: '點一下，到專屬頁就能一鍵裝上', dual: true };
    return { path: 'manual', button: '按這裡多放一個 0800 盾牌', line: '主站裝過了也能裝，兩個圖示都能留', dual: true };
  }
  if (guide === 'samsung') return { path: 'manual', button: '按這裡放上 0800 盾牌', line: '跟著三步，盾牌就上桌面', dual: false };
  if (inApp) return { path: 'manual', button: '安裝到桌面', line: '先換到手機瀏覽器就能裝', dual: false };
  if (guide === 'ios') return { path: 'manual', button: '安裝到桌面', line: '跟著三步，盾牌就上桌面', dual: false };
  return { path: 'manual', button: phone ? '安裝到桌面' : '加到桌面捷徑', line: '點一下，把 0800 盾牌放上桌面', dual: false };
}

function isStandalone() {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: window-controls-overlay)').matches || nav.standalone === true;
}

const bigStep: React.CSSProperties = { fontSize: 18, fontWeight: 800, lineHeight: 1.45, color: '#fff8e1' };
const hintStyle: React.CSSProperties = { display: 'block', fontSize: 15, fontWeight: 600, color: '#ffd98a', marginTop: 2 };
const lineStyle: React.CSSProperties = { margin: 0, minHeight: 26, textAlign: 'center', fontSize: 16, fontWeight: 800, lineHeight: 1.5, color: '#fff3b0' };
const bigButton: React.CSSProperties = { minHeight: 52, fontSize: 17 };

export default function InstallDesktopShortcut() {
  const [phone, setPhone] = useState(false);
  const triedExternal = useRef(false);
  const [mode, setMode] = useState<Mode>('checking');
  const [open, setOpen] = useState(false);
  const [guide, setGuide] = useState<Guide>('desktop');
  const [note, setNote] = useState('');
  const [prompting, setPrompting] = useState(false);
  const [canAuto, setCanAuto] = useState(false);
  const [settled, setSettled] = useState(false);
  const [extraOpen, setExtraOpen] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'fail'>('idle');
  // 使用者在系統安裝視窗按了「安裝」：只顯示進度，等安裝完成；這時不顯示手動步驟。
  const [awaitingInstall, setAwaitingInstall] = useState(false);
  // 從桌面 App 模式打開時，伺服器先畫出的是安裝按鈕；交給 CSS 依 display-mode 直接顯示「已安裝在桌面」，畫面就不會先閃按鈕再跳掉（避免跳動）。
  const [cssStandaloneSafe, setCssStandaloneSafe] = useState(true);
  // 是否正在專屬獨立網址上（開頁後才判斷，伺服器與第一次畫面保持一致）。
  const [dedicatedHost, setDedicatedHost] = useState(false);
  const promptRef = useRef<InstallPromptEvent | null>(null);

  useEffect(() => {
    const ua = navigator.userAgent;
    const mobile = /iPhone|iPod/i.test(ua) || (/Android/i.test(ua) && /\bMobile\b/i.test(ua));
    const platform = detectGuide();
    const inApp = platform === 'line' || platform === 'inapp';
    setDedicatedHost(isDedicatedInstallHost(window.location.hostname));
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
    const timer = window.setTimeout(() => setSettled(true), AUTO_PROMPT_WAIT_MS);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('tdh:installprompt', onEarlyPrompt);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('tdh:appinstalled-early', onInstalled);
    return () => {
      window.clearTimeout(timer);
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
        setNote('安裝中，完成後會顯示「已安裝在桌面」');
        setAwaitingInstall(true);
        setOpen(true);
      } else {
        setNote('剛才按了取消，想裝時再點一次');
        setSettled(true);
        setOpen(true);
      }
    } catch {
      setPrompting(false);
      setNote('安裝視窗沒跳出來，照下面步驟做');
      setSettled(true);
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

  // 手機：第一張畫面（伺服器輸出）就先把安裝區排到最上面，不等 JavaScript 判斷手機，避免內容往下跳（CLS）。
  const earlyPhoneOrder = (
    <style>{'@media (max-width:767px){[data-install-shortcut]{order:-1;margin:0 auto 16px}[data-install-shortcut] [data-install-sub]{display:none}}'}</style>
  );
  const doneBox = (text: string, cssOnly: boolean) => (
    <p className={cssOnly ? styles.done + ' ' + styles.doneCss : styles.done} role="status" data-install-done={cssOnly ? 'css' : 'js'}>
      <img className={styles.doneShield} src="/pwa/shensha-0800-192.png" alt="" aria-hidden="true" width={36} height={36} draggable={false} />
      <span>{text}</span>
    </p>
  );

  const copyButton = (label: string) => (
    <>
      <button
        type="button"
        className={styles.copy}
        style={bigButton}
        data-install-copy
        onClick={async () => setCopyState((await copyCurrentLink()) ? 'ok' : 'fail')}
      >
        {copyState === 'ok' ? '已複製！' : label}
      </button>
      {copyState !== 'idle' && (
        <p className={styles.note} role="status">
          {copyState === 'ok' ? '已複製！打開 Chrome 或 Safari 貼上' : '請直接複製網址列上的網址'}
        </p>
      )}
    </>
  );

  const stepList = (steps: Step[]) => (
    <ol className={styles.steps}>
      {steps.map((step, index) => (
        <li key={step.text} style={{ alignItems: 'center' }}>
          <span className={styles.stepNo} aria-hidden="true">{index + 1}</span>
          <span style={bigStep}>
            {step.text}
            {step.hint && <small style={hintStyle}>{step.hint}</small>}
          </span>
        </li>
      ))}
    </ol>
  );

  if (mode === 'standalone' || mode === 'installed') {
    return (
      <section className={styles.wrap} lang="zh-Hant" data-install-shortcut data-install-state={mode} data-phone={phone}>{earlyPhoneOrder}
        {doneBox(mode === 'standalone' ? '✓ 已安裝在桌面，歡迎回來' : phone ? '✓ 已安裝在桌面，回到主畫面點 0800 盾牌就能打開' : '✓ 已安裝在桌面，之後點 0800 盾牌就能直接打開', false)}
        {mode === 'standalone' && (
          <div style={{ textAlign: 'center' }}>
            <button
              type="button"
              data-install-extra-toggle
              aria-expanded={extraOpen}
              aria-controls="zbs-install-extra"
              onClick={() => setExtraOpen(v => !v)}
              style={{ minHeight: 48, minWidth: 48, padding: '6px 14px', border: 'none', background: 'transparent', color: '#fff3b0', fontSize: 16, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}
            >
              想再多放一個 0800 盾牌？
            </button>
            {extraOpen && (
              <div id="zbs-install-extra" className={styles.guide} data-install-guide="standalone-extra">
                {stepList(STANDALONE_EXTRA_STEPS)}
                <button type="button" className={styles.close} style={bigButton} onClick={() => setExtraOpen(false)} data-install-close>收起來</button>
              </div>
            )}
          </div>
        )}
      </section>
    );
  }

  const current = GUIDES[guide];
  const inAppGuide = guide === 'line' || guide === 'inapp';
  const showRetry = canAuto && !inAppGuide;
  const view = chooseInstallView(guide, canAuto || awaitingInstall || prompting, settled, phone, dedicatedHost);
  const showCopy = (inAppGuide || view.dual) && !awaitingInstall;
  return (
    <section className={styles.wrap} lang="zh-Hant" data-install-shortcut data-install-state={mode} data-phone={phone} data-css-standalone={cssStandaloneSafe ? 'on' : 'off'} data-install-auto={canAuto ? 'ready' : 'wait'} data-install-path={view.path}>{earlyPhoneOrder}
      {cssStandaloneSafe && doneBox('✓ 已安裝在桌面，歡迎回來', true)}
      <div className={styles.installUi}>
      {view.path === 'jump' ? (
        <a
          className={styles.button}
          href={DEDICATED_INSTALL_URL}
          style={{ textDecoration: 'none', boxSizing: 'border-box' }}
          data-install-button
          data-install-jump
        >
          <img className={styles.shield} src="/pwa/shensha-0800-192.png" alt="" aria-hidden="true" width={40} height={40} draggable={false} />
          <span className={styles.label}>
            <span className={styles.main}>{view.button}</span>
          </span>
          {!phone && <span className={styles.plus} aria-hidden="true">＋</span>}
        </a>
      ) : (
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
          <span className={styles.main}>{prompting ? '安裝中…' : view.button}</span>
          {!phone && view.path !== 'native' && <span className={styles.sub} data-install-sub style={{ fontSize: 15 }}>下次點桌面的 0800 盾牌，就能直接打開</span>}
        </span>
        {!phone && <span className={styles.plus} aria-hidden="true">＋</span>}
      </button>
      )}
      <p style={lineStyle} data-install-line>{view.line}</p>
      {view.path === 'jump' && !open && (
        <button
          type="button"
          data-install-fallback
          aria-expanded={open}
          aria-controls="zbs-install-guide"
          onClick={() => setOpen(true)}
          style={{ alignSelf: 'center', minHeight: 44, padding: '4px 12px', border: 'none', background: 'transparent', color: '#fff3b0', fontSize: 15, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}
        >
          也可以照步驟自己加
        </button>
      )}

      {open && (
        <div id="zbs-install-guide" className={styles.guide} data-install-guide={guide} data-install-dual={view.dual ? 'yes' : undefined}>
          {note && <p className={styles.note} role="status">{note}</p>}
          {!awaitingInstall && <p className={styles.guideTitle} style={{ fontSize: 19 }}>{current.title}</p>}
          {showCopy && inAppGuide && copyButton('一鍵複製網址')}
          {!awaitingInstall && stepList(current.steps)}
          {showCopy && view.dual && copyButton('複製本頁網址')}
          {showRetry && !awaitingInstall && (
            <button type="button" className={styles.copy} style={bigButton} data-install-retry onClick={() => void retryAuto()}>
              重新嘗試一鍵安裝
            </button>
          )}
          <button type="button" className={styles.close} style={bigButton} onClick={() => setOpen(false)} data-install-close>{view.dual ? '我已完成，收起來' : '知道了，收起來'}</button>
        </div>
      )}
      </div>
    </section>
  );
}
