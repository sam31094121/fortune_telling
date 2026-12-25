// 「安裝到桌面」早期捕捉：瀏覽器的 beforeinstallprompt 有時在 React 水合前就送出，
// 元件那時還沒掛上監聽，會漏接，導致按「存到桌面」叫不出系統安裝視窗。
// 因此在 <head> 內嵌一段最早執行的腳本先接住並存起來，各安裝元件掛載時再來拿。
export type CapturedInstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

type InstallWindow = Window & {
  __tdhInstallPrompt?: CapturedInstallPrompt | null;
  __tdhAppInstalled?: boolean;
};

/** 放進 <head> 的早期腳本（越小越好，任何錯誤都吞掉，不影響頁面）。 */
export const INSTALL_PROMPT_CAPTURE_SCRIPT =
  "(function(){try{if(window.__tdhInstallCaptureBound)return;window.__tdhInstallCaptureBound=1;" +
  "window.addEventListener('beforeinstallprompt',function(e){try{e.preventDefault()}catch(x){}window.__tdhInstallPrompt=e;try{window.dispatchEvent(new Event('tdh:installprompt'))}catch(x){}});" +
  "window.addEventListener('appinstalled',function(){window.__tdhInstallPrompt=null;window.__tdhAppInstalled=true;try{window.dispatchEvent(new Event('tdh:appinstalled-early'))}catch(x){}});" +
  "}catch(x){}})();";

/** 取出早期接住、且尚未使用的系統安裝事件。 */
export function takeCapturedInstallPrompt(): CapturedInstallPrompt | null {
  if (typeof window === 'undefined') return null;
  return (window as InstallWindow).__tdhInstallPrompt ?? null;
}

/** 系統安裝事件只能用一次：用過或安裝完成後清掉，避免別的按鈕拿到過期事件。 */
export function clearCapturedInstallPrompt(): void {
  if (typeof window === 'undefined') return;
  (window as InstallWindow).__tdhInstallPrompt = null;
}

/** 元件掛載前是否已經收到 appinstalled。 */
export function wasAppInstalledEarly(): boolean {
  if (typeof window === 'undefined') return false;
  return (window as InstallWindow).__tdhAppInstalled === true;
}

/** 一鍵複製本頁網址（給 LINE／臉書／IG 內建瀏覽器的人貼到 Chrome 或 Safari）。 */
export async function copyCurrentLink(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const url = window.location.href;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(url);
      return true;
    }
  } catch {
    /* 改用下面的備援 */
  }
  try {
    const area = document.createElement('textarea');
    area.value = url;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}
