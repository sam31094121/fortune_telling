import Link from 'next/link';

/** 易經八卦頁外層入口：不改 DaishiCard 既有文案與邏輯。 */
export default function YijingHistoryEntry() {
  return (
    <div className="bg-[#080a10] px-4 pt-4 sm:px-6">
      <div className="mx-auto w-full max-w-3xl">
        <Link
          href="/yijing-history"
          className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-[22px] border border-amber-200/25 bg-[linear-gradient(145deg,rgba(16,20,34,0.96),rgba(28,24,16,0.94))] px-4 py-3 text-left text-amber-50 shadow-[0_12px_30px_rgba(0,0,0,0.28)]"
        >
          <span className="min-w-0">
            <span className="block text-base font-bold">易經真實完整歷史故事</span>
            <span className="mt-1 block text-sm leading-6 text-amber-100/75">先讀九千年演變，再回來占卦。本頁只講歷史，不保證吉凶。</span>
          </span>
          <span aria-hidden="true" className="text-amber-200">➜</span>
        </Link>
      </div>
    </div>
  );
}
