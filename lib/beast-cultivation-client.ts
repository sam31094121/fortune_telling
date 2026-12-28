'use client';
import type { cultivationView } from './beast-game/cultivation-view';
export type SharedCultivationView=ReturnType<typeof cultivationView>;
const KEY='tdh_beast_wallet_v1',CACHE='tdh_beast_shared_view_v1',COLLECTION='tdh_beast_collection_v1',CACHE_OWNER='tdh_beast_shared_view_owner_v1';
import { recoverWalletKey, mirrorWalletKey } from './beast-wallet-recovery';
import { orbProfileForImport, LEGACY_PROGRESS_SELF_KEY } from './beast-game/match3/campaign-safety';
import { backupLocal } from './beast-local-backup';
export const SHARED_UPDATED='tdh-beast-shared-updated';
export const WALLET_LOST_MESSAGE='找不到這支手機的卡庫識別碼（可能被清除了）。請到「存檔備份」輸入識別碼還原；沒有識別碼才選「改用全新卡庫」。';
export function sharedWalletHeaders():Record<string,string> {
  if(typeof window==='undefined')return {};
  const key=window.localStorage.getItem(KEY);return key?{'x-beast-wallet':key}:{};
}
/** 共同卡庫已接通才走伺服器帳本；只有錢包、IMPORT 尚未成功時仍用本機原存檔。 */
export function selfSharedLibraryReady():boolean {
  if(typeof window==='undefined')return false;
  try{
    const old=JSON.parse(window.localStorage.getItem(COLLECTION)??'{}');
    return old?.sharedCultivation===true&&!!window.localStorage.getItem(KEY);
  }catch{return false;}
}
/** 共同卡庫暫時讀寫失敗：不可清掉或覆蓋原存檔，寶珠戰「我自己」改走本機進度。 */
export function isSharedLibraryUnavailable(message:string):boolean {
  return /共同卡庫尚未保存|共同卡庫暫時無法讀取|共同卡庫服務尚未就緒|共同卡庫暫時無法取得|共同卡庫識別無效|共同卡庫回應不完整|找不到這支手機的卡庫識別碼|連線或保存尚未確認|卡庫保存尚未完成|暫時無法讀取共同卡庫|卡庫識別尚未保存/.test(message);
}
/** 先從 localStorage、cookie、IndexedDB 找回識別碼；三處都沒有、而且這個瀏覽器本來就接過共同卡庫，就停下來請客戶還原，不偷偷建一個空卡庫。 */
async function capability() {
  const found=await recoverWalletKey();
  if(found.key){window.localStorage.setItem(KEY,found.key);return;}
  const old=JSON.parse(window.localStorage.getItem(COLLECTION)??'{}');
  if(old.sharedCultivation)throw new Error(WALLET_LOST_MESSAGE);
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  const key=Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
  window.localStorage.setItem(KEY,key);
  if(window.localStorage.getItem(KEY)!==key)throw new Error('卡庫識別尚未保存，請重試。');
  await mirrorWalletKey(key);
}
/** 客戶輸入識別碼還原：寫回所有存放區，並讓下一次同步重新讀伺服器的卡庫。 */
export async function restoreWalletKey(key:string) {
  await mirrorWalletKey(key);
  window.localStorage.removeItem(CACHE);
}
/** 找不回識別碼、客戶決定改用全新卡庫：清掉「已接共同卡庫」的標記，下次同步會用本機資料重新建立。 */
export function startFreshWallet() {
  const old=JSON.parse(window.localStorage.getItem(COLLECTION)??'{"cards":[],"history":[]}');
  delete old.sharedCultivation;
  window.localStorage.removeItem(KEY);window.localStorage.removeItem(CACHE);
  window.localStorage.setItem(COLLECTION,JSON.stringify(old));
}
/** 快取屬於哪支錢包：只存簡短雜湊（FNV-1a），不重複存識別碼本身。 */
function walletTag():string|null {
  const key=window.localStorage.getItem(KEY);if(!key)return null;
  let h=0x811c9dc5;for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}
  return h.toString(16);
}
/** 快取與目前錢包對不上（換過錢包、或舊版沒記錄）就當沒有快取，改讀伺服器；伺服器永遠是準的。 */
export function readSharedCultivation():SharedCultivationView|null {
  try{
    const tag=walletTag();
    if(tag===null||window.localStorage.getItem(CACHE_OWNER)!==tag)return null;
    return JSON.parse(window.localStorage.getItem(CACHE)??'null');
  }catch{return null;}
}
function saveView(view:SharedCultivationView) {
  if(!view||!Array.isArray(view.cards)||!Array.isArray(view.collectionCards))throw new Error('共同卡庫回應不完整。');
  const cached=readSharedCultivation();
  if(cached&&BigInt(cached.revision)>BigInt(view.revision))return cached;
  const oldRaw=window.localStorage.getItem(COLLECTION);
  const old=JSON.parse(oldRaw??'{"cards":[],"history":[]}');
  const previous=new Map<string,{at?:string;source?:string}>(old.cards.map((c:{id:string})=>[c.id,c]));
  const cards=view.collectionCards.map(c=>({...c,at:previous.get(c.id)?.at??c.at,source:previous.get(c.id)?.source??c.source}));
  // 同步不讓本機變少：伺服器沒有的碎片／首戰禮保留本機值（下一次同步由伺服器一次性補存），已解鎖成長卡取聯集。
  const next={...old,cards,granted:[...new Set([...(Array.isArray(old.granted)?old.granted:[]),...(view.granted??[])])],shards:view.shards??old.shards,starterPack:view.starterPack??old.starterPack,sharedCultivation:true};
  // 覆蓋前備份：本機有伺服器沒有的卡、碎片變少、或首戰禮紀錄會消失時，先存時間戳記備份；備份失敗就不覆蓋。
  const ids=new Set(cards.map((c:{id:string})=>c.id));
  if(oldRaw!==null&&(old.cards.some((c:{id:string})=>!ids.has(c.id))||(old.shards&&(!next.shards||next.shards.shards<old.shards.shards||next.shards.totalEarned<old.shards.totalEarned))||(old.starterPack&&!next.starterPack)))backupLocal('collection',oldRaw);
  window.localStorage.setItem(CACHE,JSON.stringify(view));
  const tag=walletTag();if(tag!==null)window.localStorage.setItem(CACHE_OWNER,tag);
  window.localStorage.setItem(COLLECTION,JSON.stringify(next));
  window.dispatchEvent(new Event('tdh-beast-collection-updated'));window.dispatchEvent(new Event(SHARED_UPDATED));
  return view;
}
export async function sharedRequest(body?:Record<string,unknown>) {
  try {
  const response=await fetch('/api/beast-game/cultivation',{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...sharedWalletHeaders()},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});
  const result=await response.json();if(!response.ok||!result.ok)throw Object.assign(new Error(result.error??'共同卡庫暫時無法取得。'),result.code?{code:result.code,serverWins:result.serverWins}:{});
  if(result.view)result.view=saveView(result.view);
  return result;
  }catch(error){if(error instanceof Error&&/[\u3400-\u9fff]/.test(error.message))throw error;throw new Error('連線或保存尚未確認，請重試同一次操作。');}
}
let synchronizing:Promise<SharedCultivationView>|null=null;
/** Share same-page reads (including StrictMode mounts), while other tabs still use the lock. */
export function syncSharedCultivation(options?:{waitForSave?:boolean}):Promise<SharedCultivationView> {
  if(synchronizing)return synchronizing;
  const pending=syncSharedCultivationOnce(options).finally(()=>{if(synchronizing===pending)synchronizing=null;});
  synchronizing=pending;return pending;
}
/** Hold the same cross-tab lock as both local game ledgers during migration/cache updates. */
async function syncSharedCultivationOnce(options?:{waitForSave?:boolean}):Promise<SharedCultivationView> {
  if(!navigator.locks)throw new Error('請使用支援安全保存的瀏覽器。');
  return navigator.locks.request('tdh-beast-collection',options?.waitForSave?{signal:AbortSignal.timeout(20000)}:{ifAvailable:true},async lock=>{
    if(!lock)throw new Error('另一分頁正在戰鬥或保存，請先完成再重試。');
    // 識別碼就在本機時不等任何非同步（維持「進鎖後立刻送出請求」），只在背景補存備份；不在才去 cookie／IndexedDB 找或建立。
    const present=window.localStorage.getItem(KEY);
    if(present)void mirrorWalletKey(present);else await capability();
    const old=JSON.parse(window.localStorage.getItem(COLLECTION)??'{"cards":[],"history":[]}');
    const growth={modules:JSON.parse(window.localStorage.getItem('tdh_growth_completed_modules_v1')??'[]'),checkIns:JSON.parse(window.localStorage.getItem('tdh_growth_checkin_history_v4')??'{}')};
    if(old.pending&&!old.sharedCultivation)throw new Error('請先結算原戰鬥，再接通共同卡庫。');
    if(!old.sharedCultivation) {
      const result=await sharedRequest({type:'IMPORT',collection:old,growth,orbProfile:orbProfileForImport(window.localStorage.getItem('match3-hard-campaign-self-v1'),window.localStorage.getItem(LEGACY_PROGRESS_SELF_KEY))});
      return result.view;
    }
    const result=await sharedRequest({type:'LOCAL_GRANTS',collection:old,growth});return result.view;
  }).catch(error=>{if(error instanceof Error&&/[\u3400-\u9fff]/.test(error.message))throw error;throw new Error('卡庫保存尚未完成，請稍後重試。');});
}
export async function refreshSharedCultivation() {return (await sharedRequest()).view as SharedCultivationView;}
