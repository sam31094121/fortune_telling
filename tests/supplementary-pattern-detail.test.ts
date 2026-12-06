// 補充判格後端狀態契約：只顯真實格名，來源與完整成格狀態留後端。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculateDualChart, calculateSupplementaryPattern, resolveSupplementaryPatternStatus, evaluateSupplementaryNatalContinuations } from '../lib/dual-chart';

const sp = (birthDate: string, birthTime: string, gender: 'male' | 'female') => {
  const r = calculateDualChart({ birthDate, birthTime, gender, calendarType: 'solar', timezone: 'Asia/Taipei' });
  return r.supplementaryPattern;
};
const a = sp('1972-06-24', '17:30', 'female');
assert.equal(a.displayText, '陽刃格', '業主指定本卡只顯格名');
assert.equal(a.detailText, '陽刃格（月令條件）（成格待判定）', '完整狀態留後端');
assert.equal(a.status,'CALCULATED');
assert.equal(a.primaryPattern,'陽刃格');
assert.equal(a.shortName, '陽刃格', '只給名稱，不帶括號說明');
assert.equal(sp('1987-08-12', '08:00', 'female').shortName, '正官格');
assert.equal(sp('1965-07-23', '10:00', 'male').shortName, '正印格、正官格');
assert.equal(sp('1974-06-28', '18:00', 'male').shortName, '正官格', '四正午月無透仍按月令丁火分類，不裁成格');
for (const s of [a, sp('1990-01-09', '10:00', 'male')]) assert.ok(s.shortName.length <= 12 && !/[（）；]/.test(s.shortName), '只一個名稱');
console.log('supplementary pattern name: ok');

// 名稱與狀態分離，兼用不丟失；規則不足與條件不符分開。
for (const input of [
  ['1972-06-24','17:30','female'], ['1965-07-23','10:00','male'],
  ['1987-08-12','08:00','female'], ['1974-06-28','18:00','male'],
] as const) {
  const result = sp(input[0], input[1], input[2]);
  assert.equal(result.formationStatus,'UNRESOLVED');
  if (result.classifications.length) {
    for (const name of result.secondaryPatterns) assert(result.displayText.includes(name),'兼用分類不得漏顯');
    assert(!result.displayText.includes('（'));
    assert(result.detailText.endsWith('（成格待判定）'));
    assert.equal(result.status,'CALCULATED');
    assert(result.evidence.length > 0);
    assert(result.ruleSet && result.ruleVersion);
  } else {assert.notEqual(result.displayText,'判定暫時無法完成');assert.notEqual(result.reasonCode,'RULE_COVERAGE_INCOMPLETE');}
  assert(!result.displayText.startsWith('（'),'不可只剩括號');
}

const supplementaryUi = readFileSync('app/dual-chart/BaziElementReading.tsx', 'utf8');
assert.match(supplementaryUi, /supplementaryPattern\.displayText/, '客戶補充判格欄顯示後端完整 displayText');
assert.doesNotMatch(supplementaryUi, /supplementaryPattern\.shortName/, '客戶補充判格欄不改回短名');

// 獨立列出原文條件，不從技能表複製期望值。只驗分類，不宣稱成格。
const continuations = [
  { id: 'ZP_RETAIN_BING_YIN_JIA', dayStem: '丙', monthBranch: '寅', branches: ['寅','午','戌'], exposed: ['甲'], label: '印格（會支透干條件）' },
  { id: 'ZP_RETAIN_BING_YIN_REN', dayStem: '丙', monthBranch: '寅', branches: ['寅','午','戌'], exposed: ['壬'], label: '印格（會支透干條件）' },
  { id: 'ZP_RETAIN_BING_SHEN_WU', dayStem: '丙', monthBranch: '申', branches: ['申'], exposed: ['壬','戊'], label: '財格（透干條件）' },
  { id: 'ZP_XU_GUI_YIN_JIA_BING', dayStem: '癸', monthBranch: '寅', branches: ['寅'], exposed: ['甲','丙'], label: '傷官生財（透干條件）' },
];
for (const example of continuations) {
  const input = { ...example, complete: true };
  const get = (value: typeof input) => evaluateSupplementaryNatalContinuations(value).find(r => r.ruleId === example.id)!;
  assert.equal(get(input).status, 'CONDITION_MATCHED');
  assert.equal(get(input).label, example.label);
  assert.equal(get({ ...input, dayStem: '庚' }).status, 'NOT_MATCHED');
  assert.equal(get({ ...input, monthBranch: '子' }).status, 'NOT_MATCHED');
  assert.equal(get({ ...input, complete: false }).status, 'INSUFFICIENT_DATA');
  for (const branch of input.branches) assert.equal(get({ ...input, branches: input.branches.filter(b => b !== branch) }).status, 'NOT_MATCHED');
  for (const stem of input.exposed) assert.equal(get({ ...input, exposed: input.exposed.filter(s => s !== stem) }).status, 'NOT_MATCHED');
  assert.equal(get(input).sourceLayer, example.id.startsWith('ZP_XU_') ? '徐樂吾評注' : '沈氏原文');
}
assert.equal(evaluateSupplementaryNatalContinuations({ dayStem:'丙',monthBranch:'寅',branches:['寅','午','戌'],exposed:['甲','壬'],complete:true }).filter(r => r.status === 'CONDITION_MATCHED').length, 2, '兩條命中證據不能去重丟失');
assert.equal(evaluateSupplementaryNatalContinuations({ dayStem:'癸',monthBranch:'寅',branches:['寅','子','酉','丑'],exposed:[],complete:true }).filter(r => r.status === 'CONDITION_MATCHED').length, 0, '無透不得套用多透條件');
console.log('supplementary natal continuations: four source clauses and negative/missing-data checks PASS');

for (const [date,time,ruleId,label] of [
  ['1950-02-20','12:00','ZP_RETAIN_BING_YIN_JIA','印格（會支透干條件）'],
  ['1952-02-10','12:00','ZP_RETAIN_BING_YIN_REN','印格（會支透干條件）'],
  ['1952-08-18','00:00','ZP_RETAIN_BING_SHEN_WU','財格（透干條件）'],
  ['1953-02-11','08:00','ZP_XU_GUI_YIN_JIA_BING','傷官生財（透干條件）'],
]) {
  const result=sp(date,time,'female');
  assert(result.natalContinuations.some((r: {ruleId:string;status:string})=>r.ruleId===ruleId&&r.status==='CONDITION_MATCHED'));
  assert.equal(result.classifications.filter((name:string)=>name===label).length,1);
  assert(result.classifications.includes(label));
  assert.equal(result.displayText,result.secondaryPatterns.join('、'));
  assert.equal(result.formationStatus,'UNRESOLVED');
}
assert.throws(()=>calculateDualChart({birthDate:'1950-02-20',gender:'female',calendarType:'solar',timezone:'Asia/Taipei',timeUnknown:true}),/補齊出生時辰/);
assert.equal(sp('1972-06-24','17:30','female').displayText,a.displayText,'換人再回原人不得殘留新分類');
console.log('supplementary natal continuations: four real birth inputs, unknown hour and person isolation PASS');

// 狀態分支的契約測例，不捏造一個生日讓未覆蓋規則變成不符合。
assert.deepEqual(resolveSupplementaryPatternStatus('NO_MATCH',[]),{status:'NOT_APPLICABLE',displayText:'無符合條件的補充格局',reasonCode:'NO_MATCH'});
assert.equal(resolveSupplementaryPatternStatus('RULE_GAP',[]).status,'CALCULATION_ERROR');
assert.equal(resolveSupplementaryPatternStatus('RULE_GAP',[]).reasonCode,'RULE_COVERAGE_INCOMPLETE');
assert.equal(resolveSupplementaryPatternStatus('MATCHED',[]).reasonCode,'EVALUATION_FAILED');
const missing = calculateSupplementaryPattern({primaryPattern:null,monthHidden:[],branches:[],exposedStems:[],complete:false,coreVerified:false});
assert.equal(missing.status,'INSUFFICIENT_DATA');
assert.equal(missing.displayText,'資料不足，無法判定');
assert.equal(missing.secondaryPatterns.length,0);
// 模擬資料存取失敗，確認不把部分命中或舊結果當成功。
const failed = calculateSupplementaryPattern({dayStem:'丙',monthBranch:'午',primaryPattern:'劫財格',monthHidden:[{stem:'丁',tenGod:'劫財'}],branches:['子','午','戌','酉'],get exposedStems(): string[] {throw new Error('test input access failure');},complete:true,coreVerified:true});
assert.equal(failed.status,'CALCULATION_ERROR');
assert.equal(failed.displayText,'判定暫時無法完成');
assert.equal(failed.reasonCode,'EVALUATION_FAILED');
assert.deepEqual(failed.secondaryPatterns,[]);
assert.deepEqual(failed.evidence,[]);
console.log('supplementary status contract: calculated / no-match / missing / rule-gap / error PASS');

// 各案例月令藏干與實透干的獨立期望，不以輸出快照反推期望。
for (const [date,time,gender,expected,stem,god] of [
  ['1987-08-12','08:00','female','正官格','戊','正官'], // 癸日申月藏戊，月干戊透
  ['1981-01-15','10:00','male','七殺格','己','七殺'], // 癸日丑月藏己，月干己透
  ['1965-07-23','10:00','male','正印格、正官格','丁','正印'], // 戊日未藏丁乙，時丁年乙並透
  ['1980-01-23','10:00','male','偏財格、七殺格','己','偏財'], // 乙日丑藏己辛，年己時辛並透
] as const) {
  const result=sp(date,time,gender);
  assert.equal(result.status,'CALCULATED');
  assert.equal(result.displayText,expected);
  assert(result.evidence.some(e=>e.stem===stem && e.tenGod===god));
  assert(result.evidence.every(e=>e.ruleId && e.sourceUrl && e.sourceLocation));
  assert.equal(result.formationStatus,'UNRESOLVED');
}
console.log('supplementary ordinary / compatible classifications: source-based four real cases PASS');

// 四正月基礎分類：獨立十神預期；不借原主格、不擴至四生或雜氣。
for (const [monthBranch,stem,tenGod] of [['子','癸','傷官'],['午','丁','正官'],['卯','乙','正財'],['酉','辛','劫財']]) {
 const r=calculateSupplementaryPattern({dayStem:'庚',monthBranch,monthHidden:[{stem,tenGod}],branches:['寅',monthBranch,'子','酉'],exposedStems:['甲','庚','壬'],primaryPattern:'原主格測試標識',complete:true,coreVerified:true});
 assert.equal(r.primaryPattern,'原主格測試標識');assert.equal(r.formationStatus,'UNRESOLVED');
 if(monthBranch==='酉')assert.equal(r.displayText,'陽刃格');else {assert.equal(r.displayText,tenGod+'格');assert.equal(r.classificationBasis,'FOUR_CARDINAL_BASE_UNEXPOSED');assert(r.evidence.some(e=>e.stem===stem&&e.ruleId==='FOUR_CARDINAL_BASE_UNEXPOSED'));}
}
const gap=calculateSupplementaryPattern({dayStem:'庚',monthBranch:'亥',monthHidden:[{stem:'壬',tenGod:'食神'},{stem:'甲',tenGod:'偏財'}],branches:['子','亥','午','酉'],exposedStems:['乙','庚','辛'],primaryPattern:null,complete:true,coreVerified:true});
assert.notEqual(gap.reasonCode,'RULE_COVERAGE_INCOMPLETE');assert.equal(gap.displayText,'食神格');assert.equal(gap.classificationBasis,'MONTH_BASE_UNEXPOSED');
assert.equal(sp('1974-06-28','17:30','male').displayText,'正官格');
console.log('four cardinal unexposed base / priority / non-cardinal exclusion PASS');
