'use client';
/**
 * 數字論好壞卡片內的【我的生日數字方陣】（V1）。
 * 只做數學方陣與象徵解讀；不改、不讀原本數字論好壞的評分，方陣總和也不是吉凶分數。
 * 日期輸入沿用站內 LunarBirthdayInput（國曆／農曆皆換成國曆日期後才計算）。
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import LunarBirthdayInput from '@/components/LunarBirthdayInput';
import {
  BIRTHDAY_MAGIC_SQUARE_RANGE,
  checkBirthdayMagicSquareRange,
  formatMagicSquareFormula,
  generateBirthdayMagicSquare,
  MAGIC_SQUARE_LINES,
  readMagicSquareLine,
  type MagicSquareLineKind,
  type MagicSquareResult,
} from '@/lib/birthdayMagicSquare';
import { buildMagicSquareTeacherReading } from '@/lib/birthdayMagicSquareTeacher';

const card = 'rounded-[26px] border border-amber-200/20 bg-[linear-gradient(145deg,rgba(10,12,18,0.98),rgba(32,26,16,0.94)_52%,rgba(8,10,16,0.98))] p-5 shadow-[0_20px_60px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.06)] sm:p-6';

const KIND_TITLE: Record<MagicSquareLineKind, string> = {
  row: '橫列',
  column: '直行',
  diagonal: '對角線',
  quadrant: '2×2 區塊',
};

const KIND_TONE: Record<MagicSquareLineKind, { cell: string; chip: string }> = {
  row: { cell: 'border-cyan-200 bg-cyan-400/30 text-white', chip: 'border-cyan-200/80 bg-cyan-400/25 text-cyan-50' },
  column: { cell: 'border-amber-200 bg-amber-400/30 text-white', chip: 'border-amber-200/80 bg-amber-400/25 text-amber-50' },
  diagonal: { cell: 'border-violet-200 bg-violet-400/30 text-white', chip: 'border-violet-200/80 bg-violet-400/25 text-violet-50' },
  quadrant: { cell: 'border-emerald-200 bg-emerald-400/30 text-white', chip: 'border-emerald-200/80 bg-emerald-400/25 text-emerald-50' },
};

const KINDS: MagicSquareLineKind[] = ['row', 'column', 'diagonal', 'quadrant'];

function formatOffsets(offsets: number[]) {
  const total = offsets.reduce((sum, value) => sum + value, 0);
  return `${offsets.map(value => (value >= 0 ? `+${value}` : String(value))).join(' ')} = ${total}`;
}

export default function BirthdayMagicSquare({ onBack }: { onBack: () => void }) {
  const [birthDate, setBirthDate] = useState('');
  const [result, setResult] = useState<MagicSquareResult | null>(null);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(MAGIC_SQUARE_LINES[0].id);
  const [teacherOpen, setTeacherOpen] = useState(false);
  const [inputKey, setInputKey] = useState(0);
  const resultRef = useRef<HTMLElement>(null);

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
  const teacher = useMemo(() => (result ? buildMagicSquareTeacherReading(result) : []), [result]);
  const tone = KIND_TONE[selectedLine.kind];

  return (
    <main className="min-h-screen bg-[#080a10] px-4 py-5 text-amber-50 sm:px-6" data-testid="magic-square-panel">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <button type="button" onClick={onBack} className="feature-home-link feature-home-link--cyan min-h-[44px] w-fit" data-testid="magic-square-back-top">
          返回數字論好壞
        </button>

        <section className={card}>
          <p className="text-sm tracking-[0.18em] text-amber-200/75">數字論好壞・數學方陣</p>
          <h1 className="mt-2 font-serif text-2xl font-bold text-amber-50 sm:text-3xl">我的生日數字方陣</h1>
          <p className="mt-3 leading-7 text-amber-50/75">輸入國曆生日，算出一張專屬 4×4 方陣，橫看、直看、斜看都加出同一個數。</p>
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
            className="mt-4 min-h-[48px] w-full rounded-2xl border border-amber-200/50 bg-amber-300/15 px-4 py-3 text-base font-bold text-amber-50 transition active:scale-[0.99]"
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
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-serif text-2xl font-bold text-amber-50">你的專屬方陣</h2>
              <p className="text-sm text-amber-100/80">
                <span>共同總和 </span>
                <b className="font-mono text-2xl text-amber-50" data-testid="magic-square-sum">{result.magicSum}</b>
              </p>
            </div>
            <p className="mt-1 text-xs text-amber-100/60">
              <span>國曆 </span>
              <span className="font-mono">{result.birthDate}</span>
            </p>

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
              <p className="mt-1 break-words font-mono text-lg font-bold text-amber-50 sm:text-xl" data-testid="magic-square-formula">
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

            {result.verified ? (
              <p className="mt-3 rounded-xl border border-emerald-300/30 bg-emerald-400/10 px-3 py-2 text-sm leading-6 text-emerald-100" data-testid="magic-square-verified">
                <span>已實算：4 條橫列、4 條直行、2 條對角線、4 個區塊，全部等於 </span>
                <b className="font-mono">{result.magicSum}</b>
              </p>
            ) : (
              <p className="mt-3 rounded-xl border border-rose-300/40 bg-rose-500/10 px-3 py-2 text-sm leading-6 text-rose-100" data-testid="magic-square-unverified">
                實算未通過：有加總不一致，這張方陣不採用。
              </p>
            )}

            <button
              type="button"
              onClick={() => setTeacherOpen(open => !open)}
              aria-expanded={teacherOpen}
              data-testid="magic-square-teacher-toggle"
              className="mt-5 min-h-[48px] w-full rounded-2xl border border-cyan-200/50 bg-cyan-400/15 px-4 py-3 text-base font-bold text-cyan-50 transition active:scale-[0.99]"
            >
              老師解讀數字意境
            </button>
            {teacherOpen && (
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
                              <b className="shrink-0 whitespace-nowrap font-mono text-lg text-amber-50">{chip.number}</b>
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
                              ? <b key={segIndex} className="mx-1 font-mono text-amber-50">{segment.number}</b>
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
              <button type="button" onClick={onBack} data-testid="magic-square-back" className="min-h-[48px] rounded-2xl border border-amber-200/45 bg-amber-300/15 px-3 py-3 text-sm font-bold text-amber-50">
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