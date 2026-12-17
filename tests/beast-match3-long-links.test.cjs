// Offline paired hard45 trials. No HTTP, customer storage or inventory writes.
const assert = require('node:assert/strict');
require('./helpers/server-only-runtime.cjs');
const Module=require('node:module'), resolve=Module._resolveFilename;
Module._resolveFilename=function(name,...args) {
  return resolve.call(this,name.startsWith('@/') ? require('node:path').join(__dirname,'..',name.slice(2)) : name,...args);
};
const fs = require('node:fs'), ts = require('typescript');
require.extensions['.ts'] = (m,f) => m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,resolveJsonModule:true}
}).outputText,f);
const { initialSharedOrb } = require('../lib/beast-game/cultivation-orb-state');
const { playableCards } = require('../lib/beast-game/registry');
const { CARD_FACE_STATS } = require('../lib/beast-game/card-face-stats');
const load = name => require('../lib/beast-game/match3/' + name);
const { findRuns } = load('match');
const { progressionStage } = load('progression');
const { isValidPath, dragIntent, hasAttackMove } = load('drag');
const { newCampaign, campaignCardAttack, validateCampaignTeam } = load('hard-campaign');
const { resolveOrbTurn } = load('resolve-turn'), { predictOrbBoard } = load('board-prediction');
const { applyBossRevive } = load('boss-revive'), { applyRevive, liveShieldCount } = load('revive');
const { orbOutcome } = load('battle-outcome');
const { MATCH3_ORB_ELEMENTS } = load('config');
const {resolveCardAttackTurn}=load('card-attack');
const {fighterCanAct}=load('damage');
const {ENERGY_MAX}=load('config');
const {resolveTreasureUse,treasureCount}=load('treasures');
const {availableFoeTarget}=load('enemies');
const pool = playableCards().filter(c => CARD_FACE_STATS[c.id]);
function setup(wins,seed) {
  const hero = pool.filter(c=>c.form==='GUARDIAN')[seed%4];
  const teamIds = [hero.id,...MATCH3_ORB_ELEMENTS.filter(e=>e!==hero.element)
    .map(e=>pool.filter(c=>c.form==='YOUNG' && c.element===e)[seed%pool.filter(c=>c.form==='YOUNG' && c.element===e).length].id)];
  const p = {...newCampaign(wins),heroId:hero.id,teamIds};
  assert.ok(validateCampaignTeam(p,teamIds));
  return {...p,shared:{stats:Object.fromEntries(teamIds.map(id=>[id,campaignCardAttack(p,id)]))}};
}
// Search real adjacent same-colour paths from each cell, stopping at eight.
// Count distinct colours, never reversed copies or stored shield multipliers.
function options(state, avoidShields=false, shieldsOnly=false, limit=8) {
  const {board, magic} = state, minimum = progressionStage(state.wins).minChain;
  const choices = new Map();
  for (let r=0;r<7;r++) for (let c=0;c<7;c++) {
    if (avoidShields && magic[r][c]>=7 || shieldsOnly && magic[r][c]<7) continue;
    const e=board[r][c];
    if (choices.get(e)?.length===limit) continue;
    const path=[{r,c}];
    function visit(y,x) {
      if (path.length>=3 && path.length>(choices.get(e)?.length??0) && dragIntent(path,magic,minimum,true,board)==='attack') {
        choices.set(e,path.slice());
        if(path.length===limit) return true;
      }
      for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++) {
        if(board[y+dr]?.[x+dc]!==e || (avoidShields && magic[y+dr][x+dc]>=7) || (shieldsOnly && magic[y+dr][x+dc]<7) || path.some(p=>p.r===y+dr && p.c===x+dc)) continue;
        path.push({r:y+dr,c:x+dc});
        if(isValidPath(board,path,true,magic,true) && visit(y+dr,x+dc)) return true;
        path.pop();
      }
      return false;
    }
    visit(r,c);
  }
  return [...choices.values()].sort((a,b)=>b.length-a.length);
}
function trial(input,stats) {
  const seed=input.seed, min=progressionStage(input.wins).minChain;
  assert.equal(findRuns(input.board,true).length,0);
  stats.games++;
  const history=[], held=[];
  let ready=0, used=false, linked=false;
  function useDrop(state,turn,kind) {
    assert.equal(turn.treasure.drops.length,1);
    stats[kind]++;
    const drop=turn.treasure.drops[0];
    if(!drop.reward) return;
    stats[kind+'Caught']++;
    const actor=turn.counter.team.find(t=>t.id===drop.ownerId);
    const target=availableFoeTarget(turn.counter.foes,0,state.wins+1);
    if(target<0 || !actor || !fighterCanAct(actor) || actor.energy<ENERGY_MAX || !actor.orbDropCharges) return;
    const hit=resolveCardAttackTurn({...state,team:turn.counter.team,foes:turn.counter.foes,
      target,attackerId:actor.id,action:'energy',actionId:'drop-use',eventId:'drop-use'});
    assert.ok(hit.actualDamage>0);
    assert.ok(hit.foes[target].hp===0 || hit.foes[target].orbDropCounterBlocked);
    stats[kind+'Used']++;
  }
  function afterTurn(state,turn) {
    const next={...state,board:turn.res.board,magic:turn.res.magic,team:turn.counter.team,foes:turn.counter.foes,
      treasures:turn.treasure.book,treasureGuard:turn.nextTreasureGuard,attackBoost:turn.nextBoost,move:state.move+1,comeback:turn.comeback};
    return applyRevive(applyBossRevive(next,state.foes).next,state.team).next;
  }
  // Branch from an actual pre-turn snapshot. No fabricated inventory or
  // change to the paired strategy. Test the real conversion and grant.
  function trigger(path, size, i) {
    const actionId='branch:'+i+':'+size;
    const turn=resolveOrbTurn({...structuredClone(input),seed:(seed+i*2654435761)>>>0,actionId,path:path.slice(0,size)});
    assert.ok(turn.res.valid && turn.res.shieldConversion && turn.shield.kind==='same');
    if(size===3) {
      assert.equal(turn.treasure.earned,null);
      const next=afterTurn(input,turn);
      if(orbOutcome(next.team,next.foes)!==null) return;
      const nine=options(next,false,true,9).find(q=>q.length===9);
      if(!nine) return;
      const dropTurn=resolveOrbTurn({...next,seed:(seed+next.move*2654435761)>>>0,path:nine,actionId:actionId+':nine'});
      useDrop(next,dropTurn,'viaThree');
      linked=true;
      return;
    }
    if(size===9) { useDrop(input,turn,'drop9'); return; }
    const {earned,book,catalog}=turn.treasure;
    assert.equal(earned.variant,0);
    assert.equal(treasureCount(book,earned.element,earned.variant),treasureCount(input.treasures,earned.element,earned.variant)+earned.count);
    const target=availableFoeTarget(turn.counter.foes,0,input.wins+1);
    if(target<0 || !catalog.some(slot=>slot.element===earned.element && slot.variant===0 && slot.available)) return;
    const use=resolveTreasureUse({...input,actionId:actionId+':use',team:turn.counter.team,foes:turn.counter.foes,
      magic:turn.res.magic,board:turn.res.board,treasures:book,comeback:turn.comeback,target},earned.element,0);
    assert.equal(treasureCount(use.book,earned.element,earned.variant),treasureCount(book,earned.element,earned.variant)-1);
    assert.equal(use.effect.name,earned.name);
    stats.used++;
    used=true;
  }
  function record() {
    if (ready>=3) stats.same3++;
    if (ready>=4) stats.same4++;
    if (held[0]) stats.firstShield++;
    stats.peak+=Math.max(...held);
    if(held.some(n=>n>=3)) stats.three++;
    if(held.some(n=>n>=9)) stats.nine++;
    if(held.some((n,i)=>i>=2 && n>held[i-1] && held[i-1]>held[i-2] && held[i-2]>0)) stats.accumulated++;
    stats.streak8+=Number(history.some((v,i)=>i>=3 && history.slice(i-2,i+1).every(n=>n>=8)));
    stats.late.push(...history.slice(Math.ceil(history.length/2)));
    stats.early.push(...history.slice(1,Math.ceil(history.length/2)));
    stats.streaks+=Number(history.some((v,i)=>i>=3 && history.slice(i-2,i+1).every(n=>n>=7)));
  }
  for(let i=0;i<60;i++) {
    const paths=options(input), long=paths.filter(p=>p.length===8).length;
    history.push(paths[0]?.length??0);
    assert.ok(paths.length && hasAttackMove(input.board,true,min,input.magic));
    if(!i) {
      if (input.longLinkVersion) assert.equal(long,5);
      stats.open7+=Number(history[0]>=7); stats.open8+=Number(history[0]>=8); stats.multi+=Number(long>=2);
    } else { stats.refills++; stats.more+=Number(long>=2); }
    const safe = options(input,true);
    const shields=options(input,false,true,9)[0];
    if(shields){
      if(!linked) trigger(shields,3,i);
      if(!used && shields.length>=4) trigger(shields,4,i);
      if(ready<9 && shields.length>=9) trigger(shields,9,i);
      ready=Math.max(ready,shields.length);
    }
    if (i && safe[0]?.length>=7) stats.safe7++;
    if (i && safe[0]?.length>=8) stats.safe8++;
    const active = p=>input.team.some(t=>t.hp>0 && t.element===input.board[p[0].r][p[0].c]);
    const save = safe.find(p=>active(p) && p.length>=7);
    const path=(!process.env.LINK_LONGEST && save) || paths.find(active) || paths[0];
    const turnSeed=(seed+i*2654435761)>>>0;
    const turn=resolveOrbTurn({...input,actionId:'offline:'+i,seed:turnSeed,path});
    assert.ok(turn.res.valid && turn.res.attackAllowed);
    assert.ok(turn.res.steps.length<=101 && !turn.res.steps.at(-1).emptyCells.length);
    assert.deepEqual(turn.replay.at(-1).boardAfter,turn.res.board);
    if(i<2) {
      const prediction=predictOrbBoard(input.board,input.magic,path,turnSeed,true,min,input.longLinkVersion===1);
      assert.deepEqual(turn.replay,prediction.replay);
    }
    const stored=liveShieldCount(turn.res.magic);
    if(stored>liveShieldCount(input.magic)) stats.gained++;
    held.push(stored);
    stats.turns++;
    stats.counters+=turn.counter.hits.length;
    input=afterTurn(input,turn);
    const outcome=orbOutcome(input.team,input.foes);
    if(outcome) { record(); stats[outcome]++; if(outcome==='win' && i<12) stats.quick++; return; }
  }
  record(); stats.unfinished++;
}
const totals=()=>({used:0,drop9:0,drop9Caught:0,drop9Used:0,viaThree:0,viaThreeCaught:0,viaThreeUsed:0,same3:0,same4:0,firstShield:0,safe7:0,safe8:0,three:0,nine:0,peak:0,accumulated:0,gained:0,late:[],early:[],open7:0,open8:0,streak8:0,streaks:0,games:0,multi:0,refills:0,more:0,win:0,lose:0,unavailable:0,unfinished:0,quick:0,turns:0,counters:0});
// Round trip a real guest ticket locally with an ephemeral test-only key.
process.env.BEAST_BATTLE_SECRET = require('node:crypto').randomBytes(32).toString('hex');
const guest=require('../lib/beast-game/guest-orb');
const profile=setup(0,1);
delete profile.shared;
const opened=guest.beginGuestOrb(profile, 42);
const ticket=guest.openGuestOrb(opened.guestBattleToken);
assert.equal(ticket.input.longLinkVersion,1);
const request=guest.guestOrbInput(ticket,{...ticket.input,path:options(ticket.input)[0],longLinkVersion:undefined});
assert.equal(request.longLinkVersion,1);
const signedTurn=guest.resolveGuestOrb(ticket, request);
const saved=guest.openGuestOrb(signedTurn.guestBattleToken);
assert.deepEqual(saved.input.board,signedTurn.res.board);
assert.deepEqual(saved.input.magic,signedTurn.res.magic);
assert.equal(saved.input.longLinkVersion,1);
assert.deepEqual(saved.input.foes,JSON.parse(JSON.stringify(signedTurn.counter.foes)));
assert.ok(liveShieldCount(saved.input.magic)>0);
const {longLinkOpening,guideRefill}=load('long-links');
const {seededRng}=load('board');
const {canExtend, emptyMagic}=load('drag');
for(let seed=0;seed<1024;seed++){
  const board=longLinkOpening(seededRng(seed)),magic=emptyMagic(board);
  assert.equal(findRuns(board,true).length,0);
  assert.equal(options({board,magic,wins:6}).filter(path=>path.length>=8).length,5);
}
const kept=structuredClone(saved.input.board), powers=structuredClone(saved.input.magic);
const original=structuredClone(kept), originalPowers=structuredClone(powers);
const falls=kept[0].map((_,c)=>({r:0,c,fromRow:-1}));
guideRefill(kept,powers,falls,canExtend,kept[0][0]);
assert.deepEqual(powers,originalPowers);
for(let r=0;r<7;r++) for(let c=0;c<7;c++) if(r>0 || powers[r][c]) assert.equal(kept[r][c],original[r][c]);

const before=totals(),after=totals();
for (const stage of [...Array.from({length:28},(_,i)=>i+1),56,84]) {
  const wins=[before.win,after.win];
  for(let seed=1;seed<=Number(process.env.LINK_SEEDS||8);seed++){
    const profile=setup(stage-1,seed), initial=initialSharedOrb(profile,seed,'hard45',1);
    const old=initialSharedOrb(profile,seed,'hard45');
    assert.deepEqual(initial.foes,old.foes);
    assert.deepEqual(initial.team,old.team);
    assert.deepEqual(initialSharedOrb(profile,seed,'hard45',1).board,initial.board);
    assert.deepEqual(initialSharedOrb(profile,seed,'hard45b',1).board,old.board);
    trial(old,before);
    trial(initial,after);
  }
  if(process.env.LINK_TABLE)console.log(stage,before.win-wins[0],after.win-wins[1]);
}
const describe=turns=>({n:turns.length,five:turns.filter(n=>n>=5).length,seven:turns.filter(n=>n>=7).length,eight:turns.filter(n=>n>=8).length});
for (const stats of [before,after]) console.log(JSON.stringify({...stats,early:describe(stats.early),late:describe(stats.late)}));
assert.ok(after.multi===after.games && after.multi>before.multi);
assert.ok(after.more/after.refills>before.more/before.refills);
assert.ok(after.counters>0 && after.unavailable===0);
assert.equal(after.firstShield,after.games);
assert.ok(after.safe7/after.refills>before.safe7/before.refills);
assert.ok(after.safe8/after.refills>before.safe8/before.refills);
assert.ok(after.peak>before.peak && after.same3>before.same3);
assert.ok(after.win>before.win);
assert.ok(after.used>before.used);
for(const n of [7,8]) for(const half of ['early','late']){
  const rate = rows => rows.filter(length=>length>=n).length/rows.length;
  assert.ok(rate(after[half])>rate(before[half]));
}
