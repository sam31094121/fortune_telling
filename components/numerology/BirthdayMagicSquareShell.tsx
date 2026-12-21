'use client';
/**
 * 易經八卦（/numerology）的外框：可選顯示【我的生日數字方陣】入口，
 * 點開後切到方陣畫面；原本的數字論好壞內容只是暫時隱藏（狀態保留），返回即回到原處。
 * 網址加上 #birthday-magic-square 可直接開啟方陣；手機返回鍵也能回到原功能。
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { XuanmoDots, XuanmoRing } from './XuanmoParts';
import TaijiVeil from './TaijiVeil';
import x from './xuanmo.module.css';

// loading 回傳 null：載入期間只掛在這個位置，外框（含太極過渡佔位）維持顯示。
const BirthdayMagicSquare = dynamic(() => import('@/components/numerology/BirthdayMagicSquare'), { ssr: false, loading: () => null });

export const BIRTHDAY_MAGIC_SQUARE_HASH = '#birthday-magic-square';
const SHOW_BIRTHDAY_SQUARE_ENTRY = false;

export default function BirthdayMagicSquareShell({ children, showEntry = SHOW_BIRTHDAY_SQUARE_ENTRY }: { children: ReactNode; showEntry?: boolean }) {
  const [open, setOpen] = useState(false);
  const [squareShown, setSquareShown] = useState(false);
  const [pagePainted, setPagePainted] = useState(false);
  const pushedRef = useRef(false);

  useEffect(() => {
    const sync = () => setOpen(window.location.hash === BIRTHDAY_MAGIC_SQUARE_HASH);
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (!open) setSquareShown(false);
  }, [open]);

  // 進入頁面：兩個 frame 後視為已首繪；太極過渡佔位只在 250 ms 內還沒首繪時才會出現。
  useEffect(() => {
    const id = window.requestAnimationFrame(() => window.requestAnimationFrame(() => setPagePainted(true)));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const markSquareShown = useCallback(() => setSquareShown(true), []);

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
      <TaijiVeil pending={!pagePainted || (open && !squareShown)} />
      {open ? (
        <BirthdayMagicSquare onBack={closeSquare} onShown={markSquareShown} />
      ) : showEntry && (
        <div className={`${x.shellBar} px-4 pt-4 sm:px-6`}>
          <div className="mx-auto w-full max-w-3xl">
            <button
              type="button"
              onClick={openSquare}
              data-testid="magic-square-entry"
              className={`${x.glass} ${x.sheen} ${x.press} flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-3 text-left`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <XuanmoRing size={52}>
                  <span className={`${x.coreNum} ${x.coreSmall}`}>4×4</span>
                </XuanmoRing>
                <span className="min-w-0">
                  <span className="block text-base font-bold text-[#f1e8d2]">我的生日數字方陣</span>
                  <span className="block text-xs text-amber-100/75">輸入生日，看你的專屬方陣</span>
                  <XuanmoDots className="mt-1.5" />
                </span>
              </span>
              <span aria-hidden="true" className="text-amber-200">➜</span>
            </button>
          </div>
        </div>
      )}
      <div hidden={open}>{children}</div>
    </>
  );
}
