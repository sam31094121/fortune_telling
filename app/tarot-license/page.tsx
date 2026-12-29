import Link from 'next/link';
import { readFileSync } from 'node:fs';
import path from 'node:path';

export default function TarotLicensePage() {
  const notice = readFileSync(path.join(process.cwd(), 'public/THIRD_PARTY_NOTICES.txt'), 'utf8');

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-8 text-[color:var(--text-main)]">
      <p>
        <Link href="/tarot" className="underline underline-offset-4">返回塔羅牌</Link>
      </p>
      <h1 className="mt-4 font-serif text-3xl font-black">塔羅牌授權與出處</h1>
      <p className="mt-3 text-sm leading-7 text-[color:var(--text-sub)]">
        牌面採 1909 年 Pamela Colman Smith 原版 Rider-Waite-Smith 公有領域掃描。偉特牌義原文採公有領域來源。下列為正式出處。
      </p>
      <pre className="mt-6 whitespace-pre-wrap break-words rounded-2xl border border-white/10 bg-black/30 p-4 text-sm leading-7">
        {notice}
      </pre>
    </main>
  );
}
