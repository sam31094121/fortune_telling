// 寶石捷連線：重新整理重開、共同卡庫備援隊伍、壞憑據恢復。不改戰鬥數值。
const assert = require('node:assert/strict');
require('./helpers/server-only-runtime.cjs');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const Module = require('node:module');
const resolve = Module._resolveFilename;
Module._resolveFilename = function (name, ...rest) {
  return resolve.call(this, name.startsWith('@/') ? path.join(__dirname, '..', name.slice(2)) : name, ...rest);
};
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, resolveJsonModule: true },
}).outputText, f);

process.env.BEAST_BATTLE_SECRET ||= 'orb-guest-recover-test-secret';

const C = require('../lib/beast-game/match3/hard-campaign.ts');
const guest = require('../lib/beast-game/guest-orb.ts');
const src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

function veteranSharedProfile() {
  const heroId = 'beast_g_baihu';
  const adults = C.campaignAdultIds().slice(0, 4);
  const teamIds = [heroId, ...adults];
  return {
    ...C.chooseCampaignHero(C.newCampaign(0), heroId),
    teamIds,
    shared: {
      availableIds: teamIds,
      cards: adults.map((cardId, i) => ({ id: 'copy-' + i, cardId, name: cardId, bonus: '0', orbAttack: '10' })),
      stats: {},
      selectedEntries: [],
    },
  };
}

function guestHeroProfile() {
  return {
    ...C.chooseCampaignHero(C.newCampaign(0), 'beast_g_baihu'),
    teamIds: ['beast_g_baihu', 'beast_y01', 'beast_y02', 'beast_y03', 'beast_y04'],
  };
}

// 1) 老玩家共同卡庫成獸隊伍：剝掉 shared 後會被誤判，修後必須能開出 49 顆盤。
{
  const profile = veteranSharedProfile();
  assert.equal(C.validateCampaignTeam(profile, profile.teamIds), true, 'shared team is locally valid');
  const opened = guest.beginGuestOrb(profile, 17);
  assert.equal(opened.initial.board.length, 7);
  assert.equal(opened.initial.board[0].length, 7);
  assert.deepEqual(opened.initial.team.map(u => u.id), profile.teamIds);
  assert.equal(opened.initial.board.flat().length, 49);
  const again = guest.beginGuestOrb({ ...opened.profile, shared: profile.shared, teamIds: profile.teamIds }, 18);
  assert.equal(again.initial.board.flat().length, 49, 'refresh restart with signed profile + shared still opens 49 orbs');
}

// 2) 親友正常開戰後，用回傳簽章進度重開（模擬重新整理）。
{
  const first = guest.beginGuestOrb(guestHeroProfile(), 21);
  const refreshed = guest.beginGuestOrb(first.profile, 22);
  assert.equal(refreshed.initial.board.flat().length, 49);
  assert.deepEqual(refreshed.initial.team.map(u => u.id), first.initial.team.map(u => u.id));
}

// 3) 壞掉的 guestProof 不得把可讀存檔卡死；竄改勝場仍要被收據核對擋下。
{
  const good = guestHeroProfile();
  const recovered = guest.beginGuestOrb({ ...good, guestProof: 'tampered.sig' }, 3);
  assert.equal(recovered.initial.board.flat().length, 49);
  assert.throws(() => guest.beginGuestOrb({ ...good, rewards: [{ matchId: 'fake', cardId: C.campaignAdultIds()[0], win: 1 }], receipts: [], guestProof: 'tampered.sig' }, 3));
}

// 4) 無效隊伍仍拒絕，但不得改寫呼叫端進度物件。
{
  const bad = { ...guestHeroProfile(), teamIds: ['beast_g_baihu', 'beast_g_baihu'] };
  const before = JSON.stringify(bad);
  assert.throws(() => guest.beginGuestOrb(bad, 4));
  assert.equal(JSON.stringify(bad), before);
}

// 5) 本機備援寫回必須保留 shared／隊伍，且不得減少勝場、不得動收藏鍵。
{
  const self = new Map();
  const guestStore = new Map();
  const localStorage = { getItem: k => self.get(k) ?? null, setItem: (k, v) => self.set(k, String(v)), removeItem: k => self.delete(k) };
  const sessionStorage = { getItem: k => guestStore.get(k) ?? null, setItem: (k, v) => guestStore.set(k, String(v)), removeItem: k => guestStore.delete(k) };
  global.window = { localStorage, sessionStorage, dispatchEvent: () => {} };
  const S = require('../lib/beast-game/match3/hard-campaign-store.ts');
  const veteran = veteranSharedProfile();
  self.set('match3-hard-campaign-self-v1', JSON.stringify(veteran));
  self.set('tdh_beast_collection_v1', JSON.stringify({ cards: [{ id: 'keep-recover', cardId: 'beast_a01' }], history: [], sharedCultivation: true }));
  const collectionBefore = self.get('tdh_beast_collection_v1');
  const opened = guest.beginGuestOrb(veteran, 9);
  S.saveSelfLocalOrbProfile(opened.profile);
  const saved = JSON.parse(self.get('match3-hard-campaign-self-v1'));
  assert.equal(saved.wins, 0);
  assert.deepEqual(saved.teamIds, veteran.teamIds);
  assert.ok(saved.shared && saved.shared.availableIds.includes('beast_a01'));
  assert.equal(saved.guestProof, undefined);
  assert.equal(self.get('tdh_beast_collection_v1'), collectionBefore);
  const reread = S.readCampaign('self');
  assert.equal(reread.ok, true, reread.error);
  const restarted = guest.beginGuestOrb(reread.profile, 10);
  assert.equal(restarted.initial.board.flat().length, 49);
}

// 6) 畫面：錯誤鈕有中文、重整提示在開戰失敗時清掉、重試有上限。
{
  const board = src('components/battlefield/Match3Board.tsx');
  const entry = src('components/battlefield/HardCampaignEntry.tsx');
  const route = src('app/api/beast-game/orb-guest/route.ts');
  assert.match(board, /重新開戰/);
  assert.match(board, /返回選卡/);
  assert.match(board, /initRetry\.current >= 2/);
  assert.match(entry, /onInitError=\{\(\) => setResumeNotice\(''\)\}/);
  assert.match(route, /暫時無法確認親友戰局，請返回選卡重試。/);
}

console.log('PASS orb-guest recover: shared veteran team, refresh restart, stale proof, invalid team, local fallback keeps progress');
