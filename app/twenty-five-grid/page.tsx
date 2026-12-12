'use client';

/**
 * 天地人二十五宮格：出生日期 → 二十五宮格（TwentyFiveGridEngine）→ 12 線驗證 → 五行 → 統計 → 老師（規則式）→ 阿修羅。
 * 全部在前端以固定公式運算（離線、無 AI 呼叫）；老師與阿修羅都經驗證閘門，未通過不產生任何解讀。
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ELEMENT_COLORS, TWENTY_FIVE_GRID_RANGE, generateTwentyFiveGrid, pad2, type TwentyFiveGridResult } from '@/lib/twenty-five-grid/engine';
import { computeTwentyFiveGridStatistics } from '@/lib/twenty-five-grid/statistics';
import { FIVE_ELEMENT_LIFE_CYCLE, GENERATION_ORDER_SOURCE, LIFE_CYCLE_LABEL } from '@/lib/twenty-five-grid/life-cycle';
import { buildTwentyFiveGridTeacher } from '@/lib/twenty-five-grid/teacher';
import { buildTwentyFiveGridAsura } from '@/lib/twenty-five-grid/asura';
import s from './grid25.module.css';

function safe<T>(fn: () => T): T | null { try { return fn(); } catch { return null; } }

export default function TwentyFiveGridPage() {
  const [date, setDate] = useState('');
  const [result, setResult] = useState<TwentyFiveGridResult | null>(null);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState<number | null>(null);
  const [openLines, setOpenLines] = useState(false);

  const stats = useMemo(() => (result ? computeTwentyFiveGridStatistics(result) : null), [result]);
  const teacher = useMemo(() => (result ? safe(() => buildTwentyFiveGridTeacher(result)) : null), [result]);
  const asura = useMemo(() => (result ? safe(() => buildTwentyFiveGridAsura(result)) : null), [result]);

  const submit = () => {
    setPicked(null);
    if (!date) { setError('請先選出生日期'); return; }
    if (date < TWENTY_FIVE_GRID_RANGE.min || date > TWENTY_FIVE_GRID_RANGE.max) { setError('目前開放 1900–2099 年'); return; }
    try { setResult(generateTwentyFiveGrid(date)); setError(''); } catch { setResult(null); setError('日期不存在，請再確認'); }
  };
  const pickedValue = picked !== null && stats ? stats.cells[picked - 1].value : null;

  return (
    <main className={s.page}>
      <div className={s.wrap}>
        <Link href="/" className={s.back}>← 首頁</Link>
        <h1 className={s.title}>天地人二十五宮格</h1>
        <p className={s.sub}>五行生命循環・二十五宮格・探索人生脈絡</p>

        <section className={s.card}>
          <label className={s.label} htmlFor="grid25-date">西元出生日期</label>
          <div className={s.row}>
            <input id="grid25-date" data-testid="grid25-date" className={s.input} type="date" min={TWENTY_FIVE_GRID_RANGE.min} max={TWENTY_FIVE_GRID_RANGE.max} value={date} onChange={(e) => { setDate(e.target.value); setError(''); }} />
            <button type="button" data-testid="grid25-go" className={s.go} onClick={submit}>排盤</button>
          </div>
          {error && <p className={s.error} role="alert">{error}</p>}
        </section>

        {result && stats && (
          <>
            <section className={s.card} data-testid="grid25-result">
              <h2 className={s.h2}>【我的二十五宮格】</h2>
              <div className={s.sumBadge}><span>共同總和</span><b data-testid="grid25-sum">{result.commonSum}</b><em>{result.verified ? '12 線實算全等 ✓' : '驗證未通過'}</em></div>
              <div className={s.grid} role="grid" aria-label="二十五宮格">
                {stats.cells.map((cell) => {
                  const col = ELEMENT_COLORS[cell.element];
                  const same = pickedValue !== null && cell.value === pickedValue;
                  return (
                    <button type="button" key={cell.index} className={s.cell + (cell.index === 13 ? ' ' + s.center : '') + (same ? ' ' + s.same : '')} style={{ ['--el' as string]: col.fill, color: col.text }} onClick={() => setPicked(picked === cell.index ? null : cell.index)} aria-label={'第 ' + cell.index + ' 格 ' + cell.display + ' ' + cell.element}>
                      <span className={s.num}>{cell.display}</span><span className={s.el}>{cell.element}</span>
                    </button>
                  );
                })}
              </div>
              <p className={s.hint}>{picked ? '第 ' + picked + ' 格 ' + pad2(pickedValue ?? 0) + '：同數共 ' + stats.frequency.find((f) => f.value === pickedValue)?.count + ' 格' : '點任一格，看同數在哪裡'}</p>
              <p className={s.formula}>{[result.parts.a, result.parts.b, result.parts.c, result.parts.d].map(pad2).join(' + ')} = {result.partsSum} → 位數相加 {pad2(result.fifth)}</p>
            </section>

            <section className={s.card}>
              <h2 className={s.h2}>【五行生命循環】</h2>
              <svg viewBox="0 0 200 200" className={s.ring} aria-hidden="true">
                <circle cx="100" cy="100" r="70" className={s.ringLine} />
                {FIVE_ELEMENT_LIFE_CYCLE.map((x, i) => { const a = (-90 + i * 72) * Math.PI / 180; return (
                  <g key={x.element}><circle cx={100 + 70 * Math.cos(a)} cy={100 + 70 * Math.sin(a)} r="20" fill={ELEMENT_COLORS[x.element].fill} /><text x={100 + 70 * Math.cos(a)} y={100 + 70 * Math.sin(a) + 6} textAnchor="middle" className={s.ringText}>{x.element}</text></g>); })}
                <text x="100" y="106" textAnchor="middle" className={s.ringCenter}>相生</text>
              </svg>
              <ol className={s.stages}>{FIVE_ELEMENT_LIFE_CYCLE.map((x) => <li key={x.element}><b style={{ color: ELEMENT_COLORS[x.element].fill }}>{x.element}・{x.stage}</b> {x.keywords} → {x.next}</li>)}</ol>
              <p className={s.tag}>{LIFE_CYCLE_LABEL}</p>
              <p className={s.tag}>相生次序出處：{GENERATION_ORDER_SOURCE.title}（{GENERATION_ORDER_SOURCE.status}）</p>
            </section>

            <section className={s.card}>
              <h2 className={s.h2}>【數字交叉解析】</h2>
              <button type="button" className={s.toggle} aria-expanded={openLines} onClick={() => setOpenLines((v) => !v)}>{openLines ? '收起 12 條線' : '展開 12 條線加總'}</button>
              {openLines && <ul className={s.lines}>{stats.lines.map((l) => <li key={l.id}><span>{l.label}</span><code>{l.values.map(pad2).join('+')}={l.total}</code></li>)}</ul>}
              <p className={s.meta}>中央第 13 格：<b>{stats.center.display}</b>（{stats.center.element}位）</p>
              <ul className={s.lines}>{stats.frequency.map((f) => <li key={f.value}><span>{f.display} × {f.count}</span><code>第 {f.positions.join('、')} 格</code></li>)}</ul>
              <ul className={s.lines}>{stats.relations.map((r) => <li key={r.id}><span>{r.label}</span><code>{Object.entries(r.counts).filter(([, n]) => n > 0).map(([k, n]) => k + ' ' + n).join('・')}</code></li>)}</ul>
              <p className={s.tag}>{stats.note}</p>
            </section>

            <section className={s.card}>
              <h2 className={s.h2}>【AI 老師專業解析】</h2>
              {teacher ? (<>
                <ul className={s.facts}>{teacher.facts.map((f) => <li key={f.text}>{f.text}<small>依據：{f.basis}</small></li>)}</ul>
                <ul className={s.pending}>{teacher.pending.map((p) => <li key={p.topic}>{p.topic}<span>{p.status}</span></li>)}</ul>
                <p className={s.tag}>{teacher.note}</p>
              </>) : <p className={s.error}>驗證未通過，不產生解析。</p>}
            </section>

            <section className={s.card}>
              <h2 className={s.h2}>【阿修羅命魂解讀】</h2>
              {asura ? (<>
                <ul className={s.asura}>{asura.lines.map((l) => <li key={l.mode}><i>{l.mode}</i><p>{l.text}<small>依據：{l.basis}</small></p></li>)}</ul>
                <p className={s.tag}>{asura.label}</p>
                <ul className={s.sources}>{asura.sources.map((x) => <li key={x.title}><b>{x.title}</b>{x.quote && <q>{x.quote}</q>}<small>{x.where}｜{x.status}</small></li>)}</ul>
                <p className={s.tag}>{asura.note}</p>
              </>) : <p className={s.error}>驗證未通過，不產生解讀。</p>}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
