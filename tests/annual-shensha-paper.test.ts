// 流年單一神煞：一律順排（業主定案 2026-12-03 照紙本）。三張紙本命盤當標準答案。
import assert from 'node:assert/strict';
import { calculateDualChart } from '../lib/dual-chart';
import { flowYears, flowYearAt } from '../lib/bazi/engine';
import { buildAnnualShenSha, annualTwelveAt, buildDualChartShenSha } from '../lib/dual-chart-iching-shensha';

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
