// #U 認輸／重選：伺服端權威、走原本戰敗結算、不給獎勵、不復活、不換盤、不能重送、不能偽造。
process.env.BEAST_BATTLE_SECRET ||= 'forfeit-test-only-secret';
const assert = require('node:assert/strict');
const guest = require('./guest-orb-fixture.cjs');
const M = require('../lib/beast-game/match3/index.ts');
const E = require('../lib/beast-game/elements.ts');
const C = require('../lib/beast-game/match3/comeback.ts');
const campaign = require('../lib/beast-game/match3/hard-campaign.ts');
const { orbOutcome } = require('../lib/beast-game/match3/battle-outcome.ts');
const pool = require('../lib/beast-game/registry.ts').playableCards();
const adult = el => pool.find(c => c.element === el && c.form === 'ADULT');
const unit = (c, hp, maxHp = 1000) => ({ id: c.id, name: c.name, thumbnail: '', element: c.element, hp, maxHp, attack: 100, energy: 10, cd: 1 });
const board = M.generateBoard(M.seededRng(5), 7, 7, true), magic = M.emptyMagic(board);
const foes = E.ELEMENTS.map(el => ({ ...unit(adult(el), 5000, 5000), attackEnergy: 0 }));
const team = E.ELEMENTS.map(el => unit(adult(el), 800));
const comeback = C.initialComeback(3, { wins: 3, losses: 0 });
const input = { board, magic, path: [], team, foes, mode: 'hard45', wins: 3, target: 0, seed: 11, move: 4, chosen: {}, rule: 'all-attack', attackBoost: 1, comeback };
const profile = { ...campaign.newCampaign(3), comebackRecord: { wins: 3, losses: 0 } };
const ticket = { kind: 'battle', id: 'forfeit-guest', version: 0, seed: 11, input, profile };

// 1) 親友戰局：認輸 → 勝負 lose、我方全員 0、敵方不變、不復活（即使還有 2 次）、不換盤、不發獎勵
const req = { ...input, action: 'forfeit', team: team.map(u => ({ ...u, hp: 999999 })) };
const r = guest.resolveGuestOrb(ticket, guest.guestOrbInput(ticket, req));
assert.equal(r.outcome, 'lose');
assert(r.team.every(u => u.hp === 0), '我方全員生命歸零（以簽章內隊伍為準，不採用請求帶來的生命）');
assert.deepEqual(r.foes, foes, '敵方不受影響');
assert.equal(r.revive, undefined, '認輸不觸發敗部復活');
assert.equal(r.bossRevive, undefined, '認輸不觸發魔王復活');
const t = guest.openGuestOrb(r.guestBattleToken);
assert.deepEqual(t.input.board, board, '認輸不換盤');
assert.equal(t.input.move, input.move, '不計步、不推進');
assert.equal(t.input.revive, undefined, '復活次數不變');
// 戰敗紀錄：與自然戰敗同一個 nextComebackRecord（losses +1、關卡不變）
assert.deepEqual(t.profile.comebackRecord, C.nextComebackRecord(3, { wins: 3, losses: 0 }, 'lose'));
assert.equal(t.profile.wins ?? 3, profile.wins ?? 3, '關卡進度不前進');
assert.deepEqual(t.profile.treasures, profile.treasures, '不發法寶');
// 2) 結束後不能再出手或再認輸（含重送同一張憑據的下一手）
assert.throws(() => guest.resolveGuestOrb(t, guest.guestOrbInput(t, { ...input, action: 'forfeit' })), /本局已結束/);
assert.throws(() => guest.resolveGuestOrb(t, guest.guestOrbInput(t, { ...input, path: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }] })), /本局已結束/);
// 3) 已經勝利（敵方全倒）的戰局不能用認輸改判
const won = { ...ticket, input: { ...input, foes: foes.map(f => ({ ...f, hp: 0 })) } };
assert.equal(orbOutcome(won.input.team, won.input.foes), 'win');
assert.throws(() => guest.resolveGuestOrb(won, guest.guestOrbInput(won, req)), /本局已結束/);
// 4) 練習局：不寫戰敗紀錄（與自然戰敗相同）
const pr = guest.resolveGuestOrb({ ...ticket, practice: true }, guest.guestOrbInput(ticket, req));
assert.deepEqual(guest.openGuestOrb(pr.guestBattleToken).profile.comebackRecord, profile.comebackRecord);
console.log('PASS guest forfeit: lose via existing path, team 0, no revive, no board reroll, no reward, loss recorded, cannot replay/overturn win');

// 5) 共同卡庫：同一筆 CAS 寫入、loss 紀錄、無獎勵、pendingBattle 仍保留（由既有「返回我的卡片」釋放）、版本重送回傳同結果
(async () => {
  const repo = require('../lib/beast-game/cultivation-repository.ts');
  const shared = require('../lib/beast-game/cultivation-orb.ts');
  let snapshot = { revision: '0', state: { cards: [], protectedIds: [] }, pendingBattle: 'orb:ff', receipts: [], orbComeback: { wins: 3, losses: 0 }, orbRun: { id: 'orb:ff', version: 0, seed: 11, input } };
  repo.cultivationRepository = () => ({ read: async () => structuredClone(snapshot), compareAndSwap: async (o, rev, next) => { if (snapshot.revision !== rev) return false; snapshot = structuredClone(next); snapshot.revision = String(Number(rev) + 1); return true; } });
  const st = { owner: 'forfeit-test', id: 'orb:ff', wins: 3 };
  const s1 = await shared.resolveSharedOrbTurn(st, { ...input, action: 'forfeit' }, 0);
  assert.equal(s1.outcome, 'lose'); assert(s1.team.every(u => u.hp === 0));
  assert.equal(snapshot.orbLedger, undefined, '認輸不發獎勵');
  assert.equal(snapshot.state.cards.length, 0);
  assert.deepEqual(snapshot.orbComeback, C.nextComebackRecord(3, { wins: 3, losses: 0 }, 'lose'), '與自然戰敗相同的戰敗紀錄');
  assert.deepEqual(snapshot.orbRun.input.board, board, '不換盤');
  assert.deepEqual(await shared.resolveSharedOrbTurn(st, { ...input, action: 'forfeit' }, 0), s1, '同版本重送回傳已保存結果');
  await assert.rejects(shared.resolveSharedOrbTurn(st, { ...input, action: 'forfeit' }, 1), /已結束/);
  console.log('PASS shared forfeit: CAS lose, loss record, no reward, no reroll, replay identical, cannot forfeit twice');
})().catch(e => { console.error(e); process.exitCode = 1; });
