'use client';

/**
 * 天地人二十五宮格：出生日期 → 二十五宮格（TwentyFiveGridEngine）→ 獨立驗算器 12 線驗證 → 五行 → 統計 → 老師（規則式＋數學面向）→ 阿修羅（分層回應）。
 * 全部在瀏覽器內以固定公式運算：不送伺服器、不放網址。生日只有在使用者勾選後，才存進本機既有的唯一出生資料檔，給其他功能帶入。
 * 驗證失敗只顯示「計算異常」，不顯示任何宮格。命理判讀開關（config.ts）預設關閉，4 條規則與 2 個來源待威諺核准。
 * 「八字延伸（由本站八字模組計算）」只在唯一出生資料有時辰、性別且為國曆時，於本機呼叫既有八字模組（唯讀）；缺就提示去 /bazi，不猜時辰。
 * 外框沿用既有太極過渡佔位 TaijiVeil（250 ms 內已首繪就不顯示），只包在外層。
 */
import { useCardWait } from '@/components/useCardWait';
import cy from '@/components/current-year/current-year-highlight.module.css';
import { CurrentYearBadge } from '@/components/current-year/CurrentYearBadge';
import { useCurrentTaipeiYear } from '@/components/current-year/useCurrentTaipeiYear';
import { currentYearElementOf } from '@/lib/current-year-highlight';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import BirthCalendar from './BirthCalendar';
import { draftFor, complete, draftParts, editPart, emptyDraft, resolveGridBirthday, padSingleDigitParts, parsePastedBirthday, type CalendarDraft, type GridBirthdaySource } from '@/lib/twenty-five-grid/birth-calendar';
import { pad2 } from '@/lib/twenty-five-grid/engine';
import { ELEMENT_TONES } from '@/lib/twenty-five-grid/palette';
import { buildGridView, type GridView } from '@/lib/twenty-five-grid/view';
import { FIVE_ELEMENT_LIFE_CYCLE, GENERATION_ORDER_SOURCE, LIFE_CYCLE_LABEL } from '@/lib/twenty-five-grid/life-cycle';
import { buildTwentyFiveGridTeacher } from '@/lib/twenty-five-grid/teacher';
import { buildGridMathFacts } from '@/lib/twenty-five-grid/math-facts';
import { buildAsuraContext, linesThrough, neighborRelations, type AsuraContext } from '@/lib/twenty-five-grid/asura-context';
import { TWELVE_CORE_PANEL_TITLE } from '@/lib/twenty-five-grid/asura-twelve-core';
import { resolveSkillScene, type SkillHubLine } from '@/lib/skill-hub';
import { BAZI_EXTENSION_TITLE, baziExtensionReadiness, type CanonicalProfileLike } from '@/lib/twenty-five-grid/bazi-extension-ready';
import type { BaziExtensionView } from '@/lib/twenty-five-grid/bazi-extension';
import { buildSharedBirthProfile, pickSharedBirthDate, willReplaceSharedProfile } from '@/lib/twenty-five-grid/shared-profile';
import { GRID_NAV_LINKS } from '@/lib/twenty-five-grid/nav';
import { APPROVAL_PENDING_LABEL } from '@/lib/twenty-five-grid/config';
import { readCanonicalBirthProfile, saveCanonicalBirthProfile } from '@/lib/canonical-birth-profile-client';
import type { CanonicalBirthProfile } from '@/lib/canonical-birth-profile';
import TaijiVeil from '@/components/numerology/TaijiVeil';
import { buildFullLines, summarizeFullLines } from '@/lib/twenty-five-grid/full-lines';
import { useCodeGuide } from './CodeGuide';
import DateFlight from './DateFlight';
import { buildLifeEvidence } from '@/lib/twenty-five-grid/life-evidence';
import LifeCodesSection from './LifeCodesSection';
import LinePatternBar from './LinePatternBar';
import Zone from './Zone';
import SumScale from './SumScale';
import CalcFlow from './CalcFlow';
import OriginRow from './OriginRow';
import CodeText from './CodeText';
import { plainGridReasons, plainPillarText } from './codeLabels';
import { scrollGridIntoView } from './scroll';
import { CODE_FOCUS_CELLS, CODE_FOCUS_LABEL, ZONE_PREVIEWS, type CodeFocus } from './visual';
import { displayTwentyFiveGridSourceChip, displayTwentyFiveGridSourceText } from '@/lib/twenty-five-grid-citation-display';
import s from './grid25.module.css';

function safe<T>(fn: () => T): T | null { try { return fn(); } catch { return null; } }
const toneVars = (el: keyof typeof ELEMENT_TONES) => { const t = ELEMENT_TONES[el]; return { ['--el-deep' as string]: t.deep, ['--el' as string]: t.base, ['--el-lift' as string]: t.lift, color: t.text }; };
const TILT_MAX_DEG = 12;
/** 每影格最多轉 1.1°（≈0.019 rad），拖曳跟手與回正都受此限制。 */
const TILT_STEP_DEG = 1.1;
const taipeiToday = () => new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);

const TWELVE_MARK: Record<string, string> = { realm1: '一', realm2: '二', realm3: '三', causal: '因', outcome: '果', reflection: '四' };
/** 貫通層的句子小標是「境界名｜類別」；用境界名對回原本的境界記號。 */
const STAGE_BY_LABEL: Record<string, string> = { '聽、看、行': 'realm1', '快、狠、準': 'realm2', '空間、距離、時間': 'realm3', '行為與因緣分析': 'causal', '可能結果推演': 'outcome', '破、無、空的生命反思': 'reflection' };

export default function TwentyFiveGridPage() {
  const currentTaipeiYear = useCurrentTaipeiYear();
  const [painted, setPainted] = useState(false);
  useCardWait(!painted);
  const [draft, setDraft] = useState(emptyDraft);
  const [lunar, setLunar] = useState(false);
  const [calendarError, setCalendarError] = useState('');
  const [source, setSource] = useState<GridBirthdaySource>(null);
  const [date, setDate] = useState('');
  const [view, setView] = useState<GridView | null>(null);
  const [runId, setRunId] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [pickedLine, setPickedLine] = useState<string | null>(null);
  const [openLines, setOpenLines] = useState(false);
  const [openRules, setOpenRules] = useState(false);
  const [storedDate, setStoredDate] = useState('');
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const [shareLocal, setShareLocal] = useState(false);
  const [saved, setSaved] = useState(false);
  const [replaceWarn, setReplaceWarn] = useState(false);
  const [profile, setProfile] = useState<CanonicalProfileLike | null>(null);
  const [response, setResponse] = useState<Parameters<typeof buildLifeEvidence>[3]>(null);
  const [asuraCtx, setAsuraCtx] = useState<AsuraContext>({ kind: 'overview' });
  const [openTwelve, setOpenTwelve] = useState(false);
  const [tilting, setTilting] = useState(false);
  const [flId, setFlId] = useState('row-1');
  const [zones, setZones] = useState({ cycle: false, cross: false, bazi: false, teacher: false, asura: false });
  const [askTick, setAskTick] = useState(0);
  const [codeFocus, setCodeFocus] = useState<CodeFocus | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const scaleRef = useRef<HTMLDivElement | null>(null);
  const resultRef = useRef<HTMLElement | null>(null);
  const pendingDate = useRef<number | undefined>(undefined);
  const automatic = useRef(false);
  const dateField = useRef<HTMLDivElement>(null);
  useEffect(() => () => window.clearTimeout(pendingDate.current), []);
  const asuraRef = useRef<HTMLElement | null>(null);
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const tilt = useRef({ x: 0, y: 0, tx: 0, ty: 0, raf: 0, sx: 0, sy: 0, reduced: false });

  useEffect(() => { const id = requestAnimationFrame(() => setPainted(true)); return () => cancelAnimationFrame(id); }, []);
  useEffect(() => {
    const p = readCanonicalBirthProfile() as unknown as CanonicalProfileLike | null;
    setProfile(p);
    const d = pickSharedBirthDate(p as never);
    if (d) setStoredDate(d);
    tilt.current.reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);
  useEffect(() => {
    setReplaceWarn(Boolean(date) && safe(() => willReplaceSharedProfile(readCanonicalBirthProfile() as never, date)) === true);
  }, [date]);

  const ok = view && view.state === 'ok' ? view : null;
  const readiness = useMemo(() => baziExtensionReadiness(profile), [profile]);
  const sameDate = Boolean(ok && readiness.ok && 'input' in readiness && readiness.input.birthDate === ok.result.birthDate);
  useEffect(() => {
    setResponse(null);
    if (!ok || !sameDate || !('input' in readiness)) return;
    let alive = true;
    const setBazi = (value: BaziExtensionView | { state: 'error'; reason: string }) => {
      if (alive) setResponse({ input: readiness.input, value });
    };
    import('@/lib/twenty-five-grid/bazi-extension').then((m) => {
      if (!alive) return;
      try { setBazi(m.buildBaziExtension(readiness.input, taipeiToday())); } catch (e) { setBazi({ state: 'error', reason: e instanceof Error ? e.message : '八字模組未完成計算' }); }
    }).catch(() => { if (alive) setBazi({ state: 'error', reason: '八字模組載入失敗，請稍後再試。' }); });
    return () => { alive = false; };
  }, [ok, sameDate, readiness]);
  const bazi = sameDate && 'input' in readiness && response?.input === readiness.input ? response.value : null;
  const evidence = useMemo(() => ok ? safe(() => buildLifeEvidence(ok.result, profile, readiness, response)) : null,
    [ok, profile, readiness, response]);
  const guide = useCodeGuide(ok?.result ?? null);
  const baziReady = bazi && bazi.state === 'ready' ? bazi : null;

  const teacher = useMemo(() => (ok ? safe(() => buildTwentyFiveGridTeacher(ok.result)) : null), [ok]);
  const mathFacts = useMemo(() => (ok ? safe(() => buildGridMathFacts(ok.result, baziReady ? baziReady.facts : null)) : null), [ok, baziReady]);
  const asura = useMemo(() => (ok ? safe(() => buildAsuraContext(ok.result, asuraCtx)) : null), [ok, asuraCtx]);
  const twelve = useMemo(() => (ok ? safe(() => resolveSkillScene(ok.result, 'twelve-core')) : null), [ok]);
  const themes3 = useMemo(() => (ok ? safe(() => resolveSkillScene(ok.result, 'three-themes')) : null), [ok]);
  const themeGroups = useMemo(() => {
    if (!themes3 || themes3.status !== 'OK') return null;
    const out: { title: string; number: string; lines: SkillHubLine[] }[] = [];
    for (const l of themes3.lines) {
      const title = l.tag ?? '';
      let g = out.find((x) => x.title === title);
      if (!g) { g = { title, number: /數字 (\d+)/.exec(l.text)?.[1] ?? '', lines: [] }; out.push(g); }
      g.lines.push(l);
    }
    return out;
  }, [themes3]);

  const lines20 = useMemo(() => (ok ? safe(() => buildFullLines(ok.result)) : null), [ok]);
  const lineSummary = useMemo(() => (ok && lines20 ? safe(() => summarizeFullLines(lines20, ok.result.commonSum)) : null), [ok, lines20]);
  const fl = lines20 ? lines20.find((l) => l.id === flId) ?? null : null;
  const toggleZone = (k: keyof typeof zones) => setZones((z) => ({ ...z, [k]: !z[k] }));
  const askAsura = (ctx: AsuraContext) => { setAsuraCtx(ctx); setZones((z) => ({ ...z, asura: true })); setAskTick((n) => n + 1); };
  useEffect(() => {
    if (askTick === 0) return;
    const id = requestAnimationFrame(() => scrollGridIntoView(asuraRef.current, 'start'));
    return () => cancelAnimationFrame(id);
  }, [askTick]);
  useEffect(() => {
    if (!codeFocus) return;
    const id = requestAnimationFrame(() => scrollGridIntoView(codeFocus === 'life' ? scaleRef.current : boardRef.current, 'center'));
    return () => cancelAnimationFrame(id);
  }, [codeFocus]);
  useEffect(() => {
    if (runId === 0) return;
    const id = requestAnimationFrame(() => {
      const field = dateField.current;
      if (field && resultRef.current && (!automatic.current || field.contains(document.activeElement) || lunar || document.activeElement === document.body)) {
        field.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
    return () => cancelAnimationFrame(id);
  }, [runId, lunar]);

  const showGrid = (value: string, preview: boolean) => {
    window.clearTimeout(pendingDate.current);
    const next = buildGridView(value);
    automatic.current = preview;
    const submittedPreview = !preview && next.state === 'ok' && ok?.result.birthDate === next.result.birthDate;
    if (!submittedPreview) {
      guide.clear(); setResponse(null);
      setPicked(null); setPickedLine(null); setSaved(false); setAsuraCtx({ kind: 'overview' }); setFlId('row-1'); setCodeFocus(null);
      setView(next); setRunId((n) => n + 1);
      if (next.state === 'ok') guide.beginEntry();
    }
    if (preview) return;
    if (next.state === 'ok' && shareLocal) {
      const profileNext = safe(() => ({
        ...buildSharedBirthProfile(readCanonicalBirthProfile() as never, next.result.birthDate),
        grid25Source: source?.solarDate === next.result.birthDate ? source : undefined,
      }));
      if (profileNext) { saveCanonicalBirthProfile(profileNext as unknown as CanonicalBirthProfile); setSaved(true); setStoredDate(next.result.birthDate); }
    }
    setProfile(readCanonicalBirthProfile() as unknown as CanonicalProfileLike | null);
  };
  const resetInput = () => {
    window.clearTimeout(pendingDate.current);
    guide.clear(); guide.sound.unlock(); setView(null); setDate(''); setSource(null);
    setCalendarError(''); setResponse(null); setSaved(false);
    setProfile(readCanonicalBirthProfile() as unknown as CanonicalProfileLike | null);
  };
  const changeBirthday = (next: CalendarDraft, picked = false, submit = false) => {
    resetInput();
    if (submit) next = padSingleDigitParts(next);
    setDraft(next);
    if (!submit && !complete(next)) return;
    const resolved = resolveGridBirthday(lunar, next);
    if (!resolved.date) {
      setCalendarError(resolved.error || '請填完整出生年月日。');
      return;
    }
    setDate(resolved.date);
    setSource(resolved.source);
    pendingDate.current = window.setTimeout(() => {

      showGrid(resolved.date, true);
    }, picked ? 500 : 850);
  };

  const stepTilt = useCallback(() => {
    const t = tilt.current; const el = tiltRef.current;
    const move = (from: number, to: number) => from + Math.max(-TILT_STEP_DEG, Math.min(TILT_STEP_DEG, (to - from) * 0.2));
    t.x = move(t.x, t.tx); t.y = move(t.y, t.ty);
    if (el) el.style.transform = 'perspective(760px) rotateX(' + t.x.toFixed(2) + 'deg) rotateY(' + t.y.toFixed(2) + 'deg)';
    if (Math.abs(t.x - t.tx) > 0.02 || Math.abs(t.y - t.ty) > 0.02) t.raf = requestAnimationFrame(stepTilt); else t.raf = 0;
  }, []);
  const aimTilt = (tx: number, ty: number) => {
    const t = tilt.current; if (t.reduced) return;
    t.tx = Math.max(-TILT_MAX_DEG, Math.min(TILT_MAX_DEG, tx)); t.ty = Math.max(-TILT_MAX_DEG, Math.min(TILT_MAX_DEG, ty));
    if (!t.raf) t.raf = requestAnimationFrame(stepTilt);
  };
  useEffect(() => () => cancelAnimationFrame(tilt.current.raf), []);

  const stats = ok ? ok.stats : null;
  const result = ok ? ok.result : null;
  const pickedCell = picked !== null && stats ? stats.cells[picked - 1] : null;
  const pickedValue = pickedCell ? pickedCell.value : null;
  const linePositions = pickedLine && stats ? stats.lines.find((l) => l.id === pickedLine)?.positions ?? [] : [];
  const codeCells: readonly number[] = codeFocus ? CODE_FOCUS_CELLS[codeFocus] : [];
  const oldPick = pickedValue !== null || linePositions.length > 0 || codeCells.length > 0;
  const toggleCodeFocus = (k: CodeFocus) => setCodeFocus((v) => (v === k ? null : k));
  const pickFullLine = (id: string) => {
    guide.clear();
    setFlId(id); setCodeFocus(null);
    if (picked !== null || pickedLine !== null) setAsuraCtx({ kind: 'overview' });
    setPicked(null); setPickedLine(null);
  };
  const pickCell = (index: number) => {
    if (!stats) return;
    guide.clear();
    const next = picked === index ? null : index;
    setPicked(next); setPickedLine(null); setCodeFocus(null);
    setAsuraCtx(next ? { kind: 'cell', index: next } : { kind: 'overview' });
  };

  const options = <>
          {storedDate && !lunar && !draft.year && !draft.month && !draft.day && <button className={s.chip} type="button" onClick={() => changeBirthday(draftFor(storedDate), true)}>帶入本機出生資料</button>}
          <label className={s.share}>
            <input type="checkbox" data-testid="grid25-share" checked={shareLocal} onChange={(e) => setShareLocal(e.target.checked)} />
            <span>把這個生日存在這台裝置，八字、紫微、阿修羅等功能可直接帶入（只存在本機）</span>
          </label>
          {shareLocal && !saved && <p className={s.hint}>按「排盤」才會儲存，入格演示不會存檔。</p>}
          {shareLocal && replaceWarn && <p className={s.warn}>這台裝置已存了另一個生日；存入後會取代它，時辰等欄位會清空。</p>}
          {saved && <p className={s.chipLine}><span className={s.chip}>已存在本機</span></p>}
          <p className={s.privacy}>生日只在這台裝置運算，不上傳。</p>
  </>;
  return (
    <main className={s.page}>
      <TaijiVeil pending={!painted} />
      <div className={s.wrap}>
        <Link href="/" className={s.back}>← 首頁</Link>
        <p className={s.kicker}>天地人和・數理宮格</p>
        <h1 className={s.title}>天地人二十五宮格</h1>
        <p className={s.sub}>五行生命循環・二十五宮格・探索人生脈絡</p>
        <span className={s.lux} aria-hidden="true"><i /></span>

        <section className={s.card}>
          <label className={s.label} htmlFor="grid25-date">填入西元生日，看看你的生命密碼</label>
          <BirthCalendar lunar={lunar} draft={draft} error={calendarError} change={changeBirthday}
            stop={() => { window.clearTimeout(pendingDate.current); guide.clear(); }}
            switchMode={mode => { resetInput(); setShareLocal(false); setLunar(mode); setDraft(emptyDraft); }}>
            <div className={s.row} ref={dateField}>
              <div className={s.fields} data-filling={!lunar && guide.filling && evidence ? 'yes' : undefined}>
                {draftParts(draft).map((part,i) => <label key={i}>
                  <input id={i === 0 ? 'grid25-date' : undefined} data-testid={['grid25-date','grid25-month','grid25-day'][i]}
                    ref={el => { inputs.current[i] = el; }} disabled={!painted} className={s.input} inputMode="numeric" autoComplete="off" maxLength={i === 0 ? 4 : 2}
                    aria-label={['西元出生年','出生月','出生日'][i]} value={part}
                    onPointerDown={() => { if (guide.filling) guide.clear(); guide.sound.unlock(); }}
                    onFocus={e => e.currentTarget.select()}
                    onKeyDown={e => {
                      if (e.key === 'Backspace' && !part && i) {
                        e.preventDefault();
                        inputs.current[i-1]?.focus();
                        changeBirthday(editPart(draft, i-1, draftParts(draft)[i-1].slice(0,-1)));
                      }
                    }}
                    onPaste={e => {
                      const digits = e.clipboardData.getData('text').normalize('NFKC').replace(/[年月日\s/.-]/g,'');
                      const pasted = parsePastedBirthday(e.clipboardData.getData('text'));
                      if (pasted) {
                        e.preventDefault();
                        changeBirthday({ ...pasted, leap: draft.leap });
                        inputs.current[2]?.focus();
                      } else if (digits.length > 2) e.preventDefault();
                    }}
                    onChange={e => {
                      const value = e.target.value.normalize('NFKC');
                      if (!/^\d*$/.test(value) || value.length > e.currentTarget.maxLength) return;
                      changeBirthday(editPart(draft, i, value));
                      if (value.length === e.currentTarget.maxLength) inputs.current[i+1]?.focus();
                    }} />
                  {['年','月','日'][i]}
                </label>)}
                {!lunar && guide.entryStep && evidence && <DateFlight codes={evidence.codes} index={guide.entryStep.index} paused={guide.paused} board={tiltRef} />}
              </div>
              <button type="button" data-testid="grid25-go" className={s.go} onClick={() => {
                guide.sound.unlock();
                if (!date) { changeBirthday(draft, false, true); return; }
                showGrid(date, false);
              }}>排盤</button>
            </div>
            {lunar && date && <div className={s.converted}>換算國曆
              <div className={s.fields} data-filling={guide.filling && evidence ? 'yes' : undefined}>
                <label><b>{date.slice(0,4)}</b>年</label><label><b>{date.slice(5,7)}</b>月</label><label><b>{date.slice(8)}</b>日</label>
                {guide.entryStep && evidence && <DateFlight codes={evidence.codes} index={guide.entryStep.index} paused={guide.paused} board={tiltRef} />}
              </div>
            </div>}
          </BirthCalendar>
          {!result && options}
          {view && view.state === 'invalid' && <p className={s.error} role="alert" data-testid="grid25-invalid">{view.message}</p>}
        </section>

        {view && view.state === 'abnormal' && (
          <section className={s.abnormal} role="alert" data-testid="grid25-abnormal">
            <h2 className={s.h2}>計算異常</h2>
            <p>驗證沒有通過，所以不顯示宮格，也不產生任何解讀。請重新輸入，或稍後再試。</p>
            <code data-testid="grid25-abnormal-reasons" title={view.reasons.join('、')}>{plainGridReasons(view.reasons)}</code>
          </section>
        )}

        {result && stats && (
          <div key={runId} className={s.entryResult}>
            <section ref={resultRef} className={s.card + ' ' + s.resultCard} data-testid="grid25-result">
              {guide.controls(evidence)}
              <div ref={scaleRef} className={s.scaleWrap}><SumScale value={result.commonSum} lit={codeFocus === 'life'} /></div>
              <div className={s.board + (codeCells.length > 0 ? ' ' + s.boardLit : '')} ref={boardRef} data-guided={guide.step || guide.filling ? 'true' : undefined}>
                <OriginRow lit={codeFocus === 'birth'} />
                <div className={s.tiltStage} ref={tiltRef}>
                  <div className={s.grid} role="grid" aria-label="二十五宮格" data-paused={guide.paused || undefined}>
                    {stats.cells.map((cell) => {
                      const same = pickedValue !== null && cell.value === pickedValue;
                      const onLine = linePositions.includes(cell.index);
                      const entry = guide.entryStep;
                      const waiting = entry && cell.sourceIndex > entry.sourceIndex;
                      const flOrder = entry ? 0 : guide.step ? guide.step.positions.indexOf(cell.index) + 1 : !oldPick && fl ? fl.cells.findIndex(([fr, fc]) => fr * 5 + fc + 1 === cell.index) + 1 : 0;
                      const flHit = flOrder > 0;
                      const codeHit = codeCells.includes(cell.index);
                      const dim = entry ? false : guide.step ? !flHit : (pickedValue !== null && !same) || (linePositions.length > 0 && !onLine) || (!oldPick && fl !== null && !flHit) || (codeCells.length > 0 && !codeHit);
                      return (
                        <button type="button" key={cell.index} data-testid={'grid25-cell-' + cell.index} aria-pressed={guide.step ? flHit : same || onLine}
                          data-landed={entry && !waiting ? 'date' : undefined}
                          data-entry={waiting ? 'waiting' : entry?.positions.includes(cell.index) ? 'current' : undefined}
                          className={s.cell + (cell.index === 13 ? ' ' + s.center : '') + (same || onLine ? ' ' + s.same : '') + (dim ? ' ' + s.dim : '') + (flHit ? ' ' + s.flOn : '') + (codeHit ? ' ' + s.codeLit : '')} style={toneVars(cell.element)} onClick={() => pickCell(cell.index)} aria-label={'第 ' + cell.index + ' 格 ' + (waiting ? '待入格' : cell.display + ' ' + cell.element)}>
                          {cell.index === 13 && <span className={s.coreRing} aria-hidden="true" />}
                          {flHit && <span className={s.ord} aria-hidden="true">{flOrder}</span>}
                          <span className={s.num} data-landing={cell.index} onAnimationStart={event => {
                            if (entry?.index === cell.index && !guide.paused && event.animationName.includes('grid25Impact')) guide.sound.hit();
                          }}>{cell.display}</span><span className={s.el}>{cell.element}</span>
                        </button>
                      );
                    })}
                  </div>
                  {fl && !oldPick && !guide.step && !guide.filling && (
                    <svg key={fl.id} className={s.trace} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" data-testid="grid25-trace">
                      {fl.cells.slice(1).map(([r2, c2], i) => {
                        const [r1, c1] = fl.cells[i];
                        const dr = r2 - r1; const dc = c2 - c1;
                        if (Math.abs(dr) > 1 || Math.abs(dc) > 1) return null;
                        const X = (n: number) => n * 20.41 + 9.18;
                        return <line key={i} x1={X(c1) + dc * 9.18} y1={X(r1) + dr * 9.18} x2={X(c2) - dc * 9.18} y2={X(r2) - dr * 9.18} className={s.traceLine} vectorEffect="non-scaling-stroke" />;
                      })}
                    </svg>
                  )}
                </div>
                <button type="button" className={s.tiltHandle + (tilting ? ' ' + s.tiltOn : '')} data-testid="grid25-tilt" aria-label="拖曳或用方向鍵傾斜宮格（Esc 回正）"
                  onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); tilt.current.sx = e.clientX; tilt.current.sy = e.clientY; setTilting(true); }}
                  onPointerMove={(e) => { if (!tilting) return; aimTilt(-(e.clientY - tilt.current.sy) / 6, (e.clientX - tilt.current.sx) / 6); }}
                  onPointerUp={() => { setTilting(false); aimTilt(0, 0); }}
                  onPointerCancel={() => { setTilting(false); aimTilt(0, 0); }}
                  onKeyDown={(e) => {
                    const t = tilt.current; const k = e.key;
                    if (k === 'ArrowUp') aimTilt(t.tx + 4, t.ty); else if (k === 'ArrowDown') aimTilt(t.tx - 4, t.ty);
                    else if (k === 'ArrowLeft') aimTilt(t.tx, t.ty - 4); else if (k === 'ArrowRight') aimTilt(t.tx, t.ty + 4);
                    else if (k === 'Escape' || k === 'Enter' || k === ' ') aimTilt(0, 0); else return;
                    e.preventDefault();
                  }} />
              </div>
              {guide.entryControls(() => dateField.current?.scrollIntoView({ block: 'start', behavior: 'instant' }))}
              <h2 className={s.h2}>【我的二十五宮格】</h2>
              <div className={s.sumBadge}><span>共同總和</span><b data-testid="grid25-sum">{result.commonSum}</b><em>12 線實算全等 ✓</em></div>
              {options}
              {codeFocus && <p className={s.codeFocusBar} data-testid="grid25-code-focus"><span>正在亮：{CODE_FOCUS_LABEL[codeFocus]}</span><button type="button" onClick={() => setCodeFocus(null)}>取消亮格</button></p>}
              {lines20 && fl && <LinePatternBar lines={lines20} selected={fl} onSelect={pickFullLine} commonSum={result.commonSum} allComplete={Boolean(lineSummary && lineSummary.allComplete)} />}
              <p className={s.hint}>{pickedCell ? '第 ' + pickedCell.index + ' 格 ' + pickedCell.display + '：同數共 ' + stats.frequency.find((f) => f.value === pickedValue)?.count + ' 格（再點一次收起）' : '點任一格看詳情；按住右下角把手拖曳可傾斜宮格'}</p>

              <div className={s.fold + (pickedCell ? ' ' + s.foldOpen : '')} aria-hidden={!pickedCell}>
                <div className={s.foldInner}>
                  {pickedCell && (() => {
                    const stage = FIVE_ELEMENT_LIFE_CYCLE.find((x) => x.element === pickedCell.element);
                    const f = stats.frequency.find((x) => x.value === pickedCell.value);
                    return (
                      <div className={s.sheet} data-testid="grid25-sheet" style={toneVars(pickedCell.element)}>
                        <h3 className={s.h3}>第 {pickedCell.index} 格・{pickedCell.display}<span>{pickedCell.element}位・第 {pickedCell.row} 排第 {pickedCell.col} 直</span></h3>
                        <dl className={s.sheetList}>
                          <dt>生命循環</dt><dd>{stage ? stage.element + '・' + stage.stage + '（' + stage.keywords + '）→ ' + stage.next : '—'}<small>{LIFE_CYCLE_LABEL}</small></dd>
                          <dt>同數位置</dt><dd>第 {f?.positions.join('、')} 格（共 {f?.count} 格）</dd>
                          <dt>相鄰生剋</dt><dd>{neighborRelations(result, pickedCell.index).map((n) => n.dir + '（第 ' + n.index + ' 格 ' + n.element + '）' + n.relation).join('；')}</dd>
                          <dt>穿過的線</dt><dd>{linesThrough(pickedCell.index).map((l) => l.label).join('、')}</dd>
                        </dl>
                        <div className={s.sheetActs}>
                          <button type="button" className={s.toggle} onClick={() => askAsura({ kind: 'element', element: pickedCell.element })}>問阿修羅：{pickedCell.element}位</button>
                          <button type="button" className={s.toggle} onClick={() => askAsura({ kind: 'number', value: pickedCell.value })}>問阿修羅：{pickedCell.display}</button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
              <CalcFlow result={result} />
              <details className={s.mini}>
                <summary>算式與版本</summary>
              <p className={s.formula}>{[result.parts.a, result.parts.b, result.parts.c, result.parts.d].map(pad2).join(' + ')} = {result.partsSum} → 各位數相加 {pad2(result.fifth)}</p>
              <p className={s.tag}>公式版本 {result.version}・驗算器 {result.verification.verifier}</p>
              </details>
            </section>

            <LifeCodesSection result={result} evidence={evidence} topic={guide.topic} focus={codeFocus} onFocus={toggleCodeFocus} onStart={(kind, button, guided) => {
              setPicked(null); setPickedLine(null); setAsuraCtx({ kind: 'overview' }); setCodeFocus(null);
              guide.start(kind, button, guided);
            }} />

            <Zone title="【五行生命密碼・輪迴因果】" open={zones.cycle} onToggle={() => toggleZone('cycle')} preview={ZONE_PREVIEWS.cycle} testId="grid25-zone-cycle">
              <svg viewBox="0 0 200 200" className={s.ring} aria-hidden="true">
                <circle cx="100" cy="100" r="70" className={s.ringLine} />
                {FIVE_ELEMENT_LIFE_CYCLE.map((x, i) => { const a = (-90 + i * 72) * Math.PI / 180; return (
                  <g key={x.element}><circle cx={100 + 70 * Math.cos(a)} cy={100 + 70 * Math.sin(a)} r="20" fill={ELEMENT_TONES[x.element].base} /><text x={100 + 70 * Math.cos(a)} y={100 + 70 * Math.sin(a) + 6} textAnchor="middle" className={s.ringText}>{x.element}</text></g>); })}
                <text x="100" y="106" textAnchor="middle" className={s.ringCenter}>相生</text>
              </svg>
              <ol className={s.stages}>{FIVE_ELEMENT_LIFE_CYCLE.map((x) => <li key={x.element}><b style={{ color: ELEMENT_TONES[x.element].lift }}>{x.element}・{x.stage}</b> {x.keywords} → {x.next}</li>)}</ol>
              <p className={s.tag}>{LIFE_CYCLE_LABEL}</p>
              <p className={s.tag}>相生次序出處：{GENERATION_ORDER_SOURCE.title}（{displayTwentyFiveGridSourceText(GENERATION_ORDER_SOURCE.status)}）</p>
            </Zone>

            <Zone title="【數字交叉解析】" open={zones.cross} onToggle={() => toggleZone('cross')} preview={ZONE_PREVIEWS.cross} testId="grid25-zone-cross">
              <button type="button" className={s.toggle} aria-expanded={openLines} onClick={() => setOpenLines((v) => !v)}>{openLines ? '收起 12 條線' : '展開 12 條線加總'}</button>
              <div className={s.fold + (openLines ? ' ' + s.foldOpen : '')} aria-hidden={!openLines}>
                <ul className={s.lines + ' ' + s.foldInner}>{stats.lines.map((l) => (
                  <li key={l.id}><button type="button" className={s.lineBtn + (pickedLine === l.id ? ' ' + s.lineOn : '')} tabIndex={openLines ? 0 : -1} data-testid={'grid25-line-' + l.id} onClick={() => { guide.clear(); const next = pickedLine === l.id ? null : l.id; setPickedLine(next); setPicked(null); setAsuraCtx(next ? { kind: 'line', id: next } : { kind: 'overview' }); }}><span>{l.label}</span><code>{l.values.map(pad2).join('+')}={l.total}</code></button></li>
                ))}</ul>
              </div>
              <p className={s.meta}>中央第 13 格：<b>{stats.center.display}</b>（{stats.center.element}位）</p>
              <ul className={s.lines}>{stats.frequency.map((f) => <li key={f.value}><span>{f.display} × {f.count}</span><code>第 {f.positions.join('、')} 格</code></li>)}</ul>
              <ul className={s.lines}>{stats.relations.map((r) => <li key={r.id}><span>{r.label}</span><code>{Object.entries(r.counts).filter(([, n]) => n > 0).map(([k, n]) => k + ' ' + n).join('・')}</code></li>)}</ul>
              <p className={s.tag}>{stats.note}</p>
            </Zone>

            <Zone title={'【' + BAZI_EXTENSION_TITLE + '】'} open={zones.bazi} onToggle={() => toggleZone('bazi')} preview={ZONE_PREVIEWS.bazi} className={s.baziCard} testId="grid25-bazi">
              {!('input' in readiness) ? (
                <div data-testid="grid25-bazi-need">
                  <p className={s.meta}>這一層需要出生時辰（還需要性別、國曆生日）。本頁不猜時辰。</p>
                  <p className={s.tag}>目前缺：{'missing' in readiness ? readiness.missing.join('、') : ''}</p>
                  <Link href="/bazi" prefetch={false} className={s.toggle}>到八字頁補齊時辰 →</Link>
                </div>
              ) : !sameDate ? (
                <p className={s.meta} data-testid="grid25-bazi-need">本機出生資料的生日與這次排盤不同，八字延伸只顯示本機出生資料那一位；請用同一個生日排盤。<Link href="/bazi" prefetch={false} className={s.inlineLink}>到八字頁</Link></p>
              ) : !bazi ? (
                <p className={s.meta}>八字模組計算中…</p>
              ) : bazi.state !== 'ready' ? (
                <p className={s.error}>{bazi.reason}</p>
              ) : (
                <div data-testid="grid25-bazi-ready">
                  <p className={s.tag}>{bazi.note}　引擎 {bazi.engineVersion}{bazi.shenShaVersion ? '・神煞 ' + bazi.shenShaVersion : ''}</p>
                  <ul className={s.pillars}>{bazi.pillars.map((p) => <li key={p.key}><small>{p.label}</small><b>{p.ganZhi}</b></li>)}</ul>
                  <p className={s.tag}>日主 {bazi.dayMaster.stem}（{bazi.dayMaster.element}）・四柱核對：{bazi.pillarCheck.passed ? '八字與紫微四柱一致' : bazi.pillarCheck.mismatches.join('；')}</p>
                  <h3 className={s.h3}>大運<span title="core.daYun">由八字模組排出</span></h3>
                  {bazi.daYun === 'NOT_CALCULATED' ? <p className={s.meta}><CodeText code={bazi.daYun} /></p> : (
                    <ul className={s.luck}>{bazi.daYun.map((d) => <li key={d.index} className={d.current ? s.luckOn : ''}><b>{d.ganZhi}</b><small>{d.startAge}–{d.endAge} 歲・{d.startYear} 起{d.stemTenGod ? '・' + d.stemTenGod : ''}</small></li>)}</ul>
                  )}
                  <h3 className={s.h3}>流年<span title="flowYears">{bazi.currentFlowYear} 年以立春為界</span></h3>
                  <ul className={s.luck}>{bazi.flowYears.map((y) => { const isCurrent = y.year === currentTaipeiYear; return <li key={y.year} className={[y.current ? s.luckOn : '', isCurrent ? cy.plaque : ''].filter(Boolean).join(' ') || undefined} data-current-year={isCurrent ? 'true' : undefined} data-current-year-element={isCurrent ? currentYearElementOf({ ganzhi: y.ganZhi }) : undefined}><b>{y.year} {y.ganZhi}</b><small>{y.stemTenGod}／{y.branchTenGod}</small>{isCurrent && <CurrentYearBadge block />}</li>; })}</ul>
                  <h3 className={s.h3}>格局<span>{bazi.pattern.label}</span></h3>
                  <p className={s.meta}>{bazi.pattern.displayText}</p>
                  <p className={s.tag}>狀態 <CodeText code={bazi.pattern.status} />・<CodeText code={bazi.pattern.reasonCode} />・來源 <CodeText code={bazi.pattern.sourceStatus} />・成格 <CodeText code={bazi.pattern.formationStatus} />{bazi.pattern.primaryPattern ? '・主格 ' + bazi.pattern.primaryPattern : ''}</p>
                  <h3 className={s.h3}>八字核心神煞<span>全部列出，不篩選</span></h3>
                  {bazi.coreShenShaStatus ? <p className={s.meta}><CodeText code={bazi.coreShenShaStatus} /></p> : (
                    <ul className={s.facts}>{bazi.coreShenSha.map((x) => <li key={x.id}>{x.name}<small>{plainPillarText(x.rule)}・{plainPillarText(x.evidence)}{x.source ? '・' + x.source : '・出處未附'}</small></li>)}</ul>
                  )}
                  {bazi.classicShenSha && (<>
                    <h3 className={s.h3}>古典神煞（逐柱）<span>沿用八字模組的逐柱檢視</span></h3>
                    {bazi.classicShenSha.card.notice && <p className={s.tag}>{bazi.classicShenSha.card.notice}</p>}
                    {bazi.classicShenSha.card.referenceNotice && <p className={s.tag}>{bazi.classicShenSha.card.referenceNotice}</p>}
                    <ul className={s.columns}>{bazi.classicShenSha.card.columns.map((c) => (
                      <li key={c.pillar}><b>{c.label}</b>
                        <span>{c.hits.length ? c.hits.map((h) => h.name + (h.reference ? '＊' : '') + (h.sourceLabel ? '（' + h.sourceLabel + '）' : '')).join('、') : c.emptyText ?? '—'}</span>
                        {c.pendingNames.length > 0 && <small>待確認：{c.pendingNames.join('、')}</small>}
                        {c.note && <small>{c.note}</small>}
                      </li>))}
                    </ul>
                    {bazi.classicShenSha.card.footnote && <p className={s.tag}>{bazi.classicShenSha.card.footnote}</p>}
                    <button type="button" className={s.toggle} aria-expanded={openRules} onClick={() => setOpenRules((v) => !v)}>{openRules ? '收起規則狀態' : '展開規則狀態（含未完成與來源不足項）'}</button>
                    <div className={s.fold + (openRules ? ' ' + s.foldOpen : '')} aria-hidden={!openRules}>
                      <ul className={s.lines + ' ' + s.foldInner}>
                        {bazi.classicShenSha.coverage.filter((c) => c.status !== 'MATCHED' && c.status !== 'NOT_MATCHED').map((c) => <li key={c.id}><span>{c.name}</span><code><CodeText code={c.status} />{c.reason ? '・' + plainPillarText(c.reason) : ''}</code></li>)}
                        {bazi.classicShenSha.unavailable.map((u) => <li key={u.name}><span>{u.name}</span><code><CodeText code={u.status} />・{plainPillarText(u.reason)}</code></li>)}
                      </ul>
                    </div>
                  </>)}
                  <button type="button" className={s.toggle} onClick={() => askAsura({ kind: 'bazi', facts: bazi.facts })}>問阿修羅：八字延伸層</button>
                </div>
              )}
            </Zone>

            <Zone title="【AI 老師專業解析】" open={zones.teacher} onToggle={() => toggleZone('teacher')} preview={ZONE_PREVIEWS.teacher} className={s.teacherCard} testId="grid25-zone-teacher">
              {teacher ? (<>
                {teacher.categories.map((c) => (
                  <div key={c.id} className={s.cat} data-testid={'grid25-teacher-' + c.id}>
                    <h3 className={s.h3}>{c.title}<span>{displayTwentyFiveGridSourceText(c.label)}</span></h3>
                    <ul className={s.facts}>{c.items.map((f) => <li key={f.text}>{f.text}<small>依據：{displayTwentyFiveGridSourceText(f.basis)}</small></li>)}</ul>
                  </div>
                ))}
                {mathFacts && (
                  <div className={s.cat} data-testid="grid25-teacher-mathdepth">
                    <h3 className={s.h3}>專業數學面向<span>可重算的數學事實，不含命理判讀</span></h3>
                    <ul className={s.facts}>{mathFacts.map((f) => <li key={f.text}><em className={s.mathCat}>{f.category}</em>{f.text}<small>依據：{f.basis}</small></li>)}</ul>
                  </div>
                )}
                {!teacher.interpretationEnabled && <p className={s.approval} data-testid="grid25-approval"><span>{APPROVAL_PENDING_LABEL}</span>命理判讀目前關閉：4 條對應規則與 2 個來源核准後才會開啟。</p>}
                <p className={s.tag}>{teacher.note}</p>
              </>) : <p className={s.error}>驗證未通過，不產生解析。</p>}
            </Zone>

            <Zone title="【阿修羅命魂解讀】" variant="asura" open={zones.asura} onToggle={() => toggleZone('asura')} preview={ZONE_PREVIEWS.asura} innerRef={asuraRef} testId="grid25-asura">
              <div className={s.ctxTabs} role="group" aria-label="阿修羅正在看">
                <button type="button" aria-pressed={asuraCtx.kind === 'overview'} onClick={() => { setAsuraCtx({ kind: 'overview' }); setPicked(null); setPickedLine(null); }}>總覽</button>
                {asura && asura.context !== 'overview' && <span data-testid="grid25-asura-ctx">正在看：{asura.title}</span>}
              </div>
              {asura ? (<>
                <ul className={s.asura} key={JSON.stringify(asuraCtx)}>{asura.lines.map((l, i) => <li key={l.mode} style={{ animationDelay: (0.3 + i * 0.35) + 's' }}><i>{l.mode}</i><p>{l.text}<small>依據：{displayTwentyFiveGridSourceText(l.basis)}</small></p></li>)}</ul>
                <p className={s.asuraTag}>{asura.label}</p>
                <ul className={s.chips}>{asura.sources.map((x) => {
                  const shown = displayTwentyFiveGridSourceChip(x);
                  return (
                  <li key={x.title} className={x.status === '待補' ? s.chipPending : x.quote ? s.chipCorpus : s.chipCheck}>
                    <b>{shown.title}</b>{x.quote && <q>{x.quote}</q>}<small>{shown.status}</small>{x.approval && <small className={s.chipApproval}>{x.approval}</small>}
                  </li>);
                })}
                </ul>
                <p className={s.asuraTag}>{asura.note}</p>
                {twelve && twelve.status === 'OK' && (<>
                  <button type="button" className={s.toggle} aria-expanded={openTwelve} onClick={() => setOpenTwelve((v) => !v)} data-testid="grid25-twelve-toggle">{TWELVE_CORE_PANEL_TITLE}</button>
                  {openTwelve && (<div data-testid="grid25-twelve">
                    {themeGroups && (<ul className={s.asura} data-testid="grid25-three-themes">{themeGroups.map((t, i) => <li key={t.title} style={{ animationDelay: (0.1 + i * 0.25) + 's' }}><i>{t.number}</i><p><b>{t.title}</b>{t.lines.map((l, j) => <span key={j}><br />{l.text}<small>{displayTwentyFiveGridSourceText(l.sourceLabel)}</small></span>)}</p></li>)}</ul>)}
                    {themes3 && themes3.status === 'OK' && <p className={s.asuraTag}>{themes3.statusLabel}｜{themes3.note}</p>}
                    <ul className={s.asura}>{twelve.lines.map((x, i) => { const [stage, cat] = (x.tag ?? '').split('｜'); return <li key={stage + i} style={{ animationDelay: (0.2 + i * 0.3) + 's' }}><i>{TWELVE_MARK[STAGE_BY_LABEL[stage]] ?? '·'}</i><p><b>{stage}・{cat}</b><br />{x.text}<small>依據：{displayTwentyFiveGridSourceText(x.sourceLabel ?? '')}</small></p></li>; })}</ul>
                    <p className={s.asuraTag}>{twelve.statusLabel}</p>
                    {twelve.note && <p className={s.asuraTag}>{twelve.note}</p>}
                  </div>)}
                </>)}
              </>) : <p className={s.error}>驗證未通過，不產生解讀。</p>}
            </Zone>

            <nav className={s.navStrip} aria-label="同一份出生資料・繼續看" data-testid="grid25-nav">
              <h2 className={s.h2}>同一份出生資料・繼續看</h2>
              <p className={s.tag}>{saved ? '已存在本機：標「可帶入」的功能，選「我自己」就會帶出這個生日。' : '勾選上方「存在這台裝置」後再排盤，標「可帶入」的功能就能直接帶出生日。'}</p>
              <ul>{GRID_NAV_LINKS.map((l) => (
                <li key={l.href}><Link href={l.href} prefetch={false}><span>{l.label}</span><em className={l.prefill === 'canonical' ? s.navCan : s.navLink}>{l.prefill === 'canonical' ? '可帶入' : '連結'}</em></Link></li>
              ))}</ul>
            </nav>
          </div>
        )}
      </div>
    </main>
  );
}
