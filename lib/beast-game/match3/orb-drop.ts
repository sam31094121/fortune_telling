/** Server-authored pinball paths. Rendering never chooses the recipient. */
import { seededRng } from './board';
import type { BeastElement } from '../elements';

export interface DropPoint { t: number; x: number; y: number }
export interface DropCatch { ownerId: string; slot: number; left: number; right: number }
export interface OrbDrop {
  reward?: { element: BeastElement; variant: number; count: number };
  index: number; element: BeastElement; source?: {r:number;c:number}; delayMs: number; points: DropPoint[];
  impacts: number[]; pairImpacts?: number[]; ownerId: string | null; slot: number | null; durationMs: number;
  /** 這顆模擬珠代表幾顆真實掉珠（只在總數超過模擬樣本 ORB_DROP_SAMPLE 時出現；省略＝1）。 */
  weight?: number;
}
export const DROP_FIELD = {
  width: 1000, height: 650, radius: 36,
  /** 釘子的物理半徑（珠心與釘心距離 < radius + pegRadius 即碰撞）。 */
  pegRadius: 15,
  // 柏青哥釘陣（2026-11-30 業主 #12：改成固定節距的規則格子，鎖死規則見 tests/beast-match3-orb-drop.test.cjs）：
  // 1) 七排、排距固定 65（y=90…480）；同排節距固定 200，奇偶排錯開半格 100（正三角交錯格）。
  // 2) 「卡縫排」（y=90／220／350／480）x=200、400、600、800：正對卡片分隔尖端；兩端貼牆導軌釘 x=15／985
  //    （格點 0／1000 往內收 15，封住貼牆直線滑落的窄道，實測最長貼釘滑落 166 < 180）；
  //    「卡心排」（y=155／285／415）x=100、300、500、700、900：正對五張神獸卡中心（五個出發點正下方）。
  // 3) 釘子物理半徑 15：相鄰 x 投影間距 100 < 2×(36+15)=102，整個場地沒有可直落的垂直縫；最下排（y=480）
  //    與上面各排同一格線，正對 200／400／600／800 的分隔尖端，把珠子分流到兩側卡口。
  pegs: [
    { x:15,y:90 },{ x:200,y:90 },{ x:400,y:90 },{ x:600,y:90 },{ x:800,y:90 },{ x:985,y:90 },
    { x:100,y:155 },{ x:300,y:155 },{ x:500,y:155 },{ x:700,y:155 },{ x:900,y:155 },
    { x:15,y:220 },{ x:200,y:220 },{ x:400,y:220 },{ x:600,y:220 },{ x:800,y:220 },{ x:985,y:220 },
    { x:100,y:285 },{ x:300,y:285 },{ x:500,y:285 },{ x:700,y:285 },{ x:900,y:285 },
    { x:15,y:350 },{ x:200,y:350 },{ x:400,y:350 },{ x:600,y:350 },{ x:800,y:350 },{ x:985,y:350 },
    { x:100,y:415 },{ x:300,y:415 },{ x:500,y:415 },{ x:700,y:415 },{ x:900,y:415 },
    { x:15,y:480 },{ x:200,y:480 },{ x:400,y:480 },{ x:600,y:480 },{ x:800,y:480 },{ x:985,y:480 },
  ],
} as const;

/** 珠子從場地上緣再往上這麼高的地方開始自由落下（敵方神獸卡那一排），先落一段才進釘陣，像柏青哥發射的儀式感。 */
/** 珠子碰到左右牆時往場中央多推一把（像柏青哥的導軌），不會貼著牆直落。 */
export const WALL_KICK = 250;
/** 落珠重力（單位／秒²）。 */
export const DROP_GRAVITY = 1600;
export const DROP_RISE = 180;
/** 出發前自由落下的時間（步）：不算進 6 秒物理時限，只在時限外多給這一段。 */
export const DROP_LEAD_STEPS = Math.ceil(Math.sqrt(2 * (DROP_RISE + 36) / DROP_GRAVITY) * 120);
export const DROP_TIME_SCALE = 1; // 物理時間 → 播放時間的倍率（1 = 照物理真實速度，不慢放）
export const DROP_LEAD_MS = Math.round(DROP_LEAD_STEPS * 1000 / 120 * DROP_TIME_SCALE);
/** 單顆珠子的物理時限（步，120 步 = 1 秒）：放寬到 900 步，讓偶爾被別顆珠子擠慢的珠子也能落到底。 */
export const DROP_MAX_STEPS = 900;
export const DROP_MAX_MS = Math.round((DROP_MAX_STEPS + DROP_LEAD_STEPS) * 1000 / 120 * DROP_TIME_SCALE);
/**
 * 物理模擬／畫面最多跑這麼多顆「樣本珠」（2026-11-30 業主定案：掉珠嚴格倍增、不再封頂 256）。
 * 真實掉珠總數 = shieldOrbCount(N)；超過樣本時每顆樣本珠帶整數權重 orbDropWeight()，總和恰等於真實總數。
 */
export const ORB_DROP_SAMPLE = 256;
/**
 * 盾牌連線最長 49：棋盤 7 欄 × 7 列 = 49 格（2026-11-30 業主 #H，原 7×8＝56），連線不得重複經過同一格。
 * 舊 56 只剩「進行中的 7×8 舊戰局」可能用到；伺服器路徑上限一律 49，舊盤面最長也只能連 49。49 盾 → 2^40 顆。
 */
export const MAX_SHIELD_PATH = 49;
export const ORB_WAVE_SIZE = 30;
/** 同一批相鄰兩顆珠子的放行間隔（步，120 步 = 1 秒）。 */
export const DROP_SPAWN_GAP = 12;
/** 嚴格倍增：N<9 不掉珠；N≥9 掉 2^(N−9) 顆（17→256、18→512 … 49→2^40，遠小於 Number.MAX_SAFE_INTEGER）。 */
export function shieldOrbCount(shields: number): number {
  if (!Number.isInteger(shields) || shields < 0 || shields > MAX_SHIELD_PATH) throw new Error('盾牌數量無效');
  return shields < 9 ? 0 : 2 ** (shields - 9);
}
/** 樣本珠數：真實總數與 ORB_DROP_SAMPLE 取小。 */
export function orbDropSampleSize(total: number): number {
  if (!Number.isSafeInteger(total) || total < 0) throw new Error('法珠掉落數量無效');
  return Math.min(total, ORB_DROP_SAMPLE);
}
/** 第 index 顆樣本珠的權重：floor(total/s)，前 total mod s 顆再 +1；總和恰為 total（決定性，前後端共用）。 */
export function orbDropWeight(total: number, index: number): number {
  const s = orbDropSampleSize(total);
  if (!Number.isInteger(index) || index < 0 || index >= s) throw new Error('法珠樣本序號無效');
  return Math.floor(total / s) + (index < total % s ? 1 : 0);
}
/** 安全整數飽和加法：超過 Number.MAX_SAFE_INTEGER 一律停在上限（不丟例外、不出現 NaN／Infinity）。 */
export function saturatingAdd(a: number, b: number): { value: number; saturated: boolean } {
  const x = Number.isSafeInteger(a) && a > 0 ? a : 0, y = Number.isSafeInteger(b) && b > 0 ? b : 0;
  return x > Number.MAX_SAFE_INTEGER - y ? { value: Number.MAX_SAFE_INTEGER, saturated: true } : { value: x + y, saturated: false };
}
export interface DropTally {
  /** 真實掉珠總數（= shieldOrbCount(N)）。 */ total: number;
  /** 實際模擬／播放的樣本珠數。 */ sampled: number;
  /** 每個存活神獸格接到的真實顆數（依 slot 排序）。 */ perSlot: { slot: number; ownerId: string; count: number }[];
  /** 沒落進任何存活卡口（落在卡口外、空位／倒下的格、或物理逾時）的真實顆數。 */ missed: number;
}
/** 由伺服器樣本珠結果算各格真實顆數；前端計分板只讀這個結果（或同一函式），不自己猜。 */
export function tallyOrbDrops(total: number, drops: readonly Pick<OrbDrop, 'index' | 'ownerId' | 'slot'>[], catches: readonly DropCatch[]): DropTally {
  const sampled = orbDropSampleSize(total);
  if (drops.length !== sampled) throw new Error('法珠樣本數量不符');
  const perSlot = new Map<number, { slot: number; ownerId: string; count: number }>();
  for (const c of catches) perSlot.set(c.slot, { slot: c.slot, ownerId: c.ownerId, count: 0 });
  let missed = 0;
  for (const d of drops) {
    const w = orbDropWeight(total, d.index), row = d.ownerId !== null && d.slot !== null ? perSlot.get(d.slot) : undefined;
    if (row && row.ownerId === d.ownerId) row.count += w; else missed += w;
  }
  const rows = [...perSlot.values()].sort((a, b) => a.slot - b.slot);
  if (rows.reduce((n, r) => n + r.count, missed) !== total) throw new Error('法珠計數不一致');
  return { total, sampled, perSlot: rows, missed };
}

/**
 * 最下排釘子（業主 2026-11-30 18:11 定案）：釘子只在「存活神獸卡之間的縫」＋「左右兩個外緣」，永遠不在卡面上。
 * 數量 = 存活隻數 + 1（2→3、3→4、4→5、5→6）。每張存活卡＝兩根釘子之間的一格，珠子落在那一格就進那張卡。
 * 座標（場地寬 1000，五格版面每格 200）：
 *   外緣：最左存活卡左緣 slot×200、最右存活卡右緣 (slot+1)×200；
 *   縫：相鄰兩張存活卡（中間可能隔著倒下的卡）的卡緣中點 ((左卡slot+1)×200 + 右卡slot×200) / 2。
 *   五隻全活 → 0、200、400、600、800、1000（= 卡列寬的 0／20／40／60／80／100%）。
 *   只剩一隻（大卡）→ 大卡左右兩緣 (1000∓寬)/2。
 */
export function dropNails(catches: readonly DropCatch[]): number[] {
  const sorted=[...catches].sort((a,b)=>a.left-b.left);
  if(!sorted.length)return [];
  return [sorted[0].left, ...sorted.map(c=>c.right)];
}
/** 縫與不在牆上的外緣都有實體分流角（尖端 y=555、底寬 ±48）：珠子不可能停在兩格之間或釘子上。 */
export function dropDividers(catches: readonly DropCatch[]): {x:number;y:number}[] {
  return dropNails(catches).filter(x=>x>0&&x<1000).map(x=>({x,y:555}));
}

/** 每張存活卡的接取格＝左右兩根最下排釘子之間（整格都算，不再縮窄）；倒下的卡不接、也不重新分配給別人。 */
export function dropCatches(team: readonly { id: string; hp: number }[], singleWidth?: number): DropCatch[] {
  const live = team.map((u, slot) => ({ ...u, slot })).filter(u => u.hp > 0);
  if (singleWidth !== undefined && (!Number.isFinite(singleWidth) || singleWidth < 72 || singleWidth > 720)) throw new Error('神獸接取版面無效');
  if (live.length === 1) {
    const width = singleWidth ?? 720;
    return [{ ownerId: live[0].id, slot: live[0].slot, left: (1000-width)/2, right: (1000+width)/2 }];
  }
  return live.map((u, i) => {
    const prev = live[i-1], next = live[i+1];
    return { ownerId: u.id, slot: u.slot, left: prev ? ((prev.slot+1)*200 + u.slot*200)/2 : u.slot*200, right: next ? ((u.slot+1)*200 + next.slot*200)/2 : (u.slot+1)*200 };
  });
}

/** Shared fixed-step simulation: equal-mass balls collide on the same clock. */
export function simulateOrbDrops(input: {
  count: number; element: BeastElement; seed: number; launchX: number; catches: readonly DropCatch[]; sources?: readonly {r:number;c:number;element:BeastElement;x:number}[];
}): OrbDrop[] {
  if (!Number.isInteger(input.count) || input.count < 1 || input.count > ORB_DROP_SAMPLE || !Number.isFinite(input.launchX)) throw new Error('法珠掉落數量或起點無效');
  const dividers=dropDividers(input.catches), rng=seededRng(input.seed), dt=1/120, radius=DROP_FIELD.radius, scale=DROP_TIME_SCALE;
  type Ball={index:number;x:number;y:number;vx:number;vy:number;born:number;finished:boolean;points:DropPoint[];impacts:number[];pairImpacts:number[]};
  const balls:Ball[]=[], output:OrbDrop[]=[];
  const launchX=Math.max(radius,Math.min(1000-radius,input.launchX));
  const stamp=(b:Ball,step:number)=>Math.round((step-b.born)*dt*1000);
  const impact=(b:Ball,step:number)=>{const t=stamp(b,step);if(b.impacts.at(-1)!==t)b.impacts.push(t);};
  const world=(b:Ball,step:number)=>{
    if(b.x<radius||b.x>1000-radius){b.x=Math.max(radius,Math.min(1000-radius,b.x));b.vx*=-.62;b.vx+=(b.x<=radius?1:-1)*WALL_KICK;impact(b,step);}
    if(b.y<-DROP_RISE){b.y=-DROP_RISE;if(b.vy<0)b.vy*=-.62;}
    for(const peg of DROP_FIELD.pegs){
      const dx=b.x-peg.x,dy=b.y-peg.y,d=Math.hypot(dx,dy),contact=radius+DROP_FIELD.pegRadius;
      if(d>=contact)continue;
      const nx=d>.001?dx/d:0,ny=d>.001?dy/d:-1;
      b.x=peg.x+nx*contact;b.y=peg.y+ny*contact;
      const speed=b.vx*nx+b.vy*ny;
      if(speed<0){b.vx-=1.62*speed*nx;b.vy-=1.62*speed*ny;b.vx*=.98;b.vy*=.98;impact(b,step);}
      // 貼牆釘子：把寶珠往場中央推開，避免卡在牆與釘子的夾角。
      if(peg.x<100)b.vx+=60;else if(peg.x>900)b.vx-=60;
    }
    for(const q of dividers){
      const side=b.x===q.x?(b.vx<0?-1:1):(b.x<q.x?-1:1),ex=side*48,ey=650-q.y,l=Math.hypot(ex,ey);
      const t=Math.max(0,Math.min(1,((b.x-q.x)*ex+(b.y-q.y)*ey)/(l*l)));
      const qx=q.x+t*ex,qy=q.y+t*ey,dx=b.x-qx,dy=b.y-qy,d=Math.hypot(dx,dy);
      const inside=b.y>=q.y&&Math.abs(b.x-q.x)<(b.y-q.y)*Math.abs(ex)/ey;
      if(!inside&&d>=radius)continue;
      const nx=inside||d<.001?side*ey/l:dx/d,ny=inside||d<.001?-Math.abs(ex)/l:dy/d;
      const depth=inside?radius-(dx*nx+dy*ny):radius-d;
      b.x+=nx*(depth+.01);b.y+=ny*(depth+.01);
      const speed=b.vx*nx+b.vy*ny;if(speed<0){b.vx-=1.62*speed*nx;b.vy-=1.62*speed*ny;}impact(b,step);
    }
  };
  for(let step=0;step<=(DROP_MAX_STEPS+DROP_LEAD_STEPS)*(input.count+1)&&output.length<input.count;step++){
    let active=balls.filter(b=>!b.finished);
    const source=input.sources?.[balls.length];
    const entrance=source?.x ?? launchX;
    // Release at the physical entrance only when the previous sphere has cleared it.
    const waveReady = balls.length % ORB_WAVE_SIZE !== 0 || balls.slice(-ORB_WAVE_SIZE).every(b=>b.finished || b.y-radius>=60);
    if(balls.length<input.count&&waveReady&&(balls.length===0||step-balls[balls.length-1].born>=DROP_SPAWN_GAP)&&active.every(b=>Math.hypot(b.x-entrance,b.y+DROP_RISE)>=2*radius+2)){
      const b:Ball={index:balls.length,x:entrance,y:-DROP_RISE,vx:(rng()-.5)*240,vy:0,born:step,finished:false,points:[{t:0,x:entrance,y:-DROP_RISE}],impacts:[],pairImpacts:[]};
      balls.push(b);active.push(b);
    }
    for(const b of active){if(b.born===step)continue;b.vy+=DROP_GRAVITY*dt;b.x+=b.vx*dt;b.y=Math.min(650,b.y+b.vy*dt);world(b,step);}
    // Iterative contacts prevent a ball-ball correction pushing a sphere through a nearby wall.
    for(let pass=0;pass<24;pass++){
      let touching=false;
      for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
        const a=active[i],b=active[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
        if(d>=2*radius||a.y>=650||b.y>=650)continue;
        touching=true;const nx=d>.001?dx/d:1,ny=d>.001?dy/d:0,depth=(2*radius-d+.02)/2;
        a.x-=nx*depth;a.y-=ny*depth;b.x+=nx*depth;b.y+=ny*depth;
        const closing=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
        if(closing<0){const impulse=-1.62*closing/2;a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;
          for(const ball of [a,b]){impact(ball,step);const t=stamp(ball,step);if(ball.pairImpacts.at(-1)!==t)ball.pairImpacts.push(t);}
        }
      }
      if(!touching)break;for(const b of active)world(b,step);
    }
    for(const b of active){
      if(b.born===step)continue;
      const elapsed=stamp(b,step),reached=b.y>=650,timedOut=step-b.born>=DROP_MAX_STEPS+DROP_LEAD_STEPS;
      if(reached)b.y=650;
      b.points.push({t:elapsed,x:b.x,y:b.y});
      if(reached||timedOut){
        b.finished=true;const caught=reached?input.catches.find(c=>b.x>=c.left&&b.x<=c.right):undefined;
        output.push({index:b.index,element:input.sources?.[b.index]?.element ?? input.element,...(input.sources?.[b.index]?{source:{r:input.sources[b.index].r,c:input.sources[b.index].c}}:{}),delayMs:b.born*dt*1000*scale,points:b.points.map(p=>({x:Math.round(p.x*1000)/1000,y:Math.round(p.y*1000)/1000,t:Math.round(p.t*scale*100)/100})),impacts:b.impacts.map(t=>t*scale),pairImpacts:b.pairImpacts.map(t=>t*scale),durationMs:elapsed*scale,ownerId:caught?.ownerId??null,slot:caught?.slot??null});
      }
    }
  }
  if(output.length!==input.count)throw new Error('法珠物理運算尚未完成');
  return output.sort((a,b)=>a.index-b.index);
}

/** 真實總數 → 決定性樣本模擬（最多 ORB_DROP_SAMPLE 顆）＋每顆權重＋各格精確顆數。伺服器唯一入口。 */
export function planOrbDrops(input: Omit<Parameters<typeof simulateOrbDrops>[0], 'count'> & { total: number }): { drops: OrbDrop[]; tally: DropTally } {
  const sampled = orbDropSampleSize(input.total);
  if (sampled < 1) throw new Error('法珠掉落數量或起點無效');
  const drops = simulateOrbDrops({ ...input, count: sampled, sources: input.sources?.slice(0, sampled) });
  if (sampled < input.total) for (const d of drops) d.weight = orbDropWeight(input.total, d.index);
  return { drops, tally: tallyOrbDrops(input.total, drops, input.catches) };
}
