'use client';

import { useCardWait } from '@/components/useCardWait';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UnifiedBirthForm, type BirthProfile } from '@/components/UnifiedBirthForm';
import BaziIChingShenShaCard from './BaziIChingShenShaCard';
import type { DualChartResult } from '@/lib/dual-chart';
import styles from './dual-chart.module.css';
import ZiweiChart from './ZiweiChart';
import ComparisonCard from './ComparisonCard';
import { useInterfaceLanguage } from '@/components/InterfaceLanguage';
import { dualChartHourStatus } from '@/lib/dual-chart-form';
import DualChartWhoSwitch, { type DualChartWho } from './DualChartWhoSwitch';
import whoStyles from './who-switch.module.css';
import ZiweiBaziShenshaShare from '@/components/ZiweiBaziShenshaShare';
import { readSelfBirthProfile, saveSelfBirthProfile } from '@/lib/self-profile-client';
import { readCanonicalBirthProfile, saveCanonicalBirthProfile } from '@/lib/canonical-birth-profile-client';
import { fromUnifiedBirthProfile, toUnifiedBirthProfile } from '@/lib/canonical-birth-profile';
import { setAnalysisIdentityTarget } from '@/lib/identity-split-client';
import confirmStyles from './submit-confirm.module.css';

const CALCULATE_TIMEOUT_MS = 30000;
/** 2026-12-22 更名：/dual-chart 頁面上的「神煞易經」一律顯示為「紫微八字神煞」。只換顯示文字，不動共用的 lib/dual-chart-form.ts（單一神煞、鬼魅阿修羅也在用）。 */
const PAGE_FORM_COPY = {
  progressTitle: '依序完成欄位，紫微八字神煞才會開始運算',
  unknownHourHint: '紫微八字神煞需要出生時辰；不知道時暫不排盤，確認後可回來補填。',
  hourPickerHint: '還沒選——請在下面點選出生時辰；不知道時暫不產生紫微八字神煞。',
};
function pageHourStatus(profile: BirthProfile) {
  const status = dualChartHourStatus(profile);
  return { ...status, message: status.message.replace('神煞易經', '紫微八字神煞') };
}
const CJK_TEXT = /[\u3400-\u9fff]/;
/** 只讓中文的伺服器／程式訊息直達客人；英文技術訊息（Failed to fetch、Unexpected token…）一律換成白話。 */
function customerError(e: unknown, fallback: string) {
  const name = typeof (e as { name?: unknown })?.name === 'string' ? (e as { name: string }).name : '';
  const message = typeof (e as { message?: unknown })?.message === 'string' ? (e as { message: string }).message : '';
  if (name === 'TypeError') return '網路連線不穩，這次沒有送出成功；請確認連線後再按一次，你填的資料都還在。';
  return message && CJK_TEXT.test(message) ? message : fallback;
}
async function readJson(response: Response): Promise<{ error?: unknown; data?: unknown } | null> {
  const data = await response.json().catch(() => null);
  return data && typeof data === 'object' ? data as { error?: unknown; data?: unknown } : null;
}
function serverError(data: { error?: unknown } | null, status: number, fallback: string) {
  const text = typeof data?.error === 'string' ? data.error : '';
  return new Error(text && CJK_TEXT.test(text) ? text : `${fallback}（代碼 ${status}）。`);
}

/** 空白表單（與原本初始值相同） */
const EMPTY_BIRTH: BirthProfile = { name: '', gender: '', birthDate: '', calendarType: 'solar', country: '台灣', city: '台北' };

/** 2026-12-23 送出後確認提示：只把使用者剛送出的時辰換成看得懂的文字，不參與任何排盤計算。 */
const CONFIRM_HOUR_LABEL: Record<string, string> = {
  zi: '子時（23:00–00:59）', chou: '丑時（01:00–02:59）', yin: '寅時（03:00–04:59）', mao: '卯時（05:00–06:59）',
  chen: '辰時（07:00–08:59）', si: '巳時（09:00–10:59）', wu: '午時（11:00–12:59）', wei: '未時（13:00–14:59）',
  shen: '申時（15:00–16:59）', you: '酉時（17:00–18:59）', xu: '戌時（19:00–20:59）', hai: '亥時（21:00–22:59）',
};
function confirmHourText(profile: BirthProfile) {
  const branch = String(profile.birthHourBranch ?? '');
  if (branch === 'zi' && profile.birthTime === '23:30') return '晚子時（23:00–23:59）';
  if (branch === 'zi' && profile.birthTime === '00:30') return '早子時（00:00–00:59）';
  return CONFIRM_HOUR_LABEL[branch] ?? '已選擇';
}
function confirmDateText(date?: string) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(date ?? '');
  return m ? '西元 ' + m[1] + ' 年 ' + Number(m[2]) + ' 月 ' + Number(m[3]) + ' 日' : (date || '—');
}
type SubmitConfirm = { who: DualChartWho; date: string; hour: string; gender: string };

/**
 * 讀「我自己」記住的生辰：直接沿用全站既有的本人資料檔
 * （lib/self-profile-client.ts 的 tdh_self_birth_profile_v1；沒有時退回 lib/canonical-birth-profile-client.ts 的共用唯一出生資料）。
 * 與 components/UnifiedBirthForm.tsx 選「我自己」時的讀法相同，不另建新的記憶。
 */
function readOwnBirthProfile(): BirthProfile | null {
  const saved = readSelfBirthProfile();
  if (saved && saved.birthDate) return saved;
  const canonical = readCanonicalBirthProfile();
  if (canonical && canonical.subjectType !== 'OTHER' && canonical.birthDate) return toUnifiedBirthProfile(canonical);
  return null;
}

/** 只在「我自己」模式寫入：同步更新既有的本人資料檔與共用唯一出生資料，讓其他頁也能帶出。 */
function rememberOwnBirthProfile(profile: BirthProfile) {
  if (!profile.birthDate) return;
  saveSelfBirthProfile(profile);
  saveCanonicalBirthProfile(fromUnifiedBirthProfile(profile));
}

export default function DualChart({ unlocked, configured, passwordRequired = true, initialFor = 'self' }: { unlocked: boolean; configured: boolean; passwordRequired?: boolean; initialFor?: DualChartWho }) {
  const router = useRouter();
  const { language } = useInterfaceLanguage();
  const languageRef = useRef(language);
  languageRef.current = language;
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState<BirthProfile>({ name: '', gender: '', birthDate: '', calendarType: 'solar', country: '台灣', city: '台北' });
  const [busy, setBusy] = useState(false);
  useCardWait(busy);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState<string[]>([]);
  const [result, setResult] = useState<DualChartResult | null>(null);
  const [printMode, setPrintMode] = useState(false);
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfPageCount, setPdfPageCount] = useState(0);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfProgress, setPdfProgress] = useState(0);
  const [monochrome, setMonochrome] = useState(false);
  const [chartTab, setChartTab] = useState<'bazi' | 'ziwei' | 'comparison'>('bazi');
  const [isMobile, setIsMobile] = useState(false);
  const [printSelection, setPrintSelection] = useState<'bazi' | 'ziwei'>('bazi');
  const resultRef = useRef<HTMLElement>(null);
  const calculateRequestRef = useRef<AbortController | null>(null);
  // ===== 「我自己／親朋好友」雙模式 =====
  const [who, setWho] = useState<DualChartWho>(initialFor);
  const whoRef = useRef<DualChartWho>(initialFor);
  const [ownRemembered, setOwnRemembered] = useState(false);
  const formRef = useRef(form);
  formRef.current = form;
  // 送出後的確認提示：記下按下排盤當下是誰、送出的生日與時辰
  const [submitConfirm, setSubmitConfirm] = useState<SubmitConfirm | null>(null);

  function resetChartView() {
    calculateRequestRef.current?.abort();
    calculateRequestRef.current = null;
    setBusy(false);
    setResult(null);
    setPrintMode(false);
    setError('');
    setMissing([]);
    setSubmitConfirm(null);
  }
  function applyWho(next: DualChartWho) {
    whoRef.current = next;
    setWho(next);
    // 與全站既有的「我自己／親朋好友」身分一致（lib/identity-split-client.ts）
    setAnalysisIdentityTarget(next === 'family' ? 'guest' : 'self');
    if (next === 'self') {
      const own = readOwnBirthProfile();
      setForm(own ? { ...EMPTY_BIRTH, ...own } : { ...EMPTY_BIRTH });
      setOwnRemembered(Boolean(own));
    } else {
      // 親朋好友：清空重填；只清畫面，完全不動記住的本人資料
      setForm({ ...EMPTY_BIRTH });
    }
  }
  useEffect(() => {
    applyWho(initialFor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFor]);
  function chooseWho(next: DualChartWho) {
    if (next === whoRef.current) return;
    // 從「我自己」切走前，先把已填好的本人資料記下來（只在本人模式）
    if (whoRef.current === 'self') rememberOwnBirthProfile(formRef.current);
    resetChartView();
    applyWho(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('for', next);
      window.history.replaceState(window.history.state, '', url);
    } catch { /* 網址更新失敗不影響切換 */ }
  }

  useEffect(() => {
    return () => {
      calculateRequestRef.current?.abort();
      calculateRequestRef.current = null;
    };
  }, []);
  useEffect(() => {
    setIsMobile(window.innerWidth < 768);
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); }, [pdfUrl]);
  useEffect(() => { setPdfUrl(''); setPdfPageCount(0); }, [result, language, monochrome, printSelection]);
  // 列印：命盤內容比一張 A4 高時，整張等比例縮到剛好一頁，避免最下面一行字被擠到第二張空白紙。字級彼此維持同比例。
  useEffect(() => {
    const results = resultRef.current;
    if (!printMode || !results) return;
    const A4_HEIGHT_PX = (297 / 25.4) * 96;
    const fit = () => {
      results.querySelectorAll<HTMLElement>('[data-print-fit]').forEach((sheet) => {
        // 先拿掉最小高度與縮放，量「真實內容高度」（最小高度會讓內容看起來永遠有一整頁高）
        sheet.style.setProperty('zoom', '1');
        sheet.style.setProperty('min-height', '0');
        const natural = sheet.scrollHeight;
        sheet.style.removeProperty('min-height');
        // 八字 A4 以 1:1 滿版為準，不再用 zoom 縮小；縮小會從左上角縮，紙上變成偏左留白。
        // 紫微仍沿用原本過高才縮頁的保護。
        if (sheet.dataset.card === 'bazi-iching-shensha') return;
        // 0.97：留 3% 的邊，列印與螢幕的換行、進位有些微差異，不留邊會又擠出最後一行
        if (natural > A4_HEIGHT_PX * 0.97) sheet.style.setProperty('zoom', String(Math.floor((A4_HEIGHT_PX / natural) * 0.97 * 1000) / 1000));
      });
    };
    fit();
    const parent = results.parentElement!;
    const observer = new ResizeObserver(([entry]) => {
      results.style.setProperty('--a4-screen-scale', String(Math.min(1, entry.contentRect.width / (210 * 96 / 25.4))));
    });
    observer.observe(parent);
    window.addEventListener('beforeprint', fit);
    return () => {
      window.removeEventListener('beforeprint', fit);
      observer.disconnect();
      results.style.removeProperty('--a4-screen-scale');
      results.querySelectorAll<HTMLElement>('[data-print-fit]').forEach((sheet) => sheet.style.removeProperty('zoom'));
    };
  }, [printMode, result, printSelection, monochrome, language]);
  useEffect(() => { if (result) resultRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, [result]);
  useEffect(() => {
    const invalidateChart = () => {
      calculateRequestRef.current?.abort();
      calculateRequestRef.current = null;
      setBusy(false);
      setResult(null);
      setPrintMode(false);
      setPdfUrl('');
      setPdfPageCount(0);
    };
    if (!unlocked) { invalidateChart(); setSubmitConfirm(null); return; }
    // Revalidate the server gate on focus/back navigation; never persist charts.
    const recheck = () => { invalidateChart(); router.refresh(); };
    window.addEventListener('pageshow', recheck);
    const expire = window.setTimeout(recheck, 30 * 60_000);
    return () => { window.removeEventListener('pageshow', recheck); window.clearTimeout(expire); };
  }, [unlocked, router]);
  async function unlock(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const response = await fetch('/api/dual-chart/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
      setPassword(''); setShowPassword(false);
      const data = await readJson(response);
      if (!response.ok) throw serverError(data, response.status, '目前無法驗證密碼，請稍後再試');
      router.refresh();
    } catch (e) { setError(customerError(e, '連線失敗，請稍後再試。')); }
    finally { setBusy(false); }
  }
  async function lock() {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/dual-chart/session', { method: 'DELETE' });
      if (!response.ok) throw new Error('暫時無法鎖定，請再試一次。');
      setResult(null); setForm({}); router.refresh();
    } catch (e) { setError(customerError(e, '連線失敗，請稍後再試。')); }
    finally { setBusy(false); }
  }
  function updateForm(profile: BirthProfile) {
    if (calculateRequestRef.current) {
      calculateRequestRef.current.abort();
      calculateRequestRef.current = null;
      setBusy(false);
    }
    // A completed chart belongs to the submitted profile, not the next edit.
    setResult(null);
    setPrintMode(false);
    setPdfUrl('');
    setPdfPageCount(0);
    setForm(profile);
    setError('');
    setSubmitConfirm(null);
    setMissing(previous => previous.filter(field => field === 'birthDate' ? !profile.birthDate : field === 'gender' ? !profile.gender : field === 'birthHourBranch' ? !dualChartHourStatus(profile).done : false));
  }
  async function calculate(profile: BirthProfile) {
    // 1. 同步防連擊鎖：若已有請求進行中，立即中止舊請求防競態覆蓋
    calculateRequestRef.current?.abort();
    const requestController = new AbortController();
    calculateRequestRef.current = requestController;

    setError(''); setResult(null);
    const hour = dualChartHourStatus(profile);
    const fields = [!profile.birthDate && 'birthDate', !profile.gender && 'gender', !hour.done && 'birthHourBranch'].filter(Boolean) as string[];
    setMissing(fields);
    if (fields.length) {
      calculateRequestRef.current = null;
      setBusy(false);
      setSubmitConfirm(null);
      setError([!profile.birthDate && '請完成出生日期。', !profile.gender && '請選擇性別。', !hour.done && pageHourStatus(profile).message].filter(Boolean).join(''));
      return;
    }
    setBusy(true);
    setSubmitConfirm({ who: whoRef.current, date: confirmDateText(profile.birthDate), hour: confirmHourText(profile), gender: profile.gender === 'male' ? '男性' : profile.gender === 'female' ? '女性' : '' });
    let timedOut = false;
    const timeoutId = window.setTimeout(() => { timedOut = true; requestController.abort(); }, CALCULATE_TIMEOUT_MS);
    try {
      const response = await fetch('/api/dual-chart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: requestController.signal,
        body: JSON.stringify({ ...profile, calendarType: 'solar', timezone: 'Asia/Taipei' }),
      });

      // 2. 舊請求防覆蓋檢查
      if (calculateRequestRef.current !== requestController) return;

      const data = await readJson(response);
      if (calculateRequestRef.current !== requestController) return;

      if (response.status === 401) router.refresh();
      if (!response.ok) throw serverError(data, response.status, '命盤暫時沒有排出來，請稍後再按一次；你填的資料都還在');
      if (!data || data.data === undefined) throw new Error(`命盤暫時沒有排出來（代碼 ${response.status}），請稍後再按一次；你填的資料都還在。`);
      setResult(data.data as DualChartResult);
    } catch (e) {
      if (calculateRequestRef.current !== requestController) return;
      if (timedOut) { setSubmitConfirm(null); setError('排盤等了太久沒有回應，請再按一次；你填的資料都還在。'); return; }
      if ((e as { name?: unknown })?.name === 'AbortError') return;
      setSubmitConfirm(null);
      setError(customerError(e, '命盤暫時沒有排出來，請稍後再按一次；你填的資料都還在。'));
    } finally {
      window.clearTimeout(timeoutId);
      if (calculateRequestRef.current === requestController) {
        calculateRequestRef.current = null;
        setBusy(false);
      }
    }
  }
  function generatePdfFilename() {
    if (!result) return 'dual-chart.pdf';
    const birthDate = result.bazi.input.birthDate;
    const birthHour = form.birthHourBranch || '';
    const name = form.name ? form.name.replace(/[\/\\:*?"<>|]/g, '') : '';
    const dateStr = birthDate ? birthDate.replace(/-/g, '') : '';
    const timeStr = birthHour ? `${birthHour}點` : '';
    const parts = [printSelection === 'bazi' ? '八字命盤' : '紫微命盤', dateStr, timeStr, name, monochrome ? '黑白' : '彩色'].filter(Boolean);
    return `${parts.join('-')}.pdf`;
  }
  async function exportPdf() {
    if (!resultRef.current || pdfBusy || !result) return;
    const exportLanguage = language;
    setPdfBusy(true); setPdfProgress(10); setError('');
    try {
      const { createDualChartPdf } = await import('./export-pdf');
      setPdfProgress(30);
      const { blob, pageCount } = await createDualChartPdf(resultRef.current, monochrome);
      setPdfProgress(80);
      if (languageRef.current !== exportLanguage) { setError('語言已變更，請重新製作 PDF。'); return; }
      const url = URL.createObjectURL(blob);
      setPdfPageCount(pageCount);
      setPdfUrl(url);
      setPdfProgress(100);
    } catch (e) { setError(customerError(e, 'PDF 製作失敗，請再試一次。')); }
    finally { setPdfBusy(false); setPdfProgress(0); }
  }
  return <main className={`${styles.page} ${printMode ? styles.printPreview : ''} ${printMode && monochrome ? styles.monochrome : ''}`}>
    {printMode && <nav className={styles.printTools} aria-label="列印專用版操作"><button disabled={pdfBusy} onClick={() => setPrintMode(false)}>← 返回命盤</button><strong>列印專用版</strong><div className={styles.selectionPanel} role="radiogroup" aria-label="每次選擇一張命盤">{(['bazi', 'ziwei'] as const).map(value => <label key={value}><input type="radio" name="print-chart" checked={printSelection === value} onChange={() => setPrintSelection(value)} disabled={pdfBusy} /> {value === 'bazi' ? '八字（一張）' : '紫微（一張）'}</label>)}</div><div className={styles.outputChoice} role="group" aria-label="輸出色彩">{[false, true].map(value => <button key={String(value)} disabled={pdfBusy} aria-pressed={monochrome === value} onClick={() => { setMonochrome(value); setPdfUrl(''); setPdfProgress(0); }}>{value ? '黑白日常版' : '彩色客戶版'}</button>)}</div><button disabled={pdfBusy} onClick={() => void exportPdf()}>{pdfBusy ? pdfProgress > 0 && pdfProgress < 100 ? `正在排版…${pdfProgress}%` : '正在製作 PDF…' : `製作${monochrome ? '黑白' : '彩色'} A4 PDF`}</button>{pdfBusy && pdfProgress > 0 && <div className={styles.progressBar} role="progressbar" aria-valuenow={pdfProgress} aria-valuemin={0} aria-valuemax={100}><div className={styles.progressFill} style={{ width: `${pdfProgress}%` }}></div></div>}<button disabled={pdfBusy} onClick={() => { void document.fonts.ready.then(() => window.print()); }}>列印{printSelection === 'bazi' ? '八字' : '紫微'}一張</button>{pdfUrl && <a className={styles.pdfDownload} href={pdfUrl} download={generatePdfFilename()}>下載{monochrome ? '黑白' : '彩色'} PDF（{pdfPageCount} 頁）</a>}<p className={styles.printHint}>只印目前這張，份數請選 1。若無法列印，可下載 PDF 後再印。</p></nav>}
    <nav className={styles.nav}><Link href="/">← 返回首頁</Link>{unlocked && passwordRequired && <button disabled={busy} onClick={() => void lock()}>鎖定離開</button>}</nav>
    {!printMode && <ZiweiBaziShenshaShare />}
    <header className={styles.header}><p>{passwordRequired ? '生辰排盤 · 密碼保護' : '生辰排盤'}</p><h1>紫微八字神煞</h1><p>填寫一份出生資料，查看三張命盤：八字、紫微斗數、紫微八字神煞。</p></header>
    {!unlocked ? <section className={styles.panel}>
      <h2>{configured ? '輸入密碼，開啟紫微八字神煞' : '紫微八字神煞暫未開放登入'}</h2>
      {!configured ? <div className={styles.login} role="status"><p className={styles.note}>網站的登入設定尚未完成，目前無法驗證密碼。這不是您輸入錯誤，請聯絡網站管理員啟用後再試。</p><button type="button" onClick={() => router.refresh()}>重新檢查入口</button><Link href="/">先返回首頁</Link></div> : <form onSubmit={unlock} className={styles.login} aria-busy={busy}>
        <p id="dual-password-help" className={styles.note}>請輸入您已取得的進入密碼。解鎖後即可填寫一份出生資料，查看八字與紫微命盤。</p>
        <label htmlFor="dual-password">進入密碼</label>
        <div className={styles.passwordField}><input id="dual-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" autoCapitalize="none" spellCheck={false} aria-describedby="dual-password-help" value={password} maxLength={256} required disabled={busy} onChange={e => setPassword(e.target.value)} /><button type="button" className={styles.passwordToggle} disabled={busy} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? '隱藏密碼' : '顯示密碼'}</button></div>
        <button disabled={busy || !password}>{busy ? '正在驗證，請稍候…' : '解鎖紫微八字神煞'}</button>
        <p className={styles.note}>若密碼不符，請重新輸入後再試；不必重新整理頁面。</p>
      </form>}
    </section> : <>
      <section className={`${styles.panel} ${styles.inputPanel}`} data-who-mode={who}>
        <DualChartWhoSwitch value={who} disabled={busy} onChange={chooseWho} />
        <p className={whoStyles.hint} role="status" aria-live="polite" data-who-hint>
          {who === 'self'
            ? (ownRemembered ? '已為你帶入並記住自己的資料，下次選「我自己」不用重填。' : '選「我自己」排出命盤後，會記住你的資料，下次不用重填。')
            : '幫親朋好友看：請重新填寫對方的出生資料。這裡填的不會存起來，也不會蓋掉你自己記住的資料。'}
        </p>
        <p className={styles.note}>沿用系統萬年曆：國曆或農曆生日會統一換算後排盤。採台灣標準時間（UTC+8），未做真太陽時校正；時辰卡採代表時間，若只知子時，請補選午夜前後。</p>
        <UnifiedBirthForm value={form} fields={{ name: true, gender: true, birthDate: true, birthHourBranch: true, calendarType: true }} optionalFields={['name']} autoFillIdentity={false} persistIdentity={false} requireExplicitHourPick requireKnownHour hourCompletion={pageHourStatus(form)} missing={missing} disabled={busy} isSubmitting={busy} submitLabel="排出紫微八字神煞" loadingLabel="正在排盤…" copy={PAGE_FORM_COPY}
          onChange={profile => updateForm(profile.birthHourBranch === 'zi' ? { ...profile, birthTime: form.birthHourBranch === 'zi' ? form.birthTime : '' } : profile)} onSubmit={profile => { if (whoRef.current === 'self' && profile.birthDate && profile.gender && dualChartHourStatus(profile).done) { rememberOwnBirthProfile(profile); setOwnRemembered(true); } void calculate(profile); }}
          afterHourPicker={form.birthHourBranch === 'zi' && <label className={styles.zi}>子時跨日確認<select disabled={busy} value={form.birthTime ?? ''} onChange={e => updateForm({ ...form, birthTime: e.target.value })}><option value="">請確認午夜前或午夜後</option><option value="23:30">晚子時：23:00–23:59（出生當日）</option><option value="00:30">早子時：00:00–00:59（出生當日）</option></select></label>} />
      </section>
      {result && <section ref={resultRef} className={styles.results} aria-label="紫微八字神煞結果">
        {submitConfirm && !printMode && (
          <div className={confirmStyles.banner} role="status" aria-live="polite" data-submit-confirm data-who={submitConfirm.who} data-state={result ? 'done' : 'busy'}>
            <p className={confirmStyles.title}><span className={confirmStyles.check} aria-hidden="true">{result ? '✓' : '…'}</span>{result ? '已收到資料，命盤排好了！' : '已收到資料，正在排盤…'}</p>
            <p className={confirmStyles.who}>
              {submitConfirm.who === 'self' ? '我自己（已自動記住生辰，下次免重填）' : '親朋好友（本次臨時排盤，不覆蓋你的資料）'}
            </p>
            <dl className={confirmStyles.details}>
              <div><dt>生日</dt><dd>{submitConfirm.date}</dd></div>
              <div><dt>時辰</dt><dd>{submitConfirm.hour}</dd></div>
              {submitConfirm.gender && <div><dt>性別</dt><dd>{submitConfirm.gender}</dd></div>}
            </dl>
          </div>
        )}
        {!printMode && (
          <>
            {isMobile && <nav className={styles.chartTabNav} role="tablist">
              <button role="tab" aria-selected={chartTab === 'bazi'} onClick={() => setChartTab('bazi')} className={chartTab === 'bazi' ? styles.active : ''}>八字</button>
              <button role="tab" aria-selected={chartTab === 'ziwei'} onClick={() => setChartTab('ziwei')} className={chartTab === 'ziwei' ? styles.active : ''}>紫微</button>
              <button role="tab" aria-selected={chartTab === 'comparison'} onClick={() => setChartTab('comparison')} className={chartTab === 'comparison' ? styles.active : ''}>對比</button>
            </nav>}
            <div className={styles.printEntry}><p>選擇要印的命盤，每次一張 A4。</p>{(['bazi', 'ziwei'] as const).map(value => <button key={value} type="button" className={styles.printButton} onClick={() => { setPrintSelection(value); setPrintMode(true); resultRef.current?.scrollIntoView({ block: 'start' }); }}>{value === 'bazi' ? '列印八字' : '列印紫微'}</button>)}</div>
          </>
        )}
        {(printMode || !isMobile || chartTab === 'bazi') && (printMode ? printSelection === 'bazi' : true) && <BaziIChingShenShaCard colorPrint={printMode && !monochrome} result={result} language={language} monochrome={printMode && monochrome} printWho={printMode ? who : undefined} />}
        {!printMode && !isMobile && <div className={styles.chartDivider} />}
        {(printMode || !isMobile || chartTab === 'ziwei') && (printMode ? printSelection === 'ziwei' : true) && <article className={`${styles.panel} ${styles.ziweiPrintSheet}`} data-print-fit><h2>紫微斗數命盤</h2>
          <ZiweiChart key={JSON.stringify(result.ziwei.birthInput)} result={result} />
        </article>}
        {(!isMobile || chartTab === 'comparison') && (printMode ? false : true) && <article className={styles.panel}><ComparisonCard result={result} /></article>}
      </section>}
    </>}
    {error && <p className={styles.error} role="alert">{error}</p>}
  </main>;
}
