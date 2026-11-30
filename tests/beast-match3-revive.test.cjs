// 敗部復活（全滅復活）：伺服端權威、次數上限、簽章保護、續戰保存、法寶復活功能。
process.env.BEAST_BATTLE_SECRET ||= 'revive-test-only-secret';
const assert = require('node:assert/strict');
const guest = require('./guest-orb-fixture.cjs');
const R = require('../lib/beast-game/match3/revive.ts');
const T = require('../lib/beast-game/match3/treasures.ts');
const M = require('../lib/beast-game/match3/index.ts');
const E = require('../lib/beast-game/elements.ts');
const { orbOutcome } = require('../lib/beast-game/match3/battle-outcome.ts');
const pool = require('../lib/beast-game/registry.ts').playableCards();

const adult = el => pool.find(c => c.element === el && c.form === 'ADULT');
const unit = (c, hp = 0, maxHp = 1000) => ({ id: c.id, name: c.name, thumbnail: '', element: c.element, hp, maxHp, attack: 100, energy: 10, cd: 1 });
const board = M.generateBoard(M.seededRng(3), 8, 7, true), magic = M.emptyMagic(board);
const foes = E.ELEMENTS.map(el => ({ ...unit(adult(el), 5000, 5000), attackEnergy: 75, skillRuntime: { shield: 40 } }));
const team = E.ELEMENTS.map(el => unit(adult(el), 0));
const base = { board, magic, path: [], team, foes, mode: 'hard45', wins: 0, target: 0, seed: 9, move: 3, chosen: {}, rule: 'all-attack', attackBoost: 1 };

// 1) 全滅＋有次數 → 復活、勝負 null、次數 +1
assert.equal(orbOutcome(base.team, base.foes), 'lose');
const a = R.applyRevive(base);
assert(a.event, '全滅且有次數必須復活');
assert.equal(orbOutcome(a.next.team, a.next.foes), null, '復活後戰鬥繼續');
assert.deepEqual(a.next.revive, { version: 1, used: 1 });
assert.equal(a.event.left, R.REVIVE_CAP - 1);
assert(a.next.team.every(u => u.hp > 0 && u.hp <= u.maxHp));
// 2) 第二次 → used 2；第三次（次數用完）→ 不復活、照原規則判輸
const downAgain = { ...a.next, team: a.next.team.map(u => ({ ...u, hp: 0 })) };
const b = R.applyRevive(downAgain);
assert.equal(b.next.revive.used, 2); assert.equal(b.event.left, 0);
const c = R.applyRevive({ ...b.next, team: b.next.team.map(u => ({ ...u, hp: 0 })) });
assert.equal(c.event, null, '次數用完不得再復活');
assert.equal(orbOutcome(c.next.team, c.next.foes), 'lose', '次數用完才判輸');
assert.equal(R.REVIVE_CAP, 2, '上限 2 次（法寶不能增加次數）');
// 3) 不是困難模式、雙方同時全滅、仍有存活者 → 不觸發
assert.equal(R.applyRevive({ ...base, mode: 'hard45b' }).event, null);
assert.equal(R.applyRevive({ ...base, foes: foes.map(f => ({ ...f, hp: 0 })) }).event, null, '雙方同時全滅不硬判，也不復活');
assert.equal(R.applyRevive({ ...base, team: team.map((u, i) => ({ ...u, hp: i ? 0 : 1 })) }).event, null);
// 4) 竄改/異常計數 → 拒絕
for (const bad of [{ version: 1, used: -1 }, { version: 1, used: 3 }, { version: 1, used: 1.5 }, { version: 2, used: 0 }, null, 'x'])
  assert.throws(() => R.applyRevive({ ...base, revive: bad }), /復活紀錄不完整/);
assert.equal(R.reviveLeft(undefined), 2, '舊戰局沒有計數：視為尚未使用');

// 5) 25 件法寶：每件一組 (功能, 元素)，回血 30–50%，延遲 850–1950ms
const rows = [];
for (const el of E.ELEMENTS) for (let v = 0; v < 5; v++) rows.push(R.weaponReviveSpec(el, v));
assert.equal(rows.length, 25);
assert.equal(new Set(rows.map(r => r.weapon)).size, 25, '25 件法寶名稱不重複');
assert.equal(new Set(rows.map(r => r.role + ':' + r.element)).size, 25, '每件法寶的（功能, 元素調校）組合不重複');
assert(rows.every(r => r.hpPercent >= 30 && r.hpPercent <= 50 && r.delayMs >= 850 && r.delayMs <= 1950));
// 6) 各功能實際效果（隊伍順序綁定法寶：五種元素各第 1 件）
const spec = Object.fromEntries(a.event.members.map(m => [m.role, m]));
const wantRoles = E.ELEMENTS.map(el => R.weaponReviveSpec(el, 0).role);
assert.deepEqual(a.event.members.map(m => m.role), wantRoles);
for (const m of a.event.members) {
  const u = a.next.team.find(x => x.id === m.id);
  assert.equal(u.hp, Math.max(1, Math.min(1000, Math.floor(1000 * (m.hpPercent + m.shieldBonusPercent) / 100))));
}
if (spec.volley) assert.equal(a.next.team.find(u => u.id === spec.volley.id).energy, 100, '連鎖型：能量充滿');
if (spec.guard) assert.equal(a.next.treasureGuard, 0.5, '護盾型：下次反擊減傷');
if (spec.burst) assert.equal(a.next.attackBoost, 1.5, '爆發型：下次寶珠攻擊 ×1.5');
if (spec.drain) assert(a.next.foes.every(f => f.attackEnergy === 50), '斷勢型：敵方蓄力 −25，只套用一次');
if (spec.pierce) assert(a.next.foes.every(f => f.skillRuntime.shield === 20), '迅捷破陣型：敵方技能護盾 −50%');
// 敵方生命／攻擊／上限不變
assert.deepEqual(a.next.foes.map(f => [f.hp, f.maxHp, f.attack]), foes.map(f => [f.hp, f.maxHp, f.attack]));
// 護盾型讀盤面即時盾牌數：17、25、56 枚（盤面最多 56 格）都照算，以生命上限為界
const earthTeam = [unit(adult('EARTH'), 0)]; // 地屬第 1 件＝鎮岳印（護盾型）
for (const shields of [0, 17, 25, 56]) {
  const mg = M.emptyMagic(board).map(r => r.slice()); let k = 0;
  for (let r = 0; r < 8; r++) for (let col = 0; col < 7; col++) if (k < shields) { mg[r][col] = 7; k++; }
  const g = R.applyRevive({ ...base, team: earthTeam, magic: mg });
  assert.equal(g.event.shields, shields);
  assert.equal(g.event.members[0].role, 'guard');
  const want = Math.min(1000, Math.floor(1000 * (R.weaponReviveSpec('EARTH', 0).hpPercent + shields) / 100));
  assert.equal(g.next.team[0].hp, want, `護盾型＋${shields} 枚盾牌`);
}
// 只復活「這一手開始時還站著」的神獸：早就倒下的維持倒下（版面回到全滅前一刻，不跳動）
const beforeTeam = team.map((u, i) => ({ ...u, hp: i === 1 ? 7 : 0 }));
const only = R.applyRevive(base, beforeTeam);
assert.deepEqual(only.next.team.map(u => u.hp > 0), [false, true, false, false, false]);
assert.deepEqual(only.event.members.map(m => m.slot), [1]);
assert.equal(orbOutcome(only.next.team, only.next.foes), null);
console.log('PASS revive pure rules: cap 2, null outcome on revive, lose after cap, tamper/odd counters rejected, 25 weapon specs, role effects, live shield count 0/17/25/56');

// 7) 親友戰局：真實一手（敵方反擊造成全滅）→ 伺服端復活；次數在簽章內；竄改被擋
(async () => {
  const campaign = require('../lib/beast-game/match3/hard-campaign.ts');
  const solo = [unit(adult('WATER'), 1)];
  const bd = board.map(r => r.slice()), mg = magic.map(r => r.slice());
  const path = [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }]; path.forEach(p => { bd[p.r][p.c] = 'WATER'; });
  const strongFoes = foes.map(f => ({ ...f, attack: 999, attackEnergy: 100, hp: 10000000, maxHp: 10000000, skillRuntime: undefined }));
  const input = { ...base, board: bd, magic: mg, team: solo, foes: strongFoes, chosen: {}, rule: 'tap-lead', wins: 0 };
  const ticket = { kind: 'battle', practice: true, id: 'revive-guest', version: 0, seed: 9, input, profile: campaign.newCampaign() };
  const req = { ...input, path };
  const r1 = guest.resolveGuestOrb(ticket, guest.guestOrbInput(ticket, req));
  // #J 瀕死驚喜：這一擊本會全滅（前提），回應改寫成停在瀕死生命 criticalHp（上限 1%、至少 1），不顯示 0。
  assert(r1.counter.team.every(u => u.hp === R.criticalHp(u.maxHp)), '本手本會全滅 → 反擊結果停在瀕死生命');
  assert(r1.revive.members.every(m => m.hpBefore === R.criticalHp(1000) && m.hpAfter > m.hpBefore), '瀕死 → 復甦');
  assert.equal(r1.revive.criticalPercent, 1);
  assert.equal(r1.outcome, null, '伺服端復活後勝負為 null');
  assert.equal(r1.revive.used, 1); assert.equal(r1.revive.left, 1);
  const t1 = guest.openGuestOrb(r1.guestBattleToken);
  assert.deepEqual(t1.input.revive, { version: 1, used: 1 }, '次數保存在簽章憑據');
  assert(t1.input.team[0].hp > 0);
  // 同一憑據重送同一手：結果相同（可重放、不會多送一次復活）
  assert.deepEqual(guest.resolveGuestOrb(ticket, guest.guestOrbInput(ticket, req)).revive, r1.revive);
  // 竄改：把簽章內的 used 改回 0 → 簽章不符
  const [payload, sig] = r1.guestBattleToken.split('.');
  const zlib = require('node:zlib');
  const body = JSON.parse(zlib.inflateRawSync(Buffer.from(payload, 'base64url')).toString());
  body.input.revive.used = 0;
  const forged = zlib.deflateRawSync(Buffer.from(JSON.stringify(body))).toString('base64url') + '.' + sig;
  assert.throws(() => guest.openGuestOrb(forged), /憑據無效/);
  // 請求內帶 revive 也無效：guestOrbInput 只取操作欄位
  assert.deepEqual(guest.guestOrbInput(t1, { ...req, revive: { version: 1, used: 0 } }).revive, { version: 1, used: 1 });
  // 再被打倒兩次：第二次復活、第三次判輸
  let tk = t1, last;
  for (let i = 0; i < 2; i++) {
    const down = { ...tk, input: { ...tk.input, team: tk.input.team.map(u => ({ ...u, hp: 1 })), foes: strongFoes, board: bd, magic: mg } };
    last = guest.resolveGuestOrb(down, guest.guestOrbInput(down, { ...down.input, path }));
    tk = guest.openGuestOrb(last.guestBattleToken);
  }
  assert.equal(last.outcome, 'lose', '第三次全滅（次數用完）判輸');
  assert.equal(tk.input.revive.used, 2);
  console.log('PASS guest: real counter wipe → server revive, signed counter, replay stable, forged counter rejected, request cannot inject, lose after cap');

  // 8) 共同卡庫：CAS 寫入保存次數，續戰（resume）讀回同一個次數
  const repo = require('../lib/beast-game/cultivation-repository.ts');
  const shared = require('../lib/beast-game/cultivation-orb.ts');
  let snapshot = { revision: '0', state: { cards: [], protectedIds: [] }, pendingBattle: 'orb:rv', receipts: [], orbRun: { id: 'orb:rv', version: 0, seed: 9, input } };
  repo.cultivationRepository = () => ({ read: async () => structuredClone(snapshot), compareAndSwap: async (o, rev, next) => { if (snapshot.revision !== rev) return false; snapshot = structuredClone(next); snapshot.revision = String(Number(rev) + 1); return true; } });
  const st = { owner: 'revive-test', id: 'orb:rv', wins: 0 };
  const s1 = await shared.resolveSharedOrbTurn(st, req, 0);
  assert.equal(s1.outcome, null); assert.equal(s1.revive.used, 1);
  assert.deepEqual(snapshot.orbRun.input.revive, { version: 1, used: 1 });
  const resumed = await shared.resumeSharedOrb(st.owner, 'orb:rv');
  assert.deepEqual(resumed.initial.revive, { version: 1, used: 1 }, '重新整理／續戰後次數不重置');
  assert.equal(resumed.outcome, null);
  assert.deepEqual(await shared.resolveSharedOrbTurn(st, req, 0), s1, '同版本重送回傳已保存結果');
  assert.equal(snapshot.orbLedger, undefined, '復活不發獎勵');
  console.log('PASS shared: CAS persists counter, resume keeps it, duplicate replay identical, no reward on revive');
})().catch(e => { console.error(e); process.exitCode = 1; });
