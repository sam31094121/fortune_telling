/** User-approved doubling contract. Exercises actual server rewards, not a formula mock.
 * 2026-11-30 業主定案：嚴格倍增、移除 256 封頂（17→256、18→512 … #H 7×7 後最長 49→2^40）；物理只模擬 ≤256 顆樣本珠，各帶整數權重。 */
const assert = require('node:assert/strict');
const { mkdirSync, writeFileSync } = require('node:fs');
const { performance } = require('node:perf_hooks');
require('./guest-orb-fixture.cjs');
const M = require('../lib/beast-game/match3/index.ts');
const { grantTreasure, emptyTreasureBook } = require('../lib/beast-game/match3/treasures.ts');
const D = require('../lib/beast-game/match3/orb-drop.ts');
const pool = require('../lib/beast-game/registry.ts').playableCards();
const team = ['SPACE','AIR','WATER','FIRE','EARTH'].map(element => {
  const c = pool.find(c => c.element === element && c.form === 'ADULT');
  return {id:c.id,name:c.name,thumbnail:'',element,hp:25,maxHp:100,attack:1,energy:0,cd:1};
});
const rows = [];
for (const shields of [9,10,11,12,13,14,15,16,17,18,19,20,25,30,40,49]) {
  const board = M.generateBoard(M.seededRng(15),7,7,true), magic = M.emptyMagic(board);
  const path = Array.from({length:7},(_,r) => Array.from({length:7},(_,i) => ({r,c:r%2 ? 6-i : i}))).flat().slice(0,shields);
  path.forEach(p => {board[p.r][p.c]='SPACE';magic[p.r][p.c]=7;});
  const input = {board,magic,path,team,foes:team.map(u=>({...u,hp:10000,maxHp:10000,attack:0,attackEnergy:0})),mode:'hard45',wins:0,target:0,seed:1004,move:0,chosen:{},rule:'all-attack',attackBoost:1,actionId:'doubling-acceptance-'+shields,treasures:emptyTreasureBook()};
  const res = M.resolveDrag(board,path,M.seededRng(1004),magic,50,true,true,3);
  assert(res.valid,'fixture must be a valid real shield connection');
  const started = performance.now();
  const reward = grantTreasure(input,res);
  const expected = 2 ** (shields-9), sampled = reward.drops.length, actual = reward.tally.total;
  assert.equal(sampled, Math.min(256, expected), 'physics samples at most 256 balls');
  const caught = reward.drops.filter(d=>d.ownerId).reduce((n,d)=>n+(d.weight??1),0);
  assert.equal(reward.tally.perSlot.reduce((n,r)=>n+r.count,reward.tally.missed), expected, 'per-slot + missed equals exact total');
  assert(Number.isSafeInteger(caught) && caught <= expected);
  // 波次閘門（與 simulateOrbDrops 同一規則）：每 ORB_WAVE_SIZE 顆一波，前一波全部離開入口（y−半徑 ≥ 60）才放下一波。
  for(let i=D.ORB_WAVE_SIZE;i<reward.drops.length;i+=D.ORB_WAVE_SIZE){
    const released=reward.drops[i].delayMs;
    for(const prior of reward.drops.slice(i-D.ORB_WAVE_SIZE,i)){
      if(prior.delayMs+prior.durationMs<=released)continue;
      const point=prior.points.findLast(p=>prior.delayMs+p.t<=released);
      assert(point && point.y-36>=60-.1,'next wave must wait until entire prior wave clears the entrance');
    }
  }
  const credited = reward.catalog.reduce((sum,c)=>sum+c.count,0);
  const receipts = new Map();
  for(const drop of [...reward.drops].sort((a,b)=>a.delayMs+a.durationMs-b.delayMs-b.durationMs||a.index-b.index)){
    if(!drop.ownerId){assert.equal(drop.reward,undefined,'misses have no visible credit');continue;}
    const previous=receipts.get(drop.ownerId)||0;
    assert.equal(drop.reward.count,previous+(drop.weight??1),'server supplies exact per-catch visible balance in landing order');
    receipts.set(drop.ownerId,drop.reward.count);
  }
  if(shields===17){
    const frames = new Map();
    for(const drop of reward.drops)for(const point of drop.points){
      if(point.y>=650)continue;
      const time=Math.round((drop.delayMs+point.t)/(1000/120*D.DROP_TIME_SCALE)); // 與物理同一時鐘（舊版寫死 1.6 倍是過時的慢放倍率）
      const frame=frames.get(time)??[];
      for(const other of frame)assert(Math.hypot(point.x-other.x,point.y-other.y)>=71.8,'256-ball simulation must keep sphere bodies separated');
      frame.push(point);frames.set(time,frame);
    }
  }
  assert.equal(credited,caught,'misses must not earn rewards');
  const retry = grantTreasure({...input,treasures:reward.book},res);
  assert.equal(retry.drops.length,0,'retries cannot issue a second batch');
  rows.push({shields,expected,actual,caught,credited,duplicatePrevented:true,waveGatePassed:true,passed:actual===expected,elapsedMs:Math.round(performance.now()-started),payloadBytes:Buffer.byteLength(JSON.stringify(reward)),playbackSeconds:Math.ceil(Math.max(...reward.drops.map(d=>d.delayMs+d.durationMs))*1.2/1000)});
}
const result = {scope:'actual server doubling reward count; visual and persistent wave playback not certified',passed:rows.every(r=>r.passed),rows};
mkdirSync('reports/beast-game/orb-doubling-2026-11-19',{recursive:true});
writeFileSync('reports/beast-game/orb-doubling-2026-11-19/acceptance.json',JSON.stringify(result,null,2)+'\n');
console.table(rows);
assert(result.passed,'doubling acceptance failed: actual server still differs from approved counts');
