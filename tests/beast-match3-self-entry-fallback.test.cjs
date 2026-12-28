// 「我自己」在共同卡庫暫時無法保存時，必須能進場，且不得清掉或覆蓋原存檔。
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
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText, f);

const src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

assert.match(src('lib/beast-game/cultivation-repository.ts'), /create failed/);
assert.match(src('lib/beast-game/cultivation-repository.ts'), /共同卡庫尚未保存，請保留原存檔。/);
assert.match(src('components/battlefield/HardCampaignEntry.tsx'), /isSharedLibraryUnavailable/);
assert.match(src('components/battlefield/HardCampaignEntry.tsx'), /readCampaign\('self'\)/);
assert.match(src('lib/beast-game/match3/hard-campaign-store.ts'), /selfSharedLibraryReady\(\)/);
assert.match(src('components/battlefield/Match3Board.tsx'), /owner==='self' && !selfShared/);

const client = require('../lib/beast-cultivation-client.ts');
assert.equal(client.isSharedLibraryUnavailable('共同卡庫尚未保存，請保留原存檔。'), true);
assert.equal(client.isSharedLibraryUnavailable('共同卡庫暫時無法讀取，未扣材料。'), true);
assert.equal(client.isSharedLibraryUnavailable('共同卡庫服務尚未就緒，未扣材料。'), true);
assert.equal(client.isSharedLibraryUnavailable('找不到這支手機的卡庫識別碼（可能被清除了）。請到「存檔備份」輸入識別碼還原；沒有識別碼才選「改用全新卡庫」。'), true);
assert.equal(client.isSharedLibraryUnavailable('共同卡庫識別無效，請保留原存檔。'), true);
assert.equal(client.isSharedLibraryUnavailable('神獸卡片戰鬥還有一場沒結算，卡片暫時保留在那一場。請先按下方按鈕回去完成結算，再回來寶珠戰。'), false);

const values = new Map();
const storage = { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, String(v)), removeItem: k => values.delete(k) };
global.window = { localStorage: storage, sessionStorage: storage, dispatchEvent: () => {} };
assert.equal(client.selfSharedLibraryReady(), false);
values.set('tdh_beast_wallet_v1', 'a'.repeat(64));
values.set('tdh_beast_collection_v1', JSON.stringify({ cards: [], history: [] }));
assert.equal(client.selfSharedLibraryReady(), false, 'wallet alone is not a saved shared library');
values.set('tdh_beast_collection_v1', JSON.stringify({ cards: [], history: [], sharedCultivation: true }));
assert.equal(client.selfSharedLibraryReady(), true);

const self = new Map(), guest = new Map();
const localStorage = { getItem: k => self.get(k) ?? null, setItem: (k, v) => self.set(k, v), removeItem: k => self.delete(k) };
const sessionStorage = { getItem: k => guest.get(k) ?? null, setItem: (k, v) => guest.set(k, v), removeItem: k => guest.delete(k) };
global.window = { localStorage, sessionStorage, dispatchEvent: () => {} };
Object.defineProperty(global, 'navigator', { configurable: true, value: { locks: { request: async (_key, fn) => fn() } } });

const C = require('../lib/beast-game/match3/hard-campaign.ts');
const S = require('../lib/beast-game/match3/hard-campaign-store.ts');
const selfKey = 'match3-hard-campaign-self-v1';
const original = { ...C.newCampaign(3), heroId: 'beast_g_baihu', teamIds: ['beast_g_baihu'], rewards: [
  { matchId: 'm0', cardId: C.campaignAdultIds()[0], win: 1 },
  { matchId: 'm1', cardId: C.campaignAdultIds()[1], win: 2 },
  { matchId: 'm2', cardId: C.campaignAdultIds()[2], win: 3 },
], receipts: [
  { matchId: 'm0', cardId: C.campaignAdultIds()[0], win: 1 },
  { matchId: 'm1', cardId: C.campaignAdultIds()[1], win: 2 },
  { matchId: 'm2', cardId: C.campaignAdultIds()[2], win: 3 },
] };
self.set(selfKey, JSON.stringify(original));
self.set('tdh_beast_wallet_v1', 'b'.repeat(64));
self.set('tdh_beast_collection_v1', JSON.stringify({ cards: [{ id: 'keep-me', cardId: 'beast_a01' }], history: [] }));

(async () => {
  const before = self.get(selfKey);
  const collectionBefore = self.get('tdh_beast_collection_v1');
  assert.equal((await S.saveCampaignTeam('self', ['beast_g_baihu'])).ok, true, 'self team save stays local when shared library is not ready');
  assert.equal(S.readCampaign('self').profile.wins, 3, 'original wins stay');
  assert.equal(S.readCampaign('self').profile.heroId, 'beast_g_baihu');
  assert.equal(self.get('tdh_beast_collection_v1'), collectionBefore, 'collection is not overwritten');

  const poorer = { ...C.newCampaign(0), heroId: 'beast_g_baihu', teamIds: ['beast_g_baihu'], guestProof: 'signed' };
  S.saveSelfLocalOrbProfile(poorer);
  assert.equal(S.readCampaign('self').profile.wins, 3, 'fallback write cannot reduce original wins');
  assert.equal(JSON.parse(self.get(selfKey)).receipts.length, 3);

  const richer = { ...S.readCampaign('self').profile, guestProof: 'signed', wins: 3 };
  S.saveSelfLocalOrbProfile(richer);
  assert.equal(self.get('tdh_beast_collection_v1'), collectionBefore);
  assert.equal(S.readCampaign('guest').profile.wins, 0, 'guest campaign is untouched');
  assert.ok(self.get(selfKey));
  assert.notEqual(self.get(selfKey), null);
  assert.equal(before.includes('"wins":3'), true);

  const repoSrc = src('lib/beast-game/cultivation-repository.ts');
  assert.match(repoSrc, /error\.code !== '23505'/);
  assert.match(repoSrc, /\[beast-cultivation\] create failed/);
  console.log('PASS self entry fallback: unavailable shared library does not block local save, original campaign/collection stay, wallet-only is not treated as shared-ready.');
})().catch(error => { console.error(error); process.exitCode = 1; });
