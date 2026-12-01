// 業主 12-01（B 方案 2）：寶珠困難戰「出手前離開不記敗、出手後離開記一敗」。
// 「已出手」＝伺服端戰局版本 > 0（伺服器已接受過任何一手）；我的卡片／重選／認輸共用同一個確認框。
process.env.BEAST_BATTLE_SECRET ||= 'leave-rule-test-only-secret';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const guest = require('./guest-orb-fixture.cjs');
const M = require('../lib/beast-game/match3/index.ts');
const E = require('../lib/beast-game/elements.ts');
const C = require('../lib/beast-game/match3/comeback.ts');
const F = require('../lib/beast-game/match3/forfeit.ts');
const campaign = require('../lib/beast-game/match3/hard-campaign.ts');
const pool = require('../lib/beast-game/registry.ts').playableCards();
const adult = el => pool.find(c => c.element === el && c.form === 'ADULT');
const unit = (c, hp, maxHp = 1000) => ({ id: c.id, name: c.name, thumbnail: '', element: c.element, hp, maxHp, attack: 100, energy: 10, cd: 1 });

// 1) 判定函式：只認伺服端版本
assert.equal(F.orbHasActed(undefined), false); assert.equal(F.orbHasActed(0), false); assert.equal(F.orbHasActed(NaN), false); assert.equal(F.orbHasActed(-1), false);
assert.equal(F.orbHasActed(1), true); assert.equal(F.orbHasActed(37), true);

// 2) 親友戰局：開局版本 0＝未出手；伺服器接受一手連珠後版本 1＝已出手；已出手後認輸記一敗
const board = M.generateBoard(M.seededRng(5), 7, 7, true), magic = M.emptyMagic(board);
const el = board[0][0]; board[0][1] = el; board[0][2] = el; magic[0][0] = magic[0][1] = magic[0][2] = 0;
const foes = E.ELEMENTS.map(e => ({ ...unit(adult(e), 5000, 5000), attackEnergy: 0 }));
const team = E.ELEMENTS.map(e => unit(adult(e), 800));
const comeback = C.initialComeback(3, { wins: 3, losses: 0 });
const input = { board, magic, path: [], team, foes, mode: 'hard45', wins: 3, target: 0, seed: 11, move: 0, chosen: {}, rule: 'all-attack', attackBoost: 1, comeback };
const profile = { ...campaign.newCampaign(3), comebackRecord: { wins: 3, losses: 0 } };
const t0 = { kind: 'battle', id: 'leave-guest', version: 0, seed: 11, input, profile };
assert.equal(F.orbHasActed(t0.version), false, '開局未出手');
// 未出手離開：前端不送認輸（不呼叫伺服器），簽章進度的戰敗紀錄維持原樣
assert.deepEqual(t0.profile.comebackRecord, { wins: 3, losses: 0 });
const moved = guest.resolveGuestOrb(t0, guest.guestOrbInput(t0, { ...input, path: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }] }));
const t1 = guest.openGuestOrb(moved.guestBattleToken);
assert.equal(moved.guestVersion, 1); assert.equal(F.orbHasActed(moved.guestVersion), true, '伺服器接受一手後＝已出手');
assert.equal(moved.outcome, null, '一手後戰局仍進行中');
{
  const lost = guest.resolveGuestOrb(t1, guest.guestOrbInput(t1, { ...t1.input, action: 'forfeit' }));
  assert.equal(lost.outcome, 'lose');
  assert.deepEqual(guest.openGuestOrb(lost.guestBattleToken).profile.comebackRecord, C.nextComebackRecord(3, t1.profile.comebackRecord, 'lose'), '出手後認輸／重選／我的卡片：記一敗');
}
console.log('PASS guest leave rule: version 0 = not acted (no forfeit sent, record unchanged); after 1 accepted move = acted, forfeit records loss');

// 3) 前端接線（靜態）：三個入口共用同一確認框；出手前走放開戰局（onRepick → leave → RELEASE），出手後走認輸
const src = fs.readFileSync(__dirname + '/../components/battlefield/Match3Board.tsx', 'utf8');
assert.match(src, /const actedNow = \(\) => orbHasActed\(init\.sharedBattleToken \? sharedVersion\.current : guestState\.current\.version\)/, '已出手只看伺服端版本');
assert.match(src, /data-testid="match3-forfeit"[^>]*onClick=\{\(\) => openLeaveAsk\('forfeit'\)\}/, '認輸開同一個確認框');
assert.match(src, /data-testid="match3-forfeit-repick"[^>]*onClick=\{\(\) => openLeaveAsk\('repick'\)\}/, '重選開同一個確認框');
assert.match(src, /data-testid="open-picker"[^>]*onClick=\{forfeitReady && over === null \? \(\) => openLeaveAsk\('repick'\) : onRepick\}/, '我的卡片（戰鬥中）開同一個確認框，與重選相同');
assert.match(src, /if \(!actedNow\(\) && onRepick\) \{ setForfeitAsk\(null\); onRepick\(\); return; \}/, '出手前確認：不送認輸，放開戰局');
assert.match(src, /leaveActed \? '將記一敗' : '尚未出手，不記敗'/, '確認框文字');
assert.match(src, /if \(kind === 'repick'\) onRepick\?\.\(\);/, '出手後重選／我的卡片：認輸記敗後回選卡');
console.log('PASS client wiring: 我的卡片/重選/認輸 share one confirm; before acting → release (no forfeit), after acting → forfeit path');

// 4) 共同卡庫伺服端把關：RELEASE 在已出手且未分勝負時記一敗；未出手、已分勝負（認輸後的放開）、非本寶珠戰都不記
(async () => {
  const repo = require('../lib/beast-game/cultivation-repository.ts');
  const games = require('../lib/beast-game/cultivation-games.ts');
  let snapshot;
  repo.cultivationRepository = () => ({ read: async () => structuredClone(snapshot), compareAndSwap: async (o, rev, next) => { if (snapshot.revision !== rev) return false; snapshot = structuredClone(next); snapshot.revision = String(Number(rev) + 1); return true; } });
  const base = (version, runInput = input, id = 'orb:lv') => ({ revision: '0', state: { cards: [], protectedIds: [] }, pendingBattle: id, receipts: [], orbComeback: { wins: 3, losses: 0 }, orbRun: { id: 'orb:lv', version, seed: 11, input: runInput } });
  snapshot = base(0); await games.releaseCultivationBattle('o', 'orb:lv');
  assert.equal(snapshot.pendingBattle, null); assert.deepEqual(snapshot.orbComeback, { wins: 3, losses: 0 }, '未出手放開：不記敗');
  snapshot = base(2); await games.releaseCultivationBattle('o', 'orb:lv');
  assert.equal(snapshot.pendingBattle, null); assert.deepEqual(snapshot.orbComeback, C.nextComebackRecord(3, { wins: 3, losses: 0 }, 'lose'), '已出手直接放開（繞過認輸）：伺服端照樣記一敗');
  assert(snapshot.creditedIds.includes('closed:orb:lv'));
  snapshot = base(3, { ...input, team: team.map(u => ({ ...u, hp: 0 })) }); snapshot.orbComeback = C.nextComebackRecord(3, { wins: 3, losses: 0 }, 'lose');
  const afterForfeit = structuredClone(snapshot.orbComeback); await games.releaseCultivationBattle('o', 'orb:lv');
  assert.deepEqual(snapshot.orbComeback, afterForfeit, '認輸後再放開：不重複記敗');
  snapshot = base(2, { ...input, comeback: undefined }); await games.releaseCultivationBattle('o', 'orb:lv');
  assert.deepEqual(snapshot.orbComeback, { wins: 3, losses: 0 }, '本局無挑戰紀錄時與認輸相同、不寫紀錄');
  snapshot = base(2, input, 'card:other'); await games.releaseCultivationBattle('o', 'card:other');
  assert.deepEqual(snapshot.orbComeback, { wins: 3, losses: 0 }, '卡牌戰等其他戰局放開：不受影響');
  console.log('PASS shared release guard: acted+ongoing → loss; not acted / already lost / no comeback / other battle → unchanged');
})().catch(e => { console.error(e); process.exitCode = 1; });
