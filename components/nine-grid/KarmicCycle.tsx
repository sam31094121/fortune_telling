'use client';

// 因果輪迴：阿修羅三時段戰局裡的延伸段落（不是獨立卡片）。內容全由伺服器 AsuraKarmicCycleEngine 給出，前端零計算。
import { useState } from 'react';
import type { AsuraKarmicCycle, KarmicLine } from '@/lib/asura-karmic-cycle';
import styles from './KarmicCycle.module.css';

const R = 96, C = 120;
const point = (i: number) => {
  const a = (-90 + i * 60) * Math.PI / 180;
  return { x: C + R * Math.cos(a), y: C + R * Math.sin(a) };
};

function Basis({ line, sources }: { line: KarmicLine; sources: AsuraKarmicCycle['sources'] }) {
  const src = line.basis.sourceId ? sources.find(s => s.id === line.basis.sourceId) : undefined;
  return <small className={styles.basis}>依據：{line.basis.rule}｜{line.basis.reading}{src ? '｜' + src.title + '（' + src.statusLabel + '）' : ''}</small>;
}

export default function KarmicCycle({ data }: { data: AsuraKarmicCycle }) {
  const [path, setPath] = useState<'unchanged' | 'changed'>('changed');
  if (data.status !== 'READY' || !data.numbers) {
    return <section className={styles.cycle} aria-label="因果輪迴"><p className={styles.eyebrow}>因果輪迴</p><p className={styles.status}>{data.statusMessage}</p></section>;
  }
  const n = data.numbers;
  return <section className={styles.cycle} aria-label="因果輪迴" data-karmic-cycle={data.version}>
    <p className={styles.eyebrow}>因果輪迴 · 三數一環</p>
    <div className={styles.ringWrap}>
      <svg className={styles.ring} viewBox="0 0 240 240" role="img" aria-label={'六步輪迴：' + data.cycle.map(s => s.name).join('、')}>
        <defs>
          <linearGradient id="karmicGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f1dfb4" /><stop offset=".5" stopColor="#9c8350" /><stop offset="1" stopColor="#e8d3a2" /></linearGradient>
        </defs>
        <circle cx={C} cy={C} r={R} fill="none" stroke="url(#karmicGold)" strokeWidth="1" opacity=".55" />
        <circle className={styles.trail} cx={C} cy={C} r={R} fill="none" stroke="#e8d3a2" strokeWidth="2" strokeLinecap="round" pathLength={60} />
        {data.cycle.map((s, i) => { const p = point(i); return <g key={s.key} className={styles.node} style={{ animationDelay: i * 1.5 + 's' }}>
          <circle cx={p.x} cy={p.y} r="15" fill="#151b30" stroke="url(#karmicGold)" strokeWidth="1" />
          <text x={p.x} y={p.y + 5} textAnchor="middle" className={styles.nodeNum}>{s.order}</text>
        </g>; })}
        <text x={C} y={C - 6} textAnchor="middle" className={styles.centerNums}>{n.past} → {n.present} → {n.future}</text>
        <text x={C} y={C + 18} textAnchor="middle" className={styles.centerSub}>因 · 果 · 因果</text>
      </svg>
    </div>
    <ol className={styles.steps}>
      {data.cycle.map((s, i) => <li key={s.key} className={styles.step} style={{ animationDelay: i * 1.5 + 's' }}><b>{s.order}</b><span className={styles.stepName}>{s.name}</span><span className={styles.stepLine}>{s.line.text}</span></li>)}
    </ol>
    <blockquote className={styles.core}>{data.core.short.map(t => <p key={t}>{t}</p>)}<cite>{data.core.label}</cite></blockquote>
    <details className={styles.more}>
      <summary>展開完整推演 ＋</summary>
      <div className={styles.moreBody}>
        {data.core.rest.map(t => <p key={t} className={styles.coreRest}>{t}</p>)}
        <p className={styles.note}>{data.symbolicNote}</p>
        {data.past && <div className={styles.row}><p>{data.past.text}</p><Basis line={data.past} sources={data.sources} /></div>}
        {data.present && <div className={styles.row}><p>{data.present.text}</p><Basis line={data.present} sources={data.sources} /></div>}
        {data.future && <div className={styles.row}>
          <div className={styles.toggle} role="group" aria-label="未來的兩個方向">
            <button type="button" aria-pressed={path === 'unchanged'} onClick={() => setPath('unchanged')}>不改</button>
            <button type="button" aria-pressed={path === 'changed'} onClick={() => setPath('changed')}>改變選擇</button>
          </div>
          <p>{data.future[path].text}</p><Basis line={data.future[path]} sources={data.sources} />
        </div>}
        <h6 className={styles.sub}>三數交叉</h6>
        {data.cross.map(l => <div key={l.text} className={styles.row}><p>{l.text}</p><Basis line={l} sources={data.sources} /></div>)}
        <h6 className={styles.sub}>放進日常</h6>
        {data.scenes.map(l => <div key={l.text} className={styles.row}><p>{l.text}</p><Basis line={l} sources={data.sources} /></div>)}
        <h6 className={styles.sub}>傳統因果思想出處</h6>
        <ul className={styles.sources}>{data.sources.map(s => <li key={s.id} data-status={s.status}><b>{s.title}</b>{s.quote ? '「' + s.quote + '」' : ''}<small>{s.statusLabel}{s.repoFile ? '｜' + s.repoFile + '｜' + s.repoLocation : ''}｜{s.usedFor}</small></li>)}</ul>
      </div>
    </details>
  </section>;
}
