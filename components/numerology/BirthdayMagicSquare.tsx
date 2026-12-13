'use client';
/**
 * 數字論好壞卡片內的【我的生日數字方陣】（V1）。
 * 只做數學方陣與象徵解讀；不改、不讀原本數字論好壞的評分，方陣總和也不是吉凶分數。
 * 日期輸入沿用站內 LunarBirthdayInput（國曆／農曆皆換成國曆日期後才計算）。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import LunarBirthdayInput from '@/components/LunarBirthdayInput';
import {
  BIRTHDAY_MAGIC_SQUARE_RANGE,
  checkBirthdayMagicSquareRange,
  formatMagicSquareFormula,
  generateBirthdayMagicSquare,
  MAGIC_SQUARE_LINES,
  readMagicSquareLine,
  recomputeMagicSquareVerified,
  type MagicSquareLineKind,
  type MagicSquareResult,
} from '@/lib/birthdayMagicSquare';
import { buildMagicSquareTeacherReading } from '@/lib/birthdayMagicSquareTeacher';
import { XuanmoDots, XuanmoRing, XuanmoSteps } from './XuanmoParts';
import x from './xuanmo.module.css';

// 玄墨星光：毛玻璃面板＋1px 金色漸層細邊（樣式在 xuanmo.module.css）；新文案只寫一句友善短引導。
const card = `${x.glass} p-5 sm:p-6`;

const KIND_TITLE: Record<MagicSquareLineKind, string> = {
  row: '橫列',
  column: '直行',
  diagonal: '對角線',
  quadrant: '2×2 區塊',
};

const KIND_TONE: Record<MagicSquareLineKind, { cell: string; chip: string }> = {
  row: { cell: 'border-cyan-200 bg-cyan-400/30 text-[#ece3cc]', chip: 'border-cyan-200/80 bg-cyan-400/25 text-cyan-50' },
  column: { cell: 'border-amber-200 bg-amber-400/30 text-[#ece3cc]', chip: 'border-amber-200/80 bg-amber-400/25 text-[#f1e8d2]' },
  diagonal: { cell: 'border-violet-200 bg-violet-400/30 text-[#ece3cc]', chip: 'border-violet-200/80 bg-violet-400/25 text-violet-50' },
  quadrant: { cell: 'border-emerald-200 bg-emerald-400/30 text-[#ece3cc]', chip: 'border-emerald-200/80 bg-emerald-400/25 text-emerald-50' },
};

const KINDS: MagicSquareLineKind[] = ['row', 'column', 'diagonal', 'quadrant'];

function formatOffsets(offsets: number[]) {
  const total = offsets.reduce((sum, value) => sum + value, 0);
  return `${offsets.map(value => (value >= 0 ? `+${value}` : String(value))).join(' ')} = ${total}`;
}

export default function BirthdayMagicSquare({ onBack, onShown }: { onBack: () => void; onShown?: () => void }) {
  const [birthDate, setBirthDate] = useState('');
  const [result, setResult] = useState<MagicSquareResult | null>(null);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(MAGIC_SQUARE_LINES[0].id);
  const [teacherOpen, setTeacherOpen] = useState(false);
  const [inputKey, setInputKey] = useState(0);
  const resultRef = useRef<HTMLElement>(null);

  // 告訴外框「方陣頁已經畫出來」，讓太極過渡佔位可以淡出。
  useEffect(() => {
    if (!onShown) return;
    const id = window.requestAnimationFrame(() => window.requestAnimationFrame(onShown));
    return () => window.cancelAnimationFrame(id);
  }, [onShown]);

  const handleDateChange = useCallback((next: string) => {
    setBirthDate(next);
    setResult(null);
    setError('');
    setTeacherOpen(false);
  }, []);

  function confirmDate() {
    setResult(null);
    setTeacherOpen(false);
    if (!birthDate) {
      setError('請先填完整、正確的國曆出生年月日。');
      return;
    }
    if (checkBirthdayMagicSquareRange(birthDate) !== 'OK') {
      setError('本版支援 1900-01-01 到 2100-12-31 的國曆生日，這個日期超出範圍。');
      return;
    }
    try {
      const next = generateBirthdayMagicSquare(birthDate);
      setError('');
      setResult(next);
      setSelectedId(MAGIC_SQUARE_LINES[0].id);
      window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    } catch (caught) {
      const code = caught instanceof Error ? caught.message : '';
      setError(code === 'INVALID_DATE_FORMAT' ? '日期格式需為 年-月-日，例如 1987-12-22。' : '這個日期不存在，請再確認一次。');
    }
  }

  function restart() {
    setBirthDate('');
    setResult(null);
    setError('');
    setTeacherOpen(false);
    setInputKey(key => key + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const selectedLine = MAGIC_SQUARE_LINES.find(line => line.id === selectedId) ?? MAGIC_SQUARE_LINES[0];
  const lineReading = result ? readMagicSquareLine(result.matrix, selectedLine) : null;
  const selectedCells = useMemo(() => new Set(selectedLine.cells.map(([r, c]) => `${r}-${c}`)), [selectedLine]);
  // 驗證閘門：老師解讀在 buildMagicSquareTeacherReading 內先檢查；未通過時接住錯誤，不讓頁面崩潰，也不顯示解讀。
  const squareVerified = result ? result.verified && recomputeMagicSquareVerified(result) : false;
  const teacher = useMemo(() => {
    if (!result) return [];
    try {
      return buildMagicSquareTeacherReading(result);
    } catch {
      return [];
    }
  }, [result]);
  const teacherAvailable = squareVerified && teacher.length > 0;
  const tone = KIND_TONE[selectedLine.kind];

  return (
    <main className={`${x.page} min-h-screen px-4 py-5 text-[#f1e8d2] sm:px-6`} data-testid="magic-square-panel">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <button type="button" onClick={onBack} className="feature-home-link feature-home-link--cyan min-h-[44px] w-fit" data-testid="magic-square-back-top">
          返回數字論好壞
        </button>

        <section className={card}>
          <p className="text-sm tracking-[0.18em] text-amber-200/75">數字論好壞・數學方陣</p>
          <h1 className="mt-2 font-serif text-2xl font-bold text-[#f1e8d2] sm:text-3xl">我的生日數字方陣</h1>
          <p className={`mt-3 leading-7 ${x.intro}`}>輸入你的生日，馬上為你排出專屬方陣。</p>
          <div className="mt-5">
            <LunarBirthdayInput key={inputKey} value={birthDate} onChange={handleDateChange} accent="cyan" />
          </div>
          {birthDate && (
            <p className="mt-3 text-sm text-cyan-100" data-testid="magic-square-solar-date">
              <span>國曆日期：</span>
              <b className="font-mono">{birthDate}</b>
            </p>
          )}
          <button
            type="button"
            onClick={confirmDate}
            data-testid="magic-square-confirm"
            className={`${x.goldBtn} mt-4 min-h-[48px] w-full rounded-2xl border border-amber-200/50 bg-amber-300/15 px-4 py-3 text-base font-bold text-[#f1e8d2] transition active:scale-[0.99]`}
          >
            確認國曆日期，產生方陣
          </button>
          {error && (
            <p role="alert" data-testid="magic-square-error" className="mt-3 rounded-xl border border-rose-300/40 bg-rose-500/10 px-3 py-2 text-sm leading-6 text-rose-100">
              {error}
            </p>
          )}
        </section>

        {result && lineReading && (
          <section ref={resultRef} className={`${card} scroll-mt-4`} data-testid="magic-square-result">
            <div className={x.dash}>
              <XuanmoRing className={x.dashRing}>
                <b className={x.coreNum} data-testid="magic-square-sum">{result.magicSum}</b>
              </XuanmoRing>
              <div className={x.dashText}>
                <h2 className="font-serif text-[22px] font-bold leading-tight text-[#f1e8d2]">你的專屬方陣</h2>
                <p className={x.dashLabel}>
                  <span>共同總和 </span>
                </p>
                <p className={x.dashDate}>
                  <span>國曆 </span>
                  <span className="font-mono">{result.birthDate}</span>
                </p>
                <XuanmoDots />
              </div>
            </div>
            <XuanmoSteps />

            <div className="mt-4 grid grid-cols-4 gap-2" role="table" aria-label="4×4 生日數字方陣" data-testid="magic-square-grid">
              {result.matrix.map((row, r) =>
                row.map((value, c) => {
                  const active = selectedCells.has(`${r}-${c}`);
                  return (
                    <div
                      key={`${r}-${c}`}
                      role="cell"
                      data-testid={`magic-square-cell-${r}-${c}`}
                      data-active={active ? '1' : '0'}
                      className={`flex min-h-[64px] items-center justify-center rounded-2xl border font-mono text-2xl font-bold transition-colors duration-300 ${active ? tone.cell : 'border-white/10 bg-white/[0.04] text-white/70'}`}
                    >
                      {value}
                    </div>
                  );
                }),
              )}
            </div>

            <div className="mt-5 space-y-3">
              {KINDS.map(kind => {
                const lines = MAGIC_SQUARE_LINES.filter(line => line.kind === kind);
                return (
                  <div key={kind}>
                    <p className="mb-1.5 text-xs font-bold tracking-[0.12em] text-amber-100/70">{KIND_TITLE[kind]}</p>
                    <div className={`grid gap-2 ${lines.length === 2 ? 'grid-cols-2' : 'grid-cols-4'}`}>
                      {lines.map(line => {
                        const active = line.id === selectedLine.id;
                        return (
                          <button
                            key={line.id}
                            type="button"
                            aria-pressed={active}
                            data-testid={`magic-square-line-${line.id}`}
                            onClick={() => setSelectedId(line.id)}
                            aria-label={line.label}
                            className={`min-h-[44px] rounded-xl border px-1 py-2 text-sm font-bold leading-tight transition-colors ${active ? KIND_TONE[kind].chip : 'border-white/15 bg-white/[0.04] text-white/75'}`}
                          >
                            {line.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 rounded-2xl border border-white/10 bg-black/25 p-4" data-testid="magic-square-formula-box" aria-live="polite">
              <p className="text-xs font-bold text-amber-100/70">{selectedLine.label}</p>
              <p className="mt-1 break-words font-mono text-lg font-bold text-[#f1e8d2] sm:text-xl" data-testid="magic-square-formula">
                {formatMagicSquareFormula(lineReading.values, lineReading.total)}
              </p>
              <p className="mt-2 text-xs text-white/60">
                <span>加減相抵：</span>
                <span className="font-mono">{formatOffsets(lineReading.offsets)}</span>
              </p>
              <p className={`mt-2 text-sm font-bold ${lineReading.total === result.magicSum ? 'text-emerald-200' : 'text-rose-200'}`}>
                {lineReading.total === result.magicSum ? '✓ 等於共同總和' : '✗ 與共同總和不同'}
              </p>
            </div>

            {squareVerified ? (
              <p className="mt-3 rounded-xl border border-emerald-300/30 bg-emerald-400/10 px-3 py-2 text-sm leading-6 text-emerald-100" data-testid="magic-square-verified">
                <span>已實算：4 條橫列、4 條直行、2 條對角線、4 個區塊，全部等於 </span>
                <b className="font-mono">{result.magicSum}</b>
              </p>
            ) : (
              <p className="mt-3 rounded-xl border border-rose-300/40 bg-rose-500/10 px-3 py-2 text-sm leading-6 text-rose-100" data-testid="magic-square-unverified">
                實算未通過：有加總不一致，這張方陣不採用。
              </p>
            )}

            {teacherAvailable && (<button
              type="button"
              onClick={() => setTeacherOpen(open => !open)}
              aria-expanded={teacherOpen}
              data-testid="magic-square-teacher-toggle"
              className="mt-5 min-h-[48px] w-full rounded-2xl border border-cyan-200/50 bg-cyan-400/15 px-4 py-3 text-base font-bold text-cyan-50 transition active:scale-[0.99]"
            >
              老師解讀數字意境
            </button>)}
            {teacherAvailable && teacherOpen && (
              <div className="mt-4 space-y-4" data-testid="magic-square-teacher">
                {teacher.map(layer => (
                  <article key={layer.id} className="rounded-2xl border border-white/10 bg-white/[0.035] p-4" data-testid={`magic-square-teacher-${layer.id}`}>
                    <h3 className="text-base font-bold text-amber-100">{layer.title}</h3>
                    {layer.chips && (
                      <>
                        <p className="mt-2 text-[15px] text-white/80">你的四個基礎數：</p>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          {layer.chips.map(chip => (
                            <p key={chip.label} className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-amber-200/20 bg-black/20 px-3 py-2 text-xs text-amber-100/80">
                              <span className="min-w-0">{chip.label}</span>
                              <b className="shrink-0 whitespace-nowrap font-mono text-lg text-[#f1e8d2]">{chip.number}</b>
                            </p>
                          ))}
                        </div>
                      </>
                    )}
                    <div className="mt-2 space-y-2">
                      {layer.paragraphs.map((paragraph, index) => (
                        <p key={index} className="text-[15px] leading-7 text-white/80">
                          {paragraph.map((segment, segIndex) =>
                            'number' in segment
                              ? <b key={segIndex} className="mx-1 font-mono text-[#f1e8d2]">{segment.number}</b>
                              : <span key={segIndex}>{segment.text}</span>,
                          )}
                        </p>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={restart} data-testid="magic-square-restart" className="min-h-[48px] rounded-2xl border border-white/15 bg-white/[0.05] px-3 py-3 text-sm font-bold text-white/85">
                換一個生日
              </button>
              <button type="button" onClick={onBack} data-testid="magic-square-back" className="min-h-[48px] rounded-2xl border border-amber-200/45 bg-amber-300/15 px-3 py-3 text-sm font-bold text-[#f1e8d2]">
                返回數字論好壞
              </button>
            </div>
          </section>
        )}
        <p className="px-2 text-center text-xs leading-6 text-amber-100/50">
          <span>本版支援國曆 </span>
          <span className="font-mono">{BIRTHDAY_MAGIC_SQUARE_RANGE.min}</span>
          <span> 至 </span>
          <span className="font-mono">{BIRTHDAY_MAGIC_SQUARE_RANGE.max}</span>
          <span>・方陣是數學規律，不列入數字好壞判定</span>
        </p>
      </div>
    </main>
  );
}