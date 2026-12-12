'use client';

/**
 * 天地人二十五宮格：出生日期 → 二十五宮格（TwentyFiveGridEngine）→ 獨立驗算器 12 線驗證 → 五行 → 統計 → 老師（規則式）→ 阿修羅。
 * 全部在瀏覽器內以固定公式運算：不送伺服器、不放網址。生日只有在使用者勾選後，才存進本機既有的唯一出生資料檔，給其他功能帶入。
 * 驗證失敗只顯示「計算異常」，不顯示任何宮格。命理判讀開關（config.ts）預設關閉，4 條規則與 2 個來源待威諺核准。
 * 外框沿用既有太極過渡佔位 TaijiVeil（250 ms 內已首繪就不顯示），只包在外層，不改頁面內容。
 */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { TWENTY_FIVE_GRID_RANGE, pad2 } from '@/lib/twenty-five-grid/engine';
import { ELEMENT_TONES } from '@/lib/twenty-five-grid/palette';
import { buildGridView, type GridView } from '@/lib/twenty-five-grid/view';
import { FIVE_ELEMENT_LIFE_CYCLE, GENERATION_ORDER_SOURCE, LIFE_CYCLE_LABEL } from '@/lib/twenty-five-grid/life-cycle';
import { buildTwentyFiveGridTeacher } from '@/lib/twenty-five-grid/teacher';
import { buildTwentyFiveGridAsura } from '@/lib/twenty-five-grid/asura';
import { buildSharedBirthProfile, pickSharedBirthDate, willReplaceSharedProfile } from '@/lib/twenty-five-grid/shared-profile';
import { GRID_NAV_LINKS } from '@/lib/twenty-five-grid/nav';
import { APPROVAL_PENDING_LABEL } from '@/lib/twenty-five-grid/config';
import { readCanonicalBirthProfile, saveCanonicalBirthProfile } from '@/lib/canonical-birth-profile-client';
import type { CanonicalBirthProfile } from '@/lib/canonical-birth-profile';
import TaijiVeil from '@/components/numerology/TaijiVeil';
import s from './grid25.module.css';

function safe<T>(fn: () => T): T | null { try { return fn(); } catch { return null; } }
const toneVars = (el: keyof typeof ELEMENT_TONES) => { const t = ELEMENT_TONES[el]; return { ['--el-deep' as string]: t.deep, ['--el' as string]: t.base, ['--el-lift' as string]: t.lift, color: t.text }; };

export default function TwentyFiveGridPage() {
  const [painted, setPainted] = useState(false);
  const [date, setDate] = useState('');
  const [view, setView] = useState<GridView | null>(null);
  const [runId, setRunId] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [openLines, setOpenLines] = useState(false);
  const [prefilled, setPrefilled] = useState(false);
  const [shareLocal, setShareLocal] = useState(false);
  const [saved, setSaved] = useState(false);
  const [replaceWarn, setReplaceWarn] = useState(false);

  useEffect(() => { const id = requestAnimationFrame(() => setPainted(true)); return () => cancelAnimationFrame(id); }, []);
  useEffect(() => {
    const d = pickSharedBirthDate(readCanonicalBirthProfile() as never);
    if (d) { setDate(d); setPrefilled(true); }
  }, []);
  useEffect(() => {
    setReplaceWarn(Boolean(date) && safe(() => willReplaceSharedProfile(readCanonicalBirthProfile() as never, date)) === true);
  }, [date]);

  const ok = view && view.state === 'ok' ? view : null;
  const teacher = useMemo(() => (ok ? safe(() => buildTwentyFiveGridTeacher(ok.result)) : null), [ok]);
  const asura = useMemo(() => (ok ? safe(() => buildTwentyFiveGridAsura(ok.result)) : null), [ok]);

  const submit = () => {
    setPicked(null); setSaved(false);
    const next = buildGridView(date);
    setView(next); setRunId((n) => n + 1);
    if (next.state === 'ok' && shareLocal) {
      const profile = safe(() => buildSharedBirthProfile(readCanonicalBirthProfile() as never, next.result.birthDate));
      if (profile) { saveCanonicalBirthProfile(profile as unknown as CanonicalBirthProfile); setSaved(true); }
    }
  };
  const stats = ok ? ok.stats : null;
  const result = ok ? ok.result : null;
  const pickedValue = picked !== null && stats ? stats.cells[picked - 1].value : null;

  return (
    <main className={s.page}>
      <TaijiVeil pending={!painted} />
      <div className={s.wrap}>
        <Link href="/" className={s.back}>← 首頁</Link>
        <p className={s.kicker}>天地人和・數理宮格</p>
        <h1 className={s.title}>天地人二十五宮格</h1>
        <p className={s.sub}>五行生命循環・二十五宮格・探索人生脈絡</p>

        <section className={s.card}>
          <label className={s.label} htmlFor="grid25-date">西元出生日期</label>
          <div className={s.row}>
            <input id="grid25-date" data-testid="grid25-date" className={s.input} type="date" autoComplete="off" min={TWENTY_FIVE_GRID_RANGE.min} max={TWENTY_FIVE_GRID_RANGE.max} value={date} onChange={(e) => { setDate(e.target.value); setView(null); setPrefilled(false); }} />
            <button type="button" data-testid="grid25-go" className={s.go} onClick={submit}>排盤</button>
          </div>
          {prefilled && <p className={s.chipLine} data-testid="grid25-prefilled"><span className={s.chip}>已帶入本機出生資料</span></p>}
          <label className={s.share}>
            <input type="checkbox" data-testid="grid25-share" checked={shareLocal} onChange={(e) => setShareLocal(e.target.checked)} />
            <span>把這個生日存在這台裝置，八字、紫微、阿修羅等功能可直接帶入（只存在本機）</span>
          </label>
          {shareLocal && replaceWarn && <p className={s.warn}>這台裝置已存了另一個生日；存入後會取代它，時辰等欄位會清空。</p>}
          {saved && <p className={s.chipLine}><span className={s.chip}>已存在本機</span></p>}
          <p className={s.privacy}>生日只在這台裝置運算，不上傳。</p>
          {view && view.state === 'invalid' && <p className={s.error} role="alert" data-testid="grid25-invalid">{view.message}</p>}
        </section>

        {view && view.state === 'abnormal' && (
          <section className={s.abnormal} role="alert" data-testid="grid25-abnormal">
            <h2 className={s.h2}>計算異常</h2>
            <p>驗證沒有通過，所以不顯示宮格，也不產生任何解讀。請重新輸入，或稍後再試。</p>
            <code>{view.reasons.join('、')}</code>
          </section>
        )}

        {result && stats && (
          <div key={runId} className={s.enter}>
            <section className={s.card} data-testid="grid25-result">
              <h2 className={s.h2}>【我的二十五宮格】</h2>
              <div className={s.sumBadge}><span>共同總和</span><b data-testid="grid25-sum">{result.commonSum}</b><em>12 線實算全等 ✓</em></div>
              <div className={s.board}>
                <div className={s.grid} role="grid" aria-label="二十五宮格">
                  {stats.cells.map((cell) => {
                    const same = pickedValue !== null && cell.value === pickedValue;
                    return (
                      <button type="button" key={cell.index} aria-pressed={same} className={s.cell + (cell.index === 13 ? ' ' + s.center : '') + (same ? ' ' + s.same : '') + (pickedValue !== null && !same ? ' ' + s.dim : '')} style={toneVars(cell.element)} onClick={() => setPicked(picked === cell.index ? null : cell.index)} aria-label={'第 ' + cell.index + ' 格 ' + cell.display + ' ' + cell.element}>
                        {cell.index === 13 && <span className={s.coreRing} aria-hidden="true" />}
                        <span className={s.num}>{cell.display}</span><span className={s.el}>{cell.element}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className={s.hint}>{picked ? '第 ' + picked + ' 格 ' + pad2(pickedValue ?? 0) + '：同數共 ' + stats.frequency.find((f) => f.value === pickedValue)?.count + ' 格（再點一次取消）' : '點任一格，看同數在哪裡'}</p>
              <p className={s.formula}>{[result.parts.a, result.parts.b, result.parts.c, result.parts.d].map(pad2).join(' + ')} = {result.partsSum} → 各位數相加 {pad2(result.fifth)}</p>
              <p className={s.tag}>公式版本 {result.version}・驗算器 {result.verification.verifier}</p>
            </section>

            <section className={s.card}>
              <h2 className={s.h2}>【五行生命循環】</h2>
              <svg viewBox="0 0 200 200" className={s.ring} aria-hidden="true">
                <circle cx="100" cy="100" r="70" className={s.ringLine} />
                {FIVE_ELEMENT_LIFE_CYCLE.map((x, i) => { const a = (-90 + i * 72) * Math.PI / 180; return (
                  <g key={x.element}><circle cx={100 + 70 * Math.cos(a)} cy={100 + 70 * Math.sin(a)} r="20" fill={ELEMENT_TONES[x.element].base} /><text x={100 + 70 * Math.cos(a)} y={100 + 70 * Math.sin(a) + 6} textAnchor="middle" className={s.ringText}>{x.element}</text></g>); })}
                <text x="100" y="106" textAnchor="middle" className={s.ringCenter}>相生</text>
              </svg>
              <ol className={s.stages}>{FIVE_ELEMENT_LIFE_CYCLE.map((x) => <li key={x.element}><b style={{ color: ELEMENT_TONES[x.element].lift }}>{x.element}・{x.stage}</b> {x.keywords} → {x.next}</li>)}</ol>
              <p className={s.tag}>{LIFE_CYCLE_LABEL}</p>
              <p className={s.tag}>相生次序出處：{GENERATION_ORDER_SOURCE.title}（{GENERATION_ORDER_SOURCE.status}）</p>
            </section>

            <section className={s.card}>
              <h2 className={s.h2}>【數字交叉解析】</h2>
              <button type="button" className={s.toggle} aria-expanded={openLines} onClick={() => setOpenLines((v) => !v)}>{openLines ? '收起 12 條線' : '展開 12 條線加總'}</button>
              <div className={s.fold + (openLines ? ' ' + s.foldOpen : '')} aria-hidden={!openLines}>
                <ul className={s.lines + ' ' + s.foldInner}>{stats.lines.map((l) => <li key={l.id}><span>{l.label}</span><code>{l.values.map(pad2).join('+')}={l.total}</code></li>)}</ul>
              </div>
              <p className={s.meta}>中央第 13 格：<b>{stats.center.display}</b>（{stats.center.element}位）</p>
              <ul className={s.lines}>{stats.frequency.map((f) => <li key={f.value}><span>{f.display} × {f.count}</span><code>第 {f.positions.join('、')} 格</code></li>)}</ul>
              <ul className={s.lines}>{stats.relations.map((r) => <li key={r.id}><span>{r.label}</span><code>{Object.entries(r.counts).filter(([, n]) => n > 0).map(([k, n]) => k + ' ' + n).join('・')}</code></li>)}</ul>
              <p className={s.tag}>{stats.note}</p>
            </section>

            <section className={s.card}>
              <h2 className={s.h2}>【AI 老師專業解析】</h2>
              {teacher ? (<>
                {teacher.categories.map((c) => (
                  <div key={c.id} className={s.cat} data-testid={'grid25-teacher-' + c.id}>
                    <h3 className={s.h3}>{c.title}<span>{c.label}</span></h3>
                    <ul className={s.facts}>{c.items.map((f) => <li key={f.text}>{f.text}<small>依據：{f.basis}</small></li>)}</ul>
                  </div>
                ))}
                {!teacher.interpretationEnabled && <p className={s.approval} data-testid="grid25-approval"><span>{APPROVAL_PENDING_LABEL}</span>命理判讀目前關閉：4 條對應規則與 2 個來源核准後才會開啟。</p>}
                <p className={s.tag}>{teacher.note}</p>
              </>) : <p className={s.error}>驗證未通過，不產生解析。</p>}
            </section>

            <section className={s.asuraPanel} data-testid="grid25-asura">
              <h2 className={s.asuraTitle}>【阿修羅命魂解讀】</h2>
              {asura ? (<>
                <ul className={s.asura}>{asura.lines.map((l, i) => <li key={l.mode} style={{ animationDelay: (0.3 + i * 0.35) + 's' }}><i>{l.mode}</i><p>{l.text}<small>依據：{l.basis}</small></p></li>)}</ul>
                <p className={s.asuraTag}>{asura.label}</p>
                <ul className={s.chips}>{asura.sources.map((x) => (
                  <li key={x.title} className={x.status === '待補' ? s.chipPending : x.quote ? s.chipCorpus : s.chipCheck}>
                    <b>{x.title}</b>{x.quote && <q>{x.quote}</q>}<small>{x.status}</small>{x.approval && <small className={s.chipApproval}>{x.approval}</small>}
                  </li>))}
                </ul>
                <p className={s.asuraTag}>{asura.note}</p>
              </>) : <p className={s.error}>驗證未通過，不產生解讀。</p>}
            </section>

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
