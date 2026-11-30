import { randomUUID } from 'node:crypto';
import { notFound } from 'next/navigation';
import { sealGuestOrb } from '@/lib/beast-game/guest-orb';
import { initialSharedOrb } from '@/lib/beast-game/cultivation-orb-state';
import { newCampaign, campaignCardAttack } from '@/lib/beast-game/match3/hard-campaign';
import Match3Board from '@/components/battlefield/Match3Board';
import { emptyTreasureBook, treasureCatalog, type TreasureBook } from '@/lib/beast-game/match3/treasures';
import { generateBoard, seededRng, emptyMagic } from '@/lib/beast-game/match3';
import { playableCards } from '@/lib/beast-game/registry';
import { ELEMENTS, ELEMENT_GENERATES, type BeastElement } from '@/lib/beast-game/elements';
import { REVIVE_CAP } from '@/lib/beast-game/match3/revive-state';

/**
 * 開發專用：敗部復活／法寶件數的工程試玩（NODE_ENV=development 才存在，正式站 404）。
 * 只改這一局試玩的起始狀態（我方生命、敵方蓄力、盤面盾牌、法寶件數、已用復活次數），不改任何正式數值；
 * 憑據由伺服器簽章、標記 practice，不寫玩家存檔、不發獎勵。
 *   ?els=FIRE,EARTH,WATER  上陣元素（各取一隻成獸，依序綁定該元素第 1、2…件法寶）
 *   ?alive=1               只有最後一位活著（其他人開局即倒下）
 *   ?win=1                 敵方只剩第 1 隻且生命 1、最下排三連改成我方第一隻的屬性（拖一下就勝利，用來看勝利畫面）
 *   ?dead=1,3              指定第幾格（0 起算）開局即倒下（測最下排釘子隨存活隻數重排）
 *   ?wipe=1                我方存活者生命 1、敵方蓄力 100 → 第一手反擊就全滅
 *   ?used=0|1|2            已用復活次數
 *   ?count=N               每件法寶件數（顯示大數字用）
 *   ?shields=N             盤面盾牌數（數字 7 的寶珠，0–42，最下排保留給測試三連）
 *   ?grant=1               第 5 排（0 起算）左四格放同色盾牌（拖過去會取得 1 件法寶，用來看法珠堆落下）
 *   ?chain=N               從最下排左邊起蛇行放 N 顆第一個元素的盾牌（9–49），拖完整條看掉珠預覽／計分板
 */
const ELEMENT_SHORT: Record<string, string> = { SPACE: '空', AIR: '風', WATER: '水', FIRE: '火', EARTH: '地' };
export default async function RevivePreview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV !== 'development') notFound();
  const q = await searchParams;
  const els = (q.els ?? 'FIRE').split(',').filter((e): e is BeastElement => ELEMENTS.includes(e as BeastElement)).slice(0, 5);
  if (!els.length) els.push('FIRE');
  const pool = playableCards().slice().sort((a, b) => Number(b.form === 'ADULT') - Number(a.form === 'ADULT'));
  const taken = new Set<string>();
  const selected = els.map(el => { const c = pool.find(x => x.element === el && !taken.has(x.id))!; taken.add(c.id); return c; });
  const count = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(Number(q.count ?? 0)) || 0));
  const book: TreasureBook = emptyTreasureBook();
  for (const e of ELEMENTS) book.counts[e] = count;
  if (count) { book.variants = {}; for (const e of ELEMENTS) for (let v = 1; v <= 4; v++) book.variants[`${e}:${v}`] = count; }
  const board = generateBoard(seededRng(7), 7, 7, true), magic = emptyMagic(board);
  // 保證有效的三連（最下排左三格）。顏色選一個「不是我方元素、也不相生我方」的元素，避免相生補血干擾全滅測試。
  const mine = new Set(selected.map(c => c.element));
  const pathColor = ELEMENTS.find(e => !mine.has(e) && !mine.has(ELEMENT_GENERATES[e])) ?? ELEMENTS.find(e => !mine.has(e)) ?? selected[0].element;
  for (let c = 0; c < 3; c++) board[6][c] = q.win === '1' ? selected[0].element : pathColor;
  const shields = Math.max(0, Math.min(42, Math.floor(Number(q.shields ?? 0)) || 0));
  let k = 0; for (let r = 0; r < 6 && k < shields; r++) for (let c = 0; c < 7 && k < shields; c++) { magic[r][c] = 7; k++; }
  if (q.grant === '1') for (let c = 0; c < 4; c++) { board[5][c] = selected[0].element; magic[5][c] = 7; }
  // ?line=1：最下排整排 7 顆放第一個元素（普通珠），拖完整排看「一線清」掃光（#I）。
  if (q.line === '1') for (let c = 0; c < 7; c++) { board[6][c] = selected[0].element; magic[6][c] = 0; }
  const chain = Math.max(0, Math.min(49, Math.floor(Number(q.chain ?? 0)) || 0));
  for (let i = 0; i < chain; i++) { const r = 6 - Math.floor(i / 7), c = (6 - r) % 2 ? 6 - (i % 7) : i % 7; board[r][c] = selected[0].element; magic[r][c] = 7; }
  const profile = { ...newCampaign(), teamIds: selected.map(c => c.id) };
  const stats = Object.fromEntries(selected.map(c => [c.id, campaignCardAttack(profile, c.id)]));
  // ?mode=hard45b：同一試玩頁改用困難 II（敵方二十八宿五隻；敗部復活依既定範圍只在 hard45）。
  const mode = q.mode === 'hard45b' ? 'hard45b' as const : 'hard45' as const;
  const built = initialSharedOrb({ ...profile, shared: { availableIds: profile.teamIds, cards: [], stats, selectedEntries: [] } }, 1001, mode);
  const last = built.team.length - 1;
  const deadSlots = new Set((q.dead ?? '').split(',').filter(Boolean).map(Number).filter(n => Number.isInteger(n) && n >= 0 && n < 5));
  const team = built.team.map((u, i) => ({ ...u, hp: (q.alive === '1' && i !== last) || deadSlots.has(i) ? 0 : q.wipe === '1' ? 1 : u.hp,
    // wipe：試玩時也清掉卡牌技能護盾（例：空屬 skill_107 開場盾），否則 1 HP 會被盾擋下、看不到全滅。
    ...(q.wipe === '1' && u.skillRuntime ? { skillRuntime: { ...u.skillRuntime, shield: 0 } } : {}) }));
  const foes = q.win === '1' ? built.foes.map((f, i) => ({ ...f, hp: i === 0 ? 1 : 0, ...(f.skillRuntime ? { skillRuntime: { ...f.skillRuntime, shield: 0 } } : {}) })) : q.wipe === '1' ? built.foes.map(f => ({ ...f, attackEnergy: 100 })) : built.foes;
  const usedN = Math.max(0, Math.min(REVIVE_CAP, Math.floor(Number(q.used ?? 0)) || 0));
  // wipe：先把「逆境奮起」標成已用過（只限這局試玩），否則 1 HP 會先被奮起補血，看不到全滅。
  const comeback = q.wipe === '1' && built.comeback ? { ...built.comeback, rallies: Math.max(built.comeback.rallies, 1) } : built.comeback;
  const initial = { ...built, team, foes, board, magic, treasures: book, ...(comeback ? { comeback } : {}), ...(usedN ? { revive: { version: 1 as const, used: usedN } } : {}) };
  const id = randomUUID();
  const start = { initial, guestBattleId: id, guestVersion: 0, guestBattleToken: sealGuestOrb({ kind: 'battle', practice: true, id, version: 0, seed: 1001, input: initial, profile }) };
  return <main style={{ maxWidth: 600, margin: 'auto' }}>
    <div style={{ fontSize: 14, textAlign: 'center' }}>工程試玩 · 敗部復活 · 不寫入玩家存檔</div>
    <Match3Board teamIds={selected.map(c => c.id)} seed={1001} mode={mode} treasurePractice={{ start, board, magic, book, catalog: treasureCatalog(book, team), scenario: `revive:${els.join(',')}`, scenarioLabel: `${els.map(e => ELEMENT_SHORT[e]).join('')}・${els.length}隻 · 試玩` }} />
  </main>;
}
