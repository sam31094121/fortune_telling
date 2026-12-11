'use client';
/**
 * 數字論好壞卡片（/numerology）的外框：上方放【我的生日數字方陣】入口，
 * 點開後切到方陣畫面；原本的數字論好壞內容只是暫時隱藏（狀態保留），返回即回到原處。
 * 網址加上 #birthday-magic-square 可直接開啟方陣；手機返回鍵也能回到原功能。
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';

const BirthdayMagicSquare = dynamic(() => import('@/components/numerology/BirthdayMagicSquare'), { ssr: false });

export const BIRTHDAY_MAGIC_SQUARE_HASH = '#birthday-magic-square';

export default function BirthdayMagicSquareShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pushedRef = useRef(false);

  useEffect(() => {
    const sync = () => setOpen(window.location.hash === BIRTHDAY_MAGIC_SQUARE_HASH);
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [open]);

  const openSquare = useCallback(() => {
    pushedRef.current = true;
    window.location.hash = BIRTHDAY_MAGIC_SQUARE_HASH;
    setOpen(true);
  }, []);

  const closeSquare = useCallback(() => {
    if (pushedRef.current) {
      pushedRef.current = false;
      window.history.back();
    } else {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
    setOpen(false);
  }, []);

  return (
    <>
      {open ? (
        <BirthdayMagicSquare onBack={closeSquare} />
      ) : (
        <div className="bg-[#080a10] px-4 pt-4 sm:px-6">
          <div className="mx-auto w-full max-w-3xl">
            <button
              type="button"
              onClick={openSquare}
              data-testid="magic-square-entry"
              className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border border-cyan-300/35 bg-[linear-gradient(120deg,rgba(8,47,73,0.55),rgba(15,23,42,0.9))] px-4 py-3 text-left shadow-[0_0_24px_rgba(34,211,238,0.12)] transition active:scale-[0.99]"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span aria-hidden="true" className="grid h-10 w-10 shrink-0 grid-cols-2 gap-0.5 rounded-lg border border-cyan-200/40 p-1">
                  <span className="rounded-sm bg-cyan-300/70" />
                  <span className="rounded-sm bg-amber-300/70" />
                  <span className="rounded-sm bg-emerald-300/70" />
                  <span className="rounded-sm bg-violet-300/70" />
                </span>
                <span className="min-w-0">
                  <span className="block text-base font-bold text-cyan-50">我的生日數字方陣</span>
                  <span className="block text-xs text-cyan-100/70">輸入生日，看見一張專屬 4×4 數字方陣</span>
                </span>
              </span>
              <span aria-hidden="true" className="text-cyan-200">➜</span>
            </button>
          </div>
        </div>
      )}
      <div hidden={open}>{children}</div>
    </>
  );
}