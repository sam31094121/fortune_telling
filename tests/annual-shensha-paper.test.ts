// 流年單一神煞：一律順排（業主定案 2026-12-03 照紙本）。三張紙本命盤當標準答案。
import assert from 'node:assert/strict';
import { calculateDualChart, evaluateSupplementaryMeetings, evaluateSupplementaryExternalGate } from '../lib/dual-chart';
import { flowYears, flowYearAt } from '../lib/bazi/engine';
import { buildAnnualShenSha, annualTwelveAt, buildDualChartShenSha } from '../lib/dual-chart-iching-shensha';

{
  for(const god of ['正官','七殺']) assert.deepEqual(evaluateSupplementaryExternalGate([god,'比肩','食神'],true).reasons,['EXPOSED_OFFICIAL_OR_KILLING']);
  for(const gods of [['正財','正財'],['正財','偏財'],['偏財','偏財']]) assert.deepEqual(evaluateSupplementaryExternalGate(gods,true).reasons,['MULTIPLE_EXPOSED_WEALTH'],'同干兩次也是兩位，不能Set去重');
  assert.equal(evaluateSupplementaryExternalGate(['正財','食神','比肩'],true).status,'PENDING_JUDGMENT','未排除不等於外格成立');
  assert.equal(evaluateSupplementaryExternalGate(['正官'],false).status,'INSUFFICIENT_DATA');
}

// 論用神變化的具名起例：只測分類條件，不把合化及成格當已裁決。
{
  const examples = [
    ['丁','亥',['亥','卯','未'],[],[]],
    ['癸','寅',['寅','午','戌'],['丙'],['甲']],
    ['丙','寅',['寅','午','戌'],[],['甲','壬']],
    ['丙','申',['申','子','辰'],['壬'],['戊']],
    ['辛','寅',['寅'],['甲','丙'],[]],
    ['戊','申',['申'],['庚','壬'],[]],
    ['癸','未',['未'],['乙','己'],[]],
  ] as const;
  for (const [index, [dayStem,monthBranch,branches,exposed,excluded]] of examples.entries()) {
    const input: Parameters<typeof evaluateSupplementaryMeetings>[0]={dayStem,monthBranch,branches:[...branches],exposed:[...exposed],complete:true};
    const at=(value:typeof input)=>evaluateSupplementaryMeetings(value)[index].status;
    assert.equal(at(input),'CONDITION_MATCHED');
    for(let missing=0;missing<branches.length;missing++) assert.equal(at({...input,branches:input.branches.filter((_,i)=>i!==missing)}),'NOT_MATCHED','必要支不可省略');
    for(const stem of excluded) assert.equal(at({...input,exposed:[...input.exposed,stem]}),'NOT_MATCHED','原文變而不失本格排除');
    for(const stem of exposed) assert.equal(at({...input,exposed:input.exposed.filter(s=>s!==stem)}),'NOT_MATCHED','不能省略必要透干');
    assert.equal(at({...input,complete:false}),'INSUFFICIENT_DATA');
    assert.equal(at({...input,dayStem:'庚'}),'NOT_MATCHED','不可外推到其他日干');
  }
  console.log('Supplementary source clauses: seven meeting/compatible cases, incomplete branches, exposure exclusions and missing data passed');
}

// 桃花年支補法：獨立十二支表與原日支法聯集，不依樣例日期。
{
 const base=calculateDualChart({birthDate:'1972-06-24',birthTime:'17:30',gender:'female',calendarType:'solar',timezone:'Asia/Taipei'});
 const table:Record<string,string>={子:'酉',丑:'午',寅:'卯',卯:'子',辰:'酉',巳:'午',午:'卯',未:'子',申:'酉',酉:'午',戌:'卯',亥:'子'};
 let n=0; for(const y of '子丑寅卯辰巳午未申酉戌亥')for(const b of '子丑寅卯辰巳午未申酉戌亥')for(const k of ['year','month','day','hour'] as const){
 const c=structuredClone(base.core);c.shenSha=[];c.pillars.year.earthlyBranch=y as any;assert(c.pillars[k]!=='UNKNOWN');c.pillars[k].earthlyBranch=b as any;
 const expected=table[c.pillars.year.earthlyBranch]===b || (k!=='day' && table[c.pillars.day.earthlyBranch]===b);
 const r=buildDualChartShenSha(c,base.bazi.professionalChart.traditionalInterpretationGate!,'female');
 assert.equal(r.byPillar[k].filter(h=>h.id==='taohua').length,expected?1:0,'union no duplicate');
 assert.equal(r.supplementaryMethods.find(m=>m.id==='taohua')!.matchedPillars.includes(k),table[c.pillars.year.earthlyBranch]===b);n++;
 }
 assert(base.specialStars.byPillar.hour.some(h=>h.id==='taohua'&&h.supplementaryOnly));
 assert(!base.specialStars.byPillar.hour.some(h=>h.id==='waiTaohua'),'do not expand old outer-peach rule');
 assert(base.specialStars.iching.state==='READY');
 assert(!base.specialStars.iching.items.some(h=>h.id==='taohua'),'do not borrow teacher wording');
 const c=structuredClone(base.core);c.shenSha=[];c.pillars.hour='UNKNOWN';const r=buildDualChartShenSha(c,base.bazi.professionalChart.traditionalInterpretationGate!,'female');
 assert(!r.byPillar.hour.length);assert.equal(r.supplementaryMethods.find(m=>m.id==='taohua')!.status,'PARTIAL');
 console.log('Peach year method: '+n+' combinations, union/unknown/teacher isolation passed');
}

// 官方隔角補法：十二年支只查日支，與原法取聯集，不污染原輸入。
{
 const base=calculateDualChart({birthDate:'1972-06-24',birthTime:'17:30',gender:'female',calendarType:'solar',timezone:'Asia/Taipei'});
 const expected:Record<string,string>={子:'卯',丑:'卯',寅:'午',卯:'午',辰:'午',巳:'酉',午:'酉',未:'酉',申:'子',酉:'子',戌:'子',亥:'卯'};
 let checks=0;
 for(const y of '子丑寅卯辰巳午未申酉戌亥') for(const d of '子丑寅卯辰巳午未申酉戌亥') {
  const c=structuredClone(base.core); c.shenSha=[]; c.pillars.year.earthlyBranch=y as any;c.pillars.day.earthlyBranch=d as any;
  const before=JSON.stringify(c); const r=buildDualChartShenSha(c,base.bazi.professionalChart.traditionalInterpretationGate!,'female');
  assert.equal(JSON.stringify(c),before);
  assert.deepEqual(r.supplementaryMethods.find(m=>m.id==='gejiao')!.matchedPillars,expected[y]===d?['day']:[]);
  assert.equal(r.byPillar.day.filter(h=>h.id==='gejiao').length,expected[y]===d?1:0);
  const oldTarget='子丑寅卯辰巳午未申酉戌亥'[('子丑寅卯辰巳午未申酉戌亥'.indexOf(d)+2)%12];
  for(const k of ['year','month','hour'] as const){assert(c.pillars[k]!=='UNKNOWN');assert.equal(r.byPillar[k].some(h=>h.id==='gejiao'),c.pillars[k].earthlyBranch===oldTarget);}
  c.pillars.hour='UNKNOWN'; const u=buildDualChartShenSha(c,base.bazi.professionalChart.traditionalInterpretationGate!,'female');
  assert.deepEqual(u.supplementaryMethods.find(m=>m.id==='gejiao')!.matchedPillars,expected[y]===d?['day']:[]);
  assert(!u.byPillar.hour.length); checks++;
 }
 const live=calculateDualChart({birthDate:'1990-01-08',birthTime:'17:30',gender:'female',calendarType:'solar',timezone:'Asia/Taipei'});
 assert(live.specialStars.byPillar.day.some(h=>h.id==='gejiao' && h.supplementaryOnly));
 assert(live.specialStars.iching.state==='READY');
 assert(!live.specialStars.iching.items.some(h=>h.id==='gejiao'),'new method must not borrow old-method teacher text');
 console.log('Gejiao year/day supplemental table: '+checks+' pairs, old-method union and unknown-hour passed');
}

// 子平真詮印13–14明文三組；不由財庫、十二運墓推補未見條文。
{
 const base=calculateDualChart({birthDate:'1972-06-24',birthTime:'17:30',gender:'female',calendarType:'solar',timezone:'Asia/Taipei'});
 const pairs:Record<string,string>={甲:'未',丙:'戌',壬:'辰'};
 let count=0;
 for(const stem of '甲乙丙丁戊己庚辛壬癸')for(const branch of '子丑寅卯辰巳午未申酉戌亥')for(const key of ['year','month','day','hour'] as const){
  const core=structuredClone(base.core);core.shenSha=[];core.dayMaster.stem=stem as any;
  const p=core.pillars[key];assert(p!=='UNKNOWN');p.earthlyBranch=branch as any;
  const r=buildDualChartShenSha(core,base.bazi.professionalChart.traditionalInterpretationGate!,'female');
  assert.equal(r.byPillar[key].filter(h=>h.id==='muku').length,pairs[stem]===branch?1:0);
  count++;
 }
 assert.deepEqual(base.specialStars.supplementaryMethods.find(m=>m.id==='muku')!.matchedPillars,['day']);
 assert.equal(base.specialStars.byPillar.day.filter(h=>h.id==='muku').length,1);
 assert(base.specialStars.iching.state==='READY');
 assert(!base.specialStars.iching.items.some(h=>h.id==='muku'),'no fabricated teacher reading');
 const c=structuredClone(base.core);assert(c.pillars.hour!=='UNKNOWN');
 for(const k of ['year','month','hour'] as const){assert(c.pillars[k]!=='UNKNOWN');c.pillars[k].earthlyBranch='戌';}
 let r=buildDualChartShenSha(c,base.bazi.professionalChart.traditionalInterpretationGate!,'female');
 assert.deepEqual(r.coverage.find(m=>m.id==='muku')!.matchedPillars,['hour','day','month','year'],'all matched columns retained');
 c.pillars.hour='UNKNOWN';r=buildDualChartShenSha(c,base.bazi.professionalChart.traditionalInterpretationGate!,'female');
 assert(!r.byPillar.hour.some(h=>h.id==='muku'));assert.equal(r.supplementaryMethods.find(m=>m.id==='muku')!.status,'PARTIAL');
 console.log(`Muku original-scan explicit three-pair method: ${count} checks, multi-column/unknown/teacher exclusion passed`);
}

// 原掃描印46–47：八專日時分列；陰陽煞不能錯當陰陽差錯或只取原文一種性別。
{
 const base=calculateDualChart({birthDate:'1972-06-24',birthTime:'17:30',gender:'female',calendarType:'solar',timezone:'Asia/Taipei'});
 const eight=new Set(['甲寅','乙卯','己未','丁未','庚申','辛酉','戊戌','癸丑']);
 const yinYang=new Set(['丙子','戊午']);
 let count=0;
 for(let i=0;i<60;i++) for(const gender of ['male','female'] as const) {
  const gz='甲乙丙丁戊己庚辛壬癸'[i%10]+'子丑寅卯辰巳午未申酉戌亥'[i%12];
  const core=structuredClone(base.core); core.shenSha=[]; assert(core.pillars.hour!=='UNKNOWN');
  for(const key of ['day','hour'] as const) {const pillar=core.pillars[key];assert(pillar!=='UNKNOWN');pillar.heavenlyStem=gz[0] as typeof pillar.heavenlyStem;pillar.earthlyBranch=gz[1] as typeof pillar.earthlyBranch;pillar.ganZhi=gz;}
  const before=JSON.stringify(core);
  const result=buildDualChartShenSha(core,base.bazi.professionalChart.traditionalInterpretationGate!,gender);
  assert.equal(JSON.stringify(core),before);
  assert.deepEqual(result.supplementaryPillarMethods.find(m=>m.id==='bazhuan')!.matchedPillars,eight.has(gz)?['hour']:[]);
  assert.deepEqual(result.supplementaryPillarMethods.find(m=>m.id==='yinyangSha')!.matchedPillars,yinYang.has(gz)?['day']:[]);
  assert.equal(result.byPillar.hour.filter(h=>h.id==='bazhuan').length,eight.has(gz)?1:0);
  assert.equal(result.byPillar.day.filter(h=>h.id==='yinyangSha').length,yinYang.has(gz)?1:0);
  for(const key of ['year','month','hour'] as const) assert(!result.byPillar[key].some(h=>h.id==='yinyangSha'));
  // Existing day-based 八專 is still calculated independently.
  assert.equal(result.byPillar.day.filter(h=>h.id==='bazhuan').length,eight.has(gz)?1:0);
  const old=buildDualChartShenSha(core,base.bazi.professionalChart.traditionalInterpretationGate!,gender,undefined,false);
  for(const key of ['year','month','day','hour'] as const) for(const hit of old.byPillar[key]) assert(result.byPillar[key].some(h=>h.id===hit.id && h.name===hit.name));
  assert.equal(old.supplementaryPillarMethods.length,0,'annual opt-out');
  count++;
 }
 const unknown=structuredClone(base.core);unknown.pillars.hour='UNKNOWN';
 const r=buildDualChartShenSha(unknown,base.bazi.professionalChart.traditionalInterpretationGate!,'female');
 assert.equal(r.supplementaryPillarMethods.find(m=>m.id==='bazhuan')!.status,'BLOCKED_DATA');
 assert(!r.byPillar.hour.some(h=>h.id==='bazhuan'));
 assert.equal(r.supplementaryPillarMethods.find(m=>m.id==='yinyangSha')!.status,'NOT_MATCHED');
 console.log(`original-scan pillar methods: ${count} full-cycle/gender cases, original union and unknown passed`);
}


// 三命通會卷三印44／PDF186：日支查時支，明文排除子午互見。
{
 const s=calculateDualChart({birthDate:'1972-06-24',birthTime:'17:30',gender:'female',calendarType:'solar',timezone:'Asia/Taipei'});
 const targets:Record<string,string>={丑:'亥',寅:'戌',卯:'酉',辰:'申',巳:'未',未:'巳',申:'辰',酉:'卯',戌:'寅',亥:'丑'};
 for(const d of '子丑寅卯辰巳午未申酉戌亥') for(const h of '子丑寅卯辰巳午未申酉戌亥') {
  const c=structuredClone(s.core);c.shenSha=[];c.pillars.day.earthlyBranch=d as typeof c.pillars.day.earthlyBranch;assert(c.pillars.hour!=='UNKNOWN');c.pillars.hour.earthlyBranch=h as typeof c.pillars.hour.earthlyBranch;
  const r=buildDualChartShenSha(c,s.bazi.professionalChart.traditionalInterpretationGate!,'female');
  assert.deepEqual(r.supplementaryMethods.find(x=>x.id==='tiantu')!.matchedPillars,targets[d]===h?['hour']:[]);
  for(const k of ['year','month','day'] as const)assert(!r.byPillar[k].some(x=>x.id==='tiantu'),'never attach day/hour relation to other columns');
 }
 const c=structuredClone(s.core);c.shenSha=[];c.pillars.hour='UNKNOWN';
 const r=buildDualChartShenSha(c,s.bazi.professionalChart.traditionalInterpretationGate!,'female');
 assert.equal(r.coverage.find(x=>x.id==='tiantu')!.status,'BLOCKED_DATA');assert(!r.raw.some(x=>x.id==='tiantu'));
 console.log('Tiantu original-scan 144 day/hour pairs + unknown time passed');
}

// 2026-12-04 independent official condition tables: all anchors × branches × columns.
{
  const sample=calculateDualChart({birthDate:'1972-06-24',birthTime:'17:30',gender:'female',calendarType:'solar',timezone:'Asia/Taipei'});
  const anchors={huagai:{寅:['戌'],卯:['未'],辰:['辰'],巳:['丑'],午:['戌'],未:['未'],申:['辰'],酉:['丑'],戌:['戌'],亥:['未'],子:['辰'],丑:['丑']},fuxing:{甲:['寅'],乙:['丑','亥'],丙:['子','戌'],丁:['酉'],戊:['申'],己:['未'],庚:['午'],辛:['巳'],壬:['辰'],癸:['卯']}};
  const keys=['year','month','day','hour'] as const;
  let cases=0;
  for(const id of ['huagai','fuxing'] as const) for(const [anchor,targets] of Object.entries(anchors[id])) for(const branch of '子丑寅卯辰巳午未申酉戌亥') for(const key of keys) {
    const core=structuredClone(sample.core); core.shenSha=[];
    if(id==='huagai') core.pillars.month.earthlyBranch=anchor as typeof core.pillars.month.earthlyBranch;
    else core.dayMaster.stem=anchor as typeof core.dayMaster.stem;
    const p=core.pillars[key]; assert(p!=='UNKNOWN'); p.earthlyBranch=branch as typeof p.earthlyBranch;
    // Mutating the month target also changes the month anchor; calculate independent expectation accordingly.
    const actualAnchor=id==='huagai'?core.pillars.month.earthlyBranch:anchor;
    const expected=(anchors[id] as Record<string,string[]>)[actualAnchor].includes(branch);
    const before=JSON.stringify(core);
    const result=buildDualChartShenSha(core,sample.bazi.professionalChart.traditionalInterpretationGate!,'female');
    assert.equal(result.supplementaryMethods.find(m=>m.id===id)!.matchedPillars.includes(key),expected,`${id}/${actualAnchor}/${key}/${branch}`);
    assert.equal(JSON.stringify(core),before,'shared core unchanged');
    assert.equal(result.byPillar[key].filter(h=>h.id===id).length,expected?1:0,'no duplicate same-column hit'); cases++;
  }
  assert.deepEqual(sample.specialStars.supplementaryMethods.filter(m=>['huagai','fuxing'].includes(m.id)).map(m=>[m.id,m.matchedPillars]),[['huagai',['day']],['fuxing',['day','year']]]);
  assert.equal(sample.bazi.professionalChart.structurePattern.primaryPattern,'陽刃格','1972 丙午月紙本：陽刃格（2026-12-06 校準）');
  assert.equal(sample.supplementaryPattern.text,'陽刃格（月令條件）');
  assert.equal(sample.supplementaryPattern.legacyStatus,'CLASSIFIED_PENDING_FORMATION');
  assert.equal(sample.supplementaryPattern.status,'CALCULATED');
  assert.equal(sample.supplementaryPattern.detailText,'陽刃格（月令條件）（成格待判定）');
  assert.equal(sample.supplementaryPattern.displayText,'陽刃格');
  assert.equal(sample.supplementaryPattern.formationStatus,'UNRESOLVED');
  assert.equal(sample.supplementaryPattern.sourceStatus,'PENDING_POOL');
  for(const [birthDate,birthTime,gender] of [['1974-06-28','18:00','male'],['1987-08-12','08:00','female']]) {
    const other=calculateDualChart({birthDate,birthTime,gender,calendarType:'solar',timezone:'Asia/Taipei'});
    assert.equal(other.supplementaryPattern.legacyStatus,'CLASSIFIED_PENDING_FORMATION');
    assert.equal(other.supplementaryPattern.status,'CALCULATED');
    if(birthDate==='1974-06-28')assert.equal(other.supplementaryPattern.classificationBasis,'FOUR_CARDINAL_BASE_UNEXPOSED');
    assert.equal(other.supplementaryPattern.text,'正官格','1974四正午月主氣丁正官；1987申藏戊單透正官');
    assert.equal(other.supplementaryPattern.label,'補充判格');
    assert.equal(other.supplementaryPattern.detailText,'正官格（成格待判定）');
    assert.equal(other.supplementaryPattern.displayText,'正官格');
    assert(!other.supplementaryPattern.displayText.startsWith('（'),'分類空缺必須回傳狀態，不可只剩括號');
    if(other.supplementaryPattern.text) assert(other.supplementaryPattern.displayText.startsWith(other.supplementaryPattern.text),'API顯示必須保留分類名稱');
  }
  // 雜氣兼透不按年時先後刪掉另一透干；只分類，不斷成格。
  const mixedInput={birthDate:'1965-07-23',birthTime:'10:00',gender:'male',calendarType:'solar',timezone:'Asia/Taipei'};
  const mixedPattern=calculateDualChart(mixedInput);
  assert.equal(mixedPattern.bazi.professionalChart.structurePattern.primaryPattern,'正官格');
  assert.equal(mixedPattern.supplementaryPattern.text,'正印格、正官格');
  assert.equal(mixedPattern.supplementaryPattern.detailText,'正印格、正官格（成格待判定）');
  assert.equal(mixedPattern.supplementaryPattern.displayText,'正印格、正官格');
  assert.deepEqual(calculateDualChart(mixedInput).supplementaryPattern,mixedPattern.supplementaryPattern,'same input deterministic after another person');
  assert.throws(()=>calculateDualChart({...mixedInput,timeUnknown:true}),/時辰/,'unknown hour never filled for classification');
  for(const column of sample.specialStars.card.columns) for(const hit of column.hits.filter(h=>h.id==='fuxing'||(h.id==='huagai'&&column.pillar==='day'))) {
    assert.equal(hit.reference,true,'source status retained in backend'); assert.equal(hit.displayOnlyName,true,'new customer hit shows name only'); assert.equal(hit.anchor,''); assert.equal(hit.tone,null);
  }
  const unknown=structuredClone(sample.core); unknown.pillars.hour='UNKNOWN'; unknown.shenSha=unknown.shenSha.filter(h=>!h.evidence.startsWith('HOUR '));
  const partial=buildDualChartShenSha(unknown,sample.bazi.professionalChart.traditionalInterpretationGate!,'female');
  assert.equal(partial.supplementaryMethods.find(m=>m.id==='gejiao')!.status,'NOT_MATCHED');
  assert.deepEqual(partial.supplementaryMethods.find(m=>m.id==='gejiao')!.unknownPillars,[]);
  assert(partial.supplementaryMethods.filter(m=>m.id!=='gejiao').every(m=>m.status==='PARTIAL'&&m.unknownPillars.includes('hour')));
  assert.equal(partial.byPillar.hour.length,0);
  const blocked=buildDualChartShenSha(sample.core,sample.bazi.professionalChart.traditionalInterpretationGate!,'female',{passed:false,mismatches:['test']});
  assert(blocked.supplementaryMethods.every(m=>m.status==='BLOCKED_CORE'&&m.matchedPillars.length===0));
  const legacy=buildDualChartShenSha(sample.core,sample.bazi.professionalChart.traditionalInterpretationGate!,'female',undefined,false);
  assert.equal(legacy.supplementaryMethods.length,0,'annual caller disables natal-only methods');
  for(const key of keys) assert.deepEqual(sample.specialStars.byPillar[key].filter(h=>!h.supplementaryOnly).map(h=>[h.id,h.ruleVersion]),legacy.byPillar[key].map(h=>[h.id,h.ruleVersion]),'existing hits retained');
  console.log(`supplementary natal methods: ${cases} anchor/branch/column checks + actual 1972, unknown, blocked, original preservation passed`);
}

// Independent transcription of the four additional official condition tables.
{
  const sample=calculateDualChart({birthDate:'1972-06-24',birthTime:'17:30',gender:'female',calendarType:'solar',timezone:'Asia/Taipei'});
  const tables={taijiGuiren:{甲:'子午',乙:'子午',丙:'卯酉',丁:'卯酉',戊:'丑辰未戌',己:'丑辰未戌',庚:'寅亥',辛:'寅亥',壬:'巳申',癸:'巳申'},tianguan:{甲:'未',乙:'辰',丙:'巳',丁:'酉',戊:'戌',己:'卯',庚:'亥',辛:'申',壬:'寅',癸:'午'},jiedu:{甲:'巳',乙:'未',丙:'巳',丁:'未',戊:'巳',己:'未',庚:'亥',辛:'丑',壬:'亥',癸:'丑'},qiuyu:{子:'午',丑:'卯',寅:'子',卯:'酉',辰:'午',巳:'卯',午:'子',未:'酉',申:'午',酉:'卯',戌:'子',亥:'酉'}};
  const keys=['year','month','day','hour'] as const;let count=0;
  for(const id of ['taijiGuiren','tianguan','jiedu','qiuyu'] as const) for(const anchor of Object.keys(tables[id])) for(const branch of '子丑寅卯辰巳午未申酉戌亥') for(const key of keys) {
    const core=structuredClone(sample.core);core.shenSha=[];
    if(id==='qiuyu') {core.pillars.year.earthlyBranch=anchor as typeof core.pillars.year.earthlyBranch;core.pillars.day.earthlyBranch=anchor as typeof core.pillars.day.earthlyBranch;} else core.dayMaster.stem=anchor as typeof core.dayMaster.stem;
    const p=core.pillars[key];assert(p!=='UNKNOWN');p.earthlyBranch=branch as typeof p.earthlyBranch;
    const table=tables[id] as Record<string,string>;
    const targets=id==='qiuyu'?table[core.pillars.year.earthlyBranch]+table[core.pillars.day.earthlyBranch]:table[anchor];
    const result=buildDualChartShenSha(core,sample.bazi.professionalChart.traditionalInterpretationGate!,'female');
    const hits=result.byPillar[key].filter(h=>h.id===id);
    assert.equal(hits.length,targets.includes(branch)?1:0,`${id}/${anchor}/${key}/${branch}`);
    if(hits.length) {assert(hits[0].supplementaryOnly);assert(hits[0].supplementaryEvidence?.every(e=>e.sourceUrl.startsWith('https://suimei.starcrawler.net/word/')));}
    count++;
  }
  assert.deepEqual(sample.specialStars.supplementaryMethods.filter(m=>m.id==='qiuyu').map(m=>[m.anchorKey,m.matchedPillars]),[['year',['month']],['day',['year']]]);
  console.log(`additional official catalog tables: ${count} checks passed`);
}

// 問真指定參考表的獨立抄表期望；合成四柱只測查表契約，不冒充真實出生排盤。
{
  const sample = calculateDualChart({birthDate:'1987-08-12',birthTime:'08:00',gender:'female',calendarType:'solar',timezone:'Asia/Taipei'});
  const table = {寅:'丑',卯:'未',辰:'寅',巳:'申',午:'卯',未:'酉',申:'辰',酉:'戌',戌:'巳',亥:'亥',子:'午',丑:'子'};
  const keys = ['year','month','day','hour'] as const;
  let count = 0;
  for (const [month,target] of Object.entries(table)) for (let mask=0;mask<8;mask++) {
    const core = structuredClone(sample.core);
    // Synthetic pillar fixtures must not carry the original chart's precomputed hit.
    core.shenSha = core.shenSha.filter(x=>x.id!=='xueren');
    const other = target === '子' ? '丑' : '子';
    core.pillars.month.earthlyBranch = month as typeof core.pillars.month.earthlyBranch;
    for (const [i,key] of (['year','day','hour'] as const).entries()) { const pillar=core.pillars[key]; assert(pillar !== 'UNKNOWN'); pillar.earthlyBranch = (mask & (1<<i) ? target : other) as typeof core.pillars.month.earthlyBranch; }
    const secondTable: Record<string,string> = {子:'戌',丑:'酉',寅:'申',卯:'未',辰:'午',巳:'巳',午:'辰',未:'卯',申:'寅',酉:'丑',戌:'子',亥:'亥'};
    const expected = keys.filter(key=>{ const pillar=core.pillars[key]; return pillar !== 'UNKNOWN' && [target,secondTable[core.pillars.year.earthlyBranch],secondTable[core.pillars.day.earthlyBranch]].includes(pillar.earthlyBranch); }).sort();
    const result = buildDualChartShenSha(core,sample.bazi.professionalChart.traditionalInterpretationGate!,'female',{passed:true,mismatches:[]});
    assert.deepEqual(result.coverage.find(x=>x.id==='xueren')!.matchedPillars.slice().sort(),expected);
    assert.deepEqual(keys.filter(key=>result.byPillar[key].some(x=>x.id==='xueren')).sort(),expected);
    assert.deepEqual(result.card.columns.filter(col=>col.hits.some(x=>x.id==='xueren')).map(col=>col.pillar).sort(),expected);
    for(const key of keys) assert.equal(result.byPillar[key].filter(x=>x.id==='xueren').length,expected.includes(key)?1:0);
    count++;
  }
  assert.deepEqual(sample.specialStars.coverage.find(x=>x.id==='xueren')!.matchedPillars.slice().sort(),['day','hour']);
  assert.deepEqual(sample.specialStars.bloodbladeMethods[0].matchedPillars,['hour']);
  const unknown=structuredClone(sample.core); unknown.pillars.hour='UNKNOWN';
  const unknownResult=buildDualChartShenSha(unknown,sample.bazi.professionalChart.traditionalInterpretationGate!,'female',{passed:true,mismatches:[]});
  assert(!unknownResult.byPillar.hour.some(x=>x.id==='xueren'));
  assert(unknownResult.bloodbladeMethods.every(x=>x.unknownPillars.includes('hour')));
  const blocked=buildDualChartShenSha(sample.core,sample.bazi.professionalChart.traditionalInterpretationGate!,'female',{passed:false,mismatches:[]});
  assert(blocked.bloodbladeMethods.every(x=>x.status==='BLOCKED_CORE' && x.matchedPillars.length===0));
  for(const [anchor,target] of Object.entries({子:'戌',丑:'酉',寅:'申',卯:'未',辰:'午',巳:'巳',午:'辰',未:'卯',申:'寅',酉:'丑',戌:'子',亥:'亥'})) for(const key of ['year','day'] as const) {
    const core=structuredClone(sample.core); assert(core.pillars.hour!=='UNKNOWN');
    core.pillars[key].earthlyBranch=anchor as typeof core.pillars.year.earthlyBranch;
    core.pillars.hour.earthlyBranch=target as typeof core.pillars.year.earthlyBranch;
    const result=buildDualChartShenSha(core,sample.bazi.professionalChart.traditionalInterpretationGate!,'female',{passed:true,mismatches:[]});
    const method=result.bloodbladeMethods.find(x=>x.anchor===key)!;
    assert.equal(method.target,target); assert(method.matchedPillars.includes('hour'));
    assert(result.byPillar.hour.find(x=>x.id==='xueren')!.rule.includes(method.version));
  }
  const noHit=calculateDualChart({birthDate:'1991-02-15',birthTime:'08:00',gender:'male',calendarType:'solar',timezone:'Asia/Taipei'});
  assert(noHit.specialStars.bloodbladeMethods.every(x=>x.status==='NOT_MATCHED'));
  const secondOnly=calculateDualChart({birthDate:'1965-07-23',birthTime:'10:00',gender:'male',calendarType:'solar',timezone:'Asia/Taipei'});
  assert.deepEqual(secondOnly.specialStars.coverage.find(x=>x.id==='xueren')!.matchedPillars.slice().sort(),['hour','year']);
  assert.equal(secondOnly.specialStars.bloodbladeMethods[0].status,'NOT_MATCHED');
  const overlap=structuredClone(sample.core);
  for(const key of keys) { const pillar=overlap.pillars[key]; assert(pillar!=='UNKNOWN'); pillar.earthlyBranch='亥'; }
  const overlapResult=buildDualChartShenSha(overlap,sample.bazi.professionalChart.traditionalInterpretationGate!,'female',{passed:true,mismatches:[]});
  for(const key of keys) {
    assert.equal(overlapResult.byPillar[key].filter(x=>x.id==='xueren').length,1);
    const hit=overlapResult.byPillar[key].find(x=>x.id==='xueren')!;
    assert(hit.rule.includes('WENZHEN_XUEREN_REFERENCE_20261130_V1') && hit.rule.includes('STARCRAWLER_XUEREN_REFERENCE_20261203_V1'));
  }
  assert(!('items' in sample.specialStars.iching && sample.specialStars.iching.items.some(x=>x.id==='xueren')),'無核定老師話術不可借用羊刃');
  console.log(`bloodblade: ${count} twelve-month/multi-pillar combinations preserve every matched pillar`);
}

const names = (birthDate: string, birthTime: string, gender: 'male' | 'female') => {
  const r = calculateDualChart({ birthDate, birthTime, gender, calendarType: 'solar', timezone: 'Asia/Taipei' });
  const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0,10).split('-').map(Number);
  const current = flowYearAt(today[0], today[1], today[2]);
  assert.deepEqual(r.annual.map(a => a.year), Array.from({length:15}, (_,i) => current - 7 + i), '15格當年居中');
  for (const a of r.annual) assert.equal(a.age, a.year - Number(birthDate.slice(0,4)) + 1, '原虛歲契約不變');
  // 紙本既有2026–2040期望仍逐年驗證；不因展示窗口縮移而刪除較遠年份測例。
  return flowYears(r.core.dayMaster.stem, 2026, 15).map(a => `${a.year}${buildAnnualShenSha(r.core, r.bazi.professionalChart.traditionalInterpretationGate!, {passed:true,mismatches:[]}, a.ganZhi, gender)?.name ?? '無'}`);
};

// 紙本一：1974-06-28 18:00 男（甲寅年）流年 2026–2034（2026 白虎、2027 龍德、2028 歲破、2029 死符、2030 五鬼、2031 太陰、2032 喪門、2033 太陽、2034 太歲）
const male = names('1974-06-28', '18:00', 'male');
assert.deepEqual(male.slice(0, 9), ['2026五鬼', '2027死符', '2028歲破', '2029龍德', '2030白虎', '2031福德', '2032天狗', '2033病符', '2034太歲'], 'paper 1974 male（紙本 2023–2037，欄位由右往左）');

// 紙本二：1987-08-12 08:00 女（丁卯年）流年 2026–2029（太陰、五鬼、小耗＝本站死符、歲破）
const female = names('1987-08-12', '08:00', 'female');
assert.deepEqual(female.slice(0, 4), ['2026太陰', '2027五鬼', '2028死符', '2029歲破'], 'paper 1987 female');
assert.equal(female[9], '2035太歲', '2035 乙卯年＝本命年支 → 太歲');

console.log('annual shensha paper golden: ok');

// A→B→A：核對完整判讀資料與四柱不串人；不把當前值當獨立取法真值。
{
  const input = { birthDate: '1987-08-12', birthTime: '08:00', gender: 'female' as const, calendarType: 'solar' as const, timezone: 'Asia/Taipei' };
  // 請求稽核ID會隨次數改變；核對完整命理資料，僅排除這兩種執行識別。
  const chartData = (chart: unknown) => JSON.parse(JSON.stringify(chart, (key, value) =>
    key === 'calculationId' || key === 'professionalResultId' ? undefined : value));
  const first = chartData(calculateDualChart(input).bazi.professionalChart);
  calculateDualChart({ ...input, birthDate: '1974-06-28', birthTime: '18:00', gender: 'male' });
  assert.deepEqual(chartData(calculateDualChart(input).bazi.professionalChart), first, 'A→B→A 後端不可沿用他人判讀');
  const strengths = new Set<string>();
  for (const year of [1974, 1987, 1990, 2000]) {
    for (const month of ['02', '05', '08', '11']) {
      const p = calculateDualChart({ ...input, birthDate: `${year}-${month}-12` }).bazi.professionalChart as any;
      const g = p.gods;
      strengths.add(p.strengthAnalysis.verdict);
      assert.deepEqual(new Set([g.usefulGod, g.joyGod, g.avoidGod, g.enemyGod, g.neutralGod]), new Set(['金', '木', '水', '火', '土']), '五神必須完整互斥');
    }
  }
  assert.deepEqual(strengths, new Set(['偏弱', '中和', '偏旺']), '互斥測例必須涵蓋三種強弱分支');
  console.log('reading repeat / person isolation / five-god partition: ok');
}

// 農曆閏月要寫繁體「閏」，不得出現簡體「闰」（1987-08-12 ＝ 農曆閏六月十八）。
{
  const r = calculateDualChart({ birthDate: '1987-08-12', birthTime: '08:00', gender: 'female', calendarType: 'solar', timezone: 'Asia/Taipei' });
  const lunarDate = (r.bazi.professionalChart as { calendar?: { lunarDate?: string } }).calendar?.lunarDate ?? '';
  assert.ok(lunarDate.includes('閏六月') && !lunarDate.includes('闰'), `lunar date shows 閏: ${lunarDate}`);
  console.log('lunar leap month traditional char: ok');
}

// 旺衰、格局、喜用忌（本派固定取法：同黨占比法、透干取格；2026-11-26）。紙本 1987-08-12 08:00 女：身弱、正官格、喜用水金、忌火土。
{
  const r = calculateDualChart({ birthDate: '1987-08-12', birthTime: '08:00', gender: 'female', calendarType: 'solar', timezone: 'Asia/Taipei' });
  const pc = r.bazi.professionalChart as any;
  assert.equal(pc.strengthAnalysis.verdict, '偏弱', '1987 female: 身弱');
  assert.equal(pc.structurePattern.primaryPattern, '正官格', '1987 female: 月令申藏戊透月干→正官格');
  assert.deepEqual([pc.gods.joyGod, pc.gods.usefulGod], ['水', '金'], '1987 female: 喜用水金');
  assert.equal(pc.gods.avoidGod, '火', '1987 female: 忌神含火（紙本火土，本站五神定義另列仇神木、閒神土）');
  // 紙本一：1974-06-28 18:00 男——偏弱、正官格（既有參考：喜金、用土、忌木）
  const m = calculateDualChart({ birthDate: '1974-06-28', birthTime: '18:00', gender: 'male', calendarType: 'solar', timezone: 'Asia/Taipei' });
  const mp = m.bazi.professionalChart as any;
  assert.deepEqual([mp.strengthAnalysis.verdict, mp.structurePattern.primaryPattern, mp.gods.joyGod, mp.gods.usefulGod, mp.gods.avoidGod], ['偏弱', '正官格', '金', '土', '木'], '1974 male paper');
  console.log('strength / pattern / gods vs paper: ok');
}

// 1937命理探原印44–46：中氣進月；時辰代表值不能變成確定命宮。
{
 const input={birthDate:'1965-07-23',gender:'male',calendarType:'solar',timezone:'Asia/Taipei'};
 const exact=(birthTime:string)=>calculateDualChart({...input,birthTime});
 assert.equal(exact('09:48').core.mingGong,'辛巳');
 assert.equal(exact('09:49').core.mingGong,'庚辰');
 assert.equal(exact('10:00').core.mingGong,'庚辰');
 const uncertain=calculateDualChart({...input,birthTime:'09:30',birthHourBranch:'si'});
 assert.equal(uncertain.core.mingGongResolution.state,'AMBIGUOUS');
 assert.deepEqual(uncertain.core.mingGongResolution.candidates,['辛巳','庚辰']);
 assert.deepEqual(uncertain.core.pillars,exact('09:30').core.pillars,'只修命宮，不重排四柱');
 assert.equal(calculateDualChart({...input,birthDate:'1987-08-12',birthTime:'08:00',gender:'female'}).core.mingGong,'乙巳');
 console.log('minggong middle-term exact/uncertain/unchanged pillars: ok');
}

// 紙本三：1965-07-23 10:00 男（乙巳年）流年 2012–2026 順排（紙本 2018「小耗」＝本站同位名「死符」）、格局、亡神。
{
  const r = calculateDualChart({ birthDate: '1965-07-23', birthTime: '10:00', gender: 'male', calendarType: 'solar', timezone: 'Asia/Taipei' });
  const gate = r.bazi.professionalChart.traditionalInterpretationGate!;
  assert.deepEqual(flowYears(r.core.dayMaster.stem, 2012, 15).map(a => buildAnnualShenSha(r.core, gate, { passed: true, mismatches: [] }, a.ganZhi, 'male')?.name),
    ['病符', '太歲', '太陽', '喪門', '太陰', '五鬼', '死符', '歲破', '龍德', '白虎', '福德', '天狗', '病符', '太歲', '太陽'], 'paper 1965 male');
  assert.equal((r.bazi.professionalChart as any).structurePattern.primaryPattern, '正官格', '1965 male: 年干透乙');
  assert.deepEqual(r.specialStars.coverage.find(x => x.id === 'wangshen')!.matchedPillars.slice().sort(), ['hour', 'year'], '1965 male: 日支起亡神');
  console.log('1965 paper annual / pattern / wangshen: ok');
}
// 完整性而非原典認證：每種出生年支的十二年度均須有唯一位置，不能漏項或重複填同名。
{
 const branches=[...'子丑寅卯辰巳午未申酉戌亥'];
 for(const natal of branches) {
  const cycle=branches.map(flow=>annualTwelveAt(natal,flow,'male')!);
  assert.equal(new Set(cycle.map(x=>x.position)).size,12);
  assert.equal(new Set(cycle.map(x=>x.name)).size,12);
  assert.equal(annualTwelveAt(natal,natal)?.name,'太歲');
  for(const flow of branches) assert.deepEqual(annualTwelveAt(natal,flow,'male'),annualTwelveAt(natal,flow,'female'),'V6依出生年陰陽，性別不得讀取舊V5方向');
 }
 assert.equal(annualTwelveAt('未知','子'),null);
 assert.equal(annualTwelveAt('子','未知'),null);
 console.log('annual V6: 144 positions, both genders, invalid input: ok (not source certification)');
}

// 紙本一：1965-07-23 10:00 男，日柱要有福德、時柱要有伏吟（只加不減：本站原有神煞仍保留）。
{
  const r = calculateDualChart({ birthDate: '1965-07-23', birthTime: '10:00', gender: 'male', calendarType: 'solar', timezone: 'Asia/Taipei' });
  const names = (k: 'year' | 'month' | 'day' | 'hour') => r.specialStars.byPillar[k].map((s: any) => s.name);
  assert.ok(names('day').includes('福德'), '1965 male: 日柱福德');
  assert.ok(names('hour').includes('伏吟'), '1965 male: 時柱伏吟');
  assert.ok(names('day').includes('披麻') && names('month').includes('攀鞍'), '只加不減：原有神煞保留');
  const w = calculateDualChart({ birthDate: '1987-08-12', birthTime: '08:00', gender: 'female', calendarType: 'solar', timezone: 'Asia/Taipei' });
  assert.ok(!['year', 'month', 'day'].some(k => w.specialStars.byPillar[k as 'year'].some((s: any) => s.name === '福德' || s.name === '伏吟')), '1987 female: 無福德伏吟');
  console.log('paper 福德/伏吟 added: ok');
  assert.deepEqual(w.specialStars.bloodbladeMethods[0].matchedPillars,['hour'],'申月查辰只落時柱，不補日柱');
  assert.deepEqual(r.specialStars.bloodbladeMethods[0].matchedPillars,[],'未月查酉，本例四柱無酉');
  assert.ok(w.baziSourceGuide.sections.find(x=>x.title==='血刃與月空')!.text.includes('本盤月支申，查表地支為辰；符合柱位：時柱。'));
  assert.ok(r.baziSourceGuide.sections.find(x=>x.title==='血刃與月空')!.text.includes('本盤月支未，查表地支為酉；符合柱位：無。'));
}

// 1972-06-24 18:00 紙本（丙日午月）：身強、喜用土金、忌火、格局陽刃格、天運木
{
  const r: any = calculateDualChart({ birthDate: '1972-06-24', birthTime: '18:00', gender: 'male', calendarType: 'solar', timezone: 'Asia/Taipei' });
  const pc = r.bazi.professionalChart;
  assert.equal(pc.strengthAnalysis.verdict, '偏旺');
  assert.equal(pc.structurePattern.primaryPattern, '陽刃格');
  assert.deepEqual([pc.gods.joyGod, pc.gods.usefulGod].sort(), ['土', '金']);
  assert.equal(pc.gods.avoidGod, '火');
  assert.equal(r.tianYun?.element, '木');
  console.log('1972 paper strength / pattern / gods: ok');
}

// 1972-06-24 18:00 紙本逐柱特星神煞（只增不減：紙本有的後端一定要有）
{
  const r: any = calculateDualChart({ birthDate: '1972-06-24', birthTime: '18:00', gender: 'male', calendarType: 'solar', timezone: 'Asia/Taipei' });
  const names = (k: string) => (r.specialStars.byPillar[k] ?? []).map((h: any) => h.name);
  const must: Record<string, string[]> = {
    year: ['月破', '飛刃', '血刃', '隔角'],
    month: ['歲破', '災煞', '月德', '羊刃', '將星'],
    day: ['天狗', '血刃', '寡宿', '月德', '墓庫', '華蓋', '福星貴人'],
    hour: ['天喜', '福德', '桃花', '天乙貴人'],
  };
  for (const [k, list] of Object.entries(must)) for (const n of list) assert.ok(names(k).includes(n), `1972 紙本 ${k} 柱應有 ${n}，實際 ${names(k).join('、')}`);
  console.log('1972 paper special stars by pillar: ok');
}

// 起運年齡對紙本：1974-06-28 男「3年0個月又11天」、1972-06-24 女「6年3個月又8天」，首運與年齡區間一致
for (const [d, g, y, mo, dd, first, ages] of [['1974-06-28', 'male', 3, 0, 11, '辛未', '4-13歲'], ['1972-06-24', 'female', 6, 3, 8, '乙巳', '7-16歲']] as const) {
  const r: any = calculateDualChart({ birthDate: d, birthTime: '18:00', gender: g, calendarType: 'solar', timezone: 'Asia/Taipei' });
  const meta = r.bazi.professionalChart.daYunMeta ?? r.bazi.luckCycles.daYunMeta;
  assert.deepEqual([meta.startAgeYears, meta.startAgeMonths, meta.startAgeDays], [y, mo, dd], d + ' 起運');
  const c0 = r.bazi.luckCycles.cycles?.[0] ?? r.bazi.luckCycles[0];
  assert.equal(c0.pillar, first); assert.equal(c0.ageRange, ages);
}
console.log('luck start age vs paper: ok');

// 子時換日與立春分秒邊界（對照獨立套件 lunar-typescript，晚子時日柱不換日）：
for (const [d, t, want] of [
  ['1990-05-05', '23:30', '庚午／庚辰／庚午／戊子'], ['1990-05-06', '00:30', '庚午／庚辰／辛未／戊子'],
  ['2024-02-04', '16:00', '癸卯／乙丑／戊戌／庚申'], ['2024-02-04', '17:30', '甲辰／丙寅／戊戌／辛酉'],
] as const) {
  const r: any = calculateDualChart({ birthDate: d, birthTime: t, gender: 'male', calendarType: 'solar', timezone: 'Asia/Taipei' });
  const p = r.core.pillars;
  assert.equal(['year', 'month', 'day', 'hour'].map(k => p[k].ganZhi).join('／'), want, `${d} ${t}`);
}
// 海外時區：基礎版明確拒絕，不得默默當成台灣時間算出四柱
assert.throws(() => calculateDualChart({ birthDate: '1990-05-05', birthTime: '08:00', gender: 'male', calendarType: 'solar', timezone: 'America/New_York' }), /台灣標準時間/);
console.log('zi-hour / lichun boundary / overseas rejection: ok');

// 干支合沖刑害對紙本：1972 女（丁壬合、丙壬剋/沖、午子沖、酉戌害、午戌半三合）與 1974 男（乙庚合、甲庚剋/沖、午子沖、寅午半三合）
for (const [d, g, want] of [
  ['1972-06-24', 'female', ['丁壬合木', '丙壬相沖', '子午相沖', '酉戌相害', '午戌半三合火局']],
  ['1974-06-28', 'male', ['乙庚合金', '甲庚相沖', '子午相沖', '寅午半三合火局']],
] as const) {
  const r: any = calculateDualChart({ birthDate: d, birthTime: '18:00', gender: g, calendarType: 'solar', timezone: 'Asia/Taipei' });
  const have = new Set(r.bazi.professionalChart.interactions.map((x: any) => x.interactionType));
  for (const w of want) assert.ok(have.has(w), `${d} 紙本有「${w}」，後端應有；實際 ${[...have].join('、')}`);
}
console.log('stem/branch interactions vs paper: ok');
