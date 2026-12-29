import 'server-only';
import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { initialSharedOrb } from './cultivation-orb-state';
import { playableCards } from './registry';
import { campaignCardAttack, campaignWin, chooseCampaignHero, parseCampaign, validateCampaignTeam, type HardCampaign } from './match3/hard-campaign';
import { resolveOrbTurn, type TurnInput } from './match3/resolve-turn';
import { resolveCardAttackTurn } from './match3/card-attack';
import { resolveTreasureUse, emptyTreasureBook } from './match3/treasures';
import { orbOutcome } from './match3/battle-outcome';
import { nextComebackRecord } from './match3/comeback';
import { applyBossRevive, bossReviveResponse } from './match3/boss-revive';
import { applyRevive, nearDeathResponse } from './match3/revive';
import { resolveForfeit } from './match3/forfeit';

/** Signed, tab-held guest state. No database, wallet, login or customer collection. */
export interface GuestOrbTicket { kind:'battle'; practice?:true; id:string; version:number; seed:number; input:TurnInput; profile:HardCampaign }
function mac(payload:string) {
  const key=process.env.BEAST_BATTLE_SECRET||process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.JWT_SECRET;
  if(!key)throw new Error('親友戰局驗證服務暫時無法取得。');
  return createHmac('sha256',key).update('guest-orb-v1:'+payload).digest('base64url');
}
/** Server/test harness only; never exposed as a client signing endpoint. */
export function sealGuestOrb(value:GuestOrbTicket|{kind:'profile';profile:HardCampaign}):string {
  const payload=deflateRawSync(Buffer.from(JSON.stringify(value))).toString('base64url');
  return payload+'.'+mac(payload);
}
function open(token:unknown):GuestOrbTicket|{kind:'profile';profile:HardCampaign} {
  if(typeof token!=='string'||token.length>110000)throw new Error('親友戰局憑據無效。');
  const [payload,signature,...rest]=token.split('.'),expected=Buffer.from(mac(payload)),got=Buffer.from(signature??'');
  if(rest.length||expected.length!==got.length||!timingSafeEqual(expected,got))throw new Error('親友戰局憑據無效。');
  return JSON.parse(inflateRawSync(Buffer.from(payload,'base64url'),{maxOutputLength:2000000}).toString());
}
function clean(p:HardCampaign):HardCampaign {const {guestProof,shared,ownedEntries,...rest}=p;return rest;}
function signedProfile(p:HardCampaign):HardCampaign {const profile=clean(p);return {...profile,guestProof:sealGuestOrb({kind:'profile',profile})};}
/** 共同卡庫備援會把 shared.availableIds 留在本機存檔；只拿來核對隊伍，不採信客戶端戰力。 */
function usableShared(shared:HardCampaign['shared']):shared is NonNullable<HardCampaign['shared']> {
  return !!shared&&Array.isArray(shared.availableIds)&&shared.availableIds.length<=200&&shared.availableIds.every(id=>typeof id==='string'&&id.length>0&&id.length<80);
}
function withClientTeam(p:HardCampaign,raw:HardCampaign):HardCampaign {
  const teamIds=Array.isArray(raw?.teamIds)?raw.teamIds.filter(id=>typeof id==='string'):[];
  const next:HardCampaign={...p,teamIds};
  if(usableShared(raw?.shared))next.shared=raw.shared;
  if(raw?.ownedEntries&&typeof raw.ownedEntries==='object'&&!Array.isArray(raw.ownedEntries))next.ownedEntries=raw.ownedEntries;
  return next;
}
function parseUnsignedCampaign(raw:HardCampaign):HardCampaign {
  // 先清空隊伍再 parse：parseCampaign 會用「剝掉 shared 後的名單」驗隊，老玩家成獸隊伍會被誤判無效。
  const parsed=parseCampaign(JSON.stringify({...clean(raw),teamIds:[]}));
  delete parsed.comebackRecord; // Legacy unsigned data cannot claim losses for new rescue grants.
  return withClientTeam(parsed,raw);
}
export function beginGuestOrb(raw:HardCampaign,seed:number,tweakInitial?:(initial:TurnInput)=>TurnInput) {
  if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw new Error('戰局種子無效。');
  let p:HardCampaign;
  if(raw?.guestProof){
    let proof:ReturnType<typeof open>|null=null;
    try{proof=open(raw.guestProof);}catch{proof=null;}
    if(proof&&proof.kind==='profile'){
      p=proof.profile;
      if(raw.heroId!==p.heroId)p=chooseCampaignHero(p,raw.heroId!);
      p=withClientTeam(p,raw);
    }else{
      // 密鑰輪替或殘留壞憑據：改走未簽章存檔核對（勝場／獎卡仍須收據一致），讓重整後能重開本關。
      p=parseUnsignedCampaign(raw);
    }
  }else{
    // Preserve existing tab-only legacy progress; validate its original receipt format.
    // Historical unsigned progress cannot be retroactively authenticated.
    p=parseUnsignedCampaign(raw);
  }
  if(!validateCampaignTeam(p,p.teamIds))throw new Error('請選定主角，可另選最多四位夥伴。');
  const trusted=clean(p);
  const stats=Object.fromEntries(playableCards().map(c=>[c.id,campaignCardAttack(trusted,c.id)]));
  const built=initialSharedOrb({...trusted,teamIds:p.teamIds,shared:{availableIds:p.teamIds,cards:[],stats,selectedEntries:[]}},seed,'hard45',tweakInitial ? undefined : 1);
  const initial=tweakInitial?tweakInitial(built):built; // 只有開發環境捷徑會傳入
  const saved={...trusted,teamIds:p.teamIds,treasures:initial.treasures};
  const ticket:GuestOrbTicket={kind:'battle',id:randomUUID(),version:0,seed,input:initial,profile:clean(saved)};
  return {initial,profile:signedProfile(saved),guestBattleId:ticket.id,guestBattleToken:sealGuestOrb(ticket),guestVersion:0,outcome:orbOutcome(initial.team,initial.foes)};
}
export function openGuestOrb(token:unknown):GuestOrbTicket {
  const ticket=open(token);if(ticket.kind!=='battle'||ticket.input.mode!=='hard45')throw new Error('親友戰局憑據無效。');return ticket;
}
/** The request contributes intentions only. Stats, HP, seed, progress and rewards are signed. */
export function guestOrbInput(ticket:GuestOrbTicket,request:TurnInput):TurnInput {
  const {path,target,rule,chosen,action,attackerId,linkIds,treasureElement,treasureVariant,singleCatchWidth}=request;
  return {...ticket.input,path,target,rule,chosen,action,attackerId,linkIds,treasureElement,treasureVariant,singleCatchWidth,actionId:`guest:${ticket.id}:${ticket.version}`,eventId:`guest:${ticket.id}:${ticket.version}`,seed:action?ticket.seed:(ticket.seed+ticket.input.move*2654435761)>>>0};
}
export function resolveGuestOrb(ticket:GuestOrbTicket,input:TurnInput) {
  if(orbOutcome(ticket.input.team,ticket.input.foes)!==null)throw new Error('本局已結束。');
  let response:object,next:TurnInput;
  if(input.action==='forfeit'){
    // #U 認輸：全員生命歸零，走下方同一條戰敗結算（不復活、不給獎勵）。
    const r=resolveForfeit(ticket.input);response=r;next={...ticket.input,team:r.team};
  }else if(input.action==='energy'||input.action==='link'){
    const r=resolveCardAttackTurn(input);response=r;next={...ticket.input,team:r.team,foes:r.foes};
  }else if(input.action==='treasure'){
    const r=resolveTreasureUse(input,input.treasureElement!,input.treasureVariant??0);response=r;next={...ticket.input,team:r.team,foes:r.foes,treasures:r.book,treasureGuard:r.guardScale,comeback:r.comeback,comebackText:r.comebackText};
  }else{
    const r=resolveOrbTurn(input);response=r;next={...ticket.input,board:r.res.board,magic:r.res.magic,team:r.counter.team,foes:r.counter.foes,treasures:r.treasure.book,treasureGuard:r.nextTreasureGuard,attackBoost:r.nextBoost,move:ticket.input.move+(input.path.length?1:0),comeback:r.comeback,comebackText:r.comebackText};
  }
  // 敗部復活：次數存在簽章憑據的 input.revive 內，竄改會被簽章擋下。
  if(input.action!=='forfeit'){const boss=applyBossRevive(next,ticket.input.foes);next=boss.next;if(boss.event)response=bossReviveResponse({...(response as object),bossRevive:boss.event},boss.event);}
  if(input.action!=='forfeit'){const revived=applyRevive(next,ticket.input.team);next=revived.next;if(revived.event)response=nearDeathResponse({...(response as object),revive:revived.event},revived.event);}
  // Existing guest rule: no permanent treasure book; reward stays in this tab only.
  let profile={...ticket.profile,treasures:next.treasures};
  const outcome=orbOutcome(next.team,next.foes);
  if(!ticket.practice&&input.comeback&&(outcome==='win'||outcome==='lose'))profile={...profile,comebackRecord:nextComebackRecord(input.wins,ticket.profile.comebackRecord,outcome)};
  if(!ticket.practice&&outcome==='win')profile={...campaignWin(profile,'guest-win:'+ticket.id,ticket.input.wins).profile,treasures:emptyTreasureBook()};
  const updated:GuestOrbTicket={...ticket,version:ticket.version+1,input:next,profile};
  return {...response,outcome,guestBattleToken:sealGuestOrb(updated),guestVersion:updated.version,guestProfile:signedProfile(profile)};
}
