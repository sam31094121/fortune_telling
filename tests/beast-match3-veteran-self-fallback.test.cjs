// 老玩家手機：舊雲端標記仍在、雲端不可用時，「我自己」必須能用本機原存檔進場，且不得清掉／覆蓋原收藏。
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
assert.match(src('components/battlefield/Match3Board.tsx'), /isSharedLibraryUnavailable\(message\)/);
assert.match(src('components/battlefield/Match3Board.tsx'), /selfShared = false/);
assert.match(src('lib/beast-game/match3/hard-campaign-store.ts'), /backupSelfBeforeLocalWrite/);
assert.match(src('lib/beast-cultivation-client.ts'), /共同卡庫識別無效/);
assert.match(src('lib/beast-cultivation-client.ts'), /找不到這支手機的卡庫識別碼/);

const C = require('../lib/beast-game/match3/hard-campaign.ts');
const selfKey = 'match3-hard-campaign-self-v1';
const walletKey = 'tdh_beast_wallet_v1';
const collectionKey = 'tdh_beast_collection_v1';

function makeCampaign(wins, heroId) {
  const rewards = [];
  const receipts = [];
  for (let i = 0; i < wins; i++) {
    const reward = { matchId: 'old-' + i, cardId: C.campaignAdultIds()[i], win: i + 1 };
    rewards.push(reward); receipts.push(reward);
  }
  return { ...C.newCampaign(wins), heroId, teamIds: heroId ? [heroId] : [], rewards, receipts, heroChoiceUsed: !!heroId && wins >= 8 };
}

function setupWorld({ wallet, collection, campaign }) {
  const self = new Map();
  const guest = new Map();
  if (wallet !== undefined) self.set(walletKey, wallet);
  if (collection) self.set(collectionKey, JSON.stringify(collection));
  if (campaign) self.set(selfKey, JSON.stringify(campaign));
  const localStorage = { getItem: k => self.get(k) ?? null, setItem: (k, v) => self.set(k, String(v)), removeItem: k => self.delete(k) };
  const sessionStorage = { getItem: k => guest.get(k) ?? null, setItem: (k, v) => guest.set(k, String(v)), removeItem: k => guest.delete(k) };
  global.window = { localStorage, sessionStorage, dispatchEvent: () => {} };
  Object.defineProperty(global, 'navigator', { configurable: true, value: { locks: { request: async (_key, fn) => fn() } } });
  global.fetch = async () => ({ ok: false, json: async () => ({ ok: false, error: '共同卡庫暫時無法讀取，未扣材料。' }) });
  return { self, guest };
}

(async () => {
  const S = require('../lib/beast-game/match3/hard-campaign-store.ts');
  const client = require('../lib/beast-cultivation-client.ts');

  // 1) 有 sharedCultivation + 錢包 + 已選白虎 + 舊勝場與舊收藏
  {
    const campaign = makeCampaign(3, 'beast_g_baihu');
    const collection = { cards: [{ id: 'keep-veteran', cardId: 'beast_a01' }], history: [], sharedCultivation: true };
    const { self, guest } = setupWorld({ wallet: 'a'.repeat(64), collection, campaign });
    assert.equal(client.selfSharedLibraryReady(), true);
    const collectionBefore = self.get(collectionKey);
    const campaignBefore = self.get(selfKey);
    const team = await S.saveCampaignTeam('self', ['beast_g_baihu']);
    assert.equal(team.ok, true, 'veteran team save falls back locally when cloud read fails');
    assert.equal(S.readCampaign('self').profile.wins, 3, 'wins stay');
    assert.equal(S.readCampaign('self').profile.heroId, 'beast_g_baihu');
    assert.equal(self.get(collectionKey), collectionBefore, 'collection is not overwritten');
    const win = await S.settleWin('self', 'veteran-win', 3);
    assert.equal(win.saved, true, 'veteran win settles locally when cloud is unavailable');
    assert.equal(S.readCampaign('self').profile.wins, 4);
    assert.equal(self.get(collectionKey), collectionBefore);
    assert.equal(S.readCampaign('guest').profile.wins, 0, 'guest slot untouched');
    assert.ok(self.get(selfKey));
    assert.notEqual(self.get(selfKey), null);
    assert.equal(JSON.parse(campaignBefore).wins, 3);
    const backups = JSON.parse(self.get('tdh_local_backups_v1') || '[]');
    assert.ok(Array.isArray(backups) && backups.length > 0, 'cloud fallback must write a local backup list');
    assert.ok(backups.some(item => item && item.kind === 'orb-campaign-self' && item.raw === campaignBefore), 'backup keeps the original self campaign raw');
  }

  // 2) 有標記未選主角：仍可本機選角／存隊
  {
    const campaign = makeCampaign(0, null);
    const collection = { cards: [{ id: 'keep-no-hero', cardId: 'beast_a02' }], history: [], sharedCultivation: true };
    const { self } = setupWorld({ wallet: 'b'.repeat(64), collection, campaign });
    const collectionBefore = self.get(collectionKey);
    assert.equal((await S.selectCampaignHero('self', 'beast_g_baihu')).ok, true);
    const team = await S.saveCampaignTeam('self', ['beast_g_baihu']);
    assert.equal(team.ok, true, 'no-hero veteran can save team locally after cloud failure');
    assert.equal(S.readCampaign('self').profile.heroId, 'beast_g_baihu');
    assert.equal(self.get(collectionKey), collectionBefore);
  }

  // 3) 有標記但錢包遺失：讀本機原存檔，不清空
  {
    const campaign = makeCampaign(2, 'beast_g_qinglong');
    const collection = { cards: [{ id: 'keep-wallet-lost', cardId: 'beast_a03' }], history: [], sharedCultivation: true };
    const { self } = setupWorld({ collection, campaign });
    assert.equal(client.selfSharedLibraryReady(), false, 'missing wallet is not treated as cloud-ready');
    const before = self.get(selfKey);
    const collectionBefore = self.get(collectionKey);
    const team = await S.saveCampaignTeam('self', ['beast_g_qinglong']);
    assert.equal(team.ok, true);
    assert.equal(S.readCampaign('self').profile.wins, 2);
    assert.equal(self.get(selfKey) !== null, true);
    assert.equal(JSON.parse(before).heroId, 'beast_g_qinglong');
    assert.equal(self.get(collectionKey), collectionBefore);
    assert.equal(client.isSharedLibraryUnavailable(client.WALLET_LOST_MESSAGE), true);
  }

  // 4) 錢包格式異常：識別無效要走備援
  {
    const campaign = makeCampaign(1, 'beast_g_baihu');
    const collection = { cards: [{ id: 'keep-bad-wallet', cardId: 'beast_a04' }], history: [], sharedCultivation: true };
    const { self } = setupWorld({ wallet: 'NOT-A-VALID-WALLET', collection, campaign });
    global.fetch = async () => ({ ok: false, json: async () => ({ ok: false, error: '共同卡庫識別無效，請保留原存檔。' }) });
    const collectionBefore = self.get(collectionKey);
    const team = await S.saveCampaignTeam('self', ['beast_g_baihu']);
    assert.equal(team.ok, true, 'invalid wallet falls back to local team save');
    const win = await S.settleWin('self', 'bad-wallet-win', 1);
    assert.equal(win.saved, true);
    assert.equal(S.readCampaign('self').profile.wins, 2);
    assert.equal(self.get(collectionKey), collectionBefore);
    assert.equal(client.isSharedLibraryUnavailable('共同卡庫識別無效，請保留原存檔。'), true);
  }

  console.log('PASS veteran self fallback: shared flag + cloud 400, no hero, missing wallet, invalid wallet all keep local save');
})().catch(error => { console.error(error); process.exitCode = 1; });
