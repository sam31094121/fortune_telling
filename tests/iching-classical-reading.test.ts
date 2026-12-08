import assert from 'node:assert/strict';
import fs from 'node:fs';
import { calculateDaishi } from '../lib/iching-daishi';
import { readClassicalPassages } from '../lib/iching-classical-reading';
import skill from '../data/iching-skill-file.generated.json';

const seen = new Set<string>();
const correctionCases = new Map<string, {coins: string[]; passage: ReturnType<typeof readClassicalPassages>['passages'][number]}>();
for(let base=0;base<64;base++) for(let changes=0;changes<64;changes++) {
  const coins=Array.from({length:6},(_,i)=>base&(1<<i) ? changes&(1<<i)?'333':'223' : changes&(1<<i)?'222':'233');
  const result=calculateDaishi(coins,'測試問題，不用於生成答案');
  const reading=result.reading;
  const originalChapter=skill.classicalCorpus.find(record=>record.kingWen===result.primary.kingWen)!;
  result.lines.forEach((line,index)=>assert.equal(originalChapter.passages[index+1].label.includes(line.yang?'九':'六'),true,'卦表六爻陰陽須與原典爻名一致'));
  assert.equal(reading.status,'SOURCED_CLASSICAL_TEXT');
  assert.ok(reading.passages.length>=1 && reading.passages.length<=2);
  assert.equal(reading.passages.filter(p=>p.priority==='primary').length,1);
  for(const p of reading.passages) {
    const source=skill.classicalCorpus.find(record=>record.kingWen===p.kingWen)!;
    assert.ok(source.passages.some(record=>record.text===p.text && record.sha256===p.source.passageSha256));
    assert.match(p.source.url,/oldid=\d+$/);
    assert.match(p.text,/(?:正義曰|疏)/);
    assert.ok(p.text.length>20);
    seen.add(p.id);
    if(p.source.corrections.length && !correctionCases.has(p.id)) correctionCases.set(p.id,{coins,passage:p});
  }
  assert.equal('score' in result,false);
  assert.equal('verdict' in result,false);
}
assert.equal(seen.size,64+384+2,'全部450個卦辭/爻辭/二用段落都可達');
const qian=calculateDaishi(['333','223','223','223','223','223']);
assert.match(qian.reading.passages[0].text,/初九：潛龍勿用/);
assert.match(qian.reading.passages[0].text,/張氏云/);
const kun=calculateDaishi(Array(6).fill('222'));
assert.match(kun.reading.passages[0].text,/用六：利永貞/);
const guai=calculateDaishi(['333','223','223','223','223','222']);
assert.equal(guai.primary.kingWen,43);
assert.match(guai.reading.passages[0].text,/上六：無號/);
assert.match(guai.reading.passages[1].text,/初九：壯於前趾/);
assert.deepEqual(calculateDaishi(['333','223','223','223','223','222'],'換工作').reading,
  calculateDaishi(['333','223','223','223','223','222'],'感情').reading,'問題不可觸發無依據改寫');
assert.throws(()=>readClassicalPassages(1,0,[]));
console.log('PASS: 4096卦變、450段經注均可達、來源指紋、無問題生成/評分、乾坤夬算例');

// 設定實際服務網址時，逐一核對所有影像校訂段落的序列化與版本。
async function checkCorrectionApi(base: string) {
  const cases=[];
  for(const [id,{coins,passage}] of correctionCases) {
    const response=await fetch(base+'/api/iching-daishi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({throws:coins,question:'影像校訂接線測試，非實際占問'})});
    assert.equal(response.status,200);
    const body=await response.json();
    assert.equal(body.reading.collationVersion,skill.classicalCollation.version);
    assert.equal('score' in body,false);
    assert.equal('verdict' in body,false);
    const actual=body.reading.passages.find((p:{id:string})=>p.id===id);
    assert.deepEqual(actual,passage,'API 必須輸出同一份校訂正文、原錄文指紋與逐筆校記');
    cases.push({id,coins,correctionIds:passage.source.corrections.map(c=>c.id),passageSha256:passage.source.passageSha256});
  }
  fs.writeFileSync('reports/iching/image-correction-api-verification.json',JSON.stringify({base,checkedAt:new Date().toISOString(),collationVersion:skill.classicalCollation.version,cases},null,2)+'\n');
  console.log(`PASS: ${cases.length}段影像校訂的實際 API 正文、校記及版本一致；無舊評分`);
}
if(process.env.ICHING_TEST_URL) checkCorrectionApi(process.env.ICHING_TEST_URL).catch(error=>{console.error(error);process.exitCode=1;});
