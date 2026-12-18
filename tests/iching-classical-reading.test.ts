import assert from 'node:assert/strict';
import fs from 'node:fs';
import { calculateDaishi } from '../lib/iching-daishi';
import { readClassicalPassages } from '../lib/iching-classical-reading';
import skill from '../data/iching-skill-file.generated.json';
import registry from '../docs/技能戰鬥檔案/鬼魅阿修羅/易經現代解卦話術.json';
import { approvedModernReading } from '../lib/iching-modern-reading';

for (const chapter of skill.classicalCorpus) assert.ok(`${chapter.kingWen}-0` in registry.entries);
for (const [id, entry] of Object.entries(registry.entries)) {
  const [number, index] = id.split('-').map(Number);
  const original = skill.classicalCorpus.find(chapter => chapter.kingWen === number)!.passages[index];
  assert.equal(original.sha256, entry.passageSha256);
  assert.ok(original.text.includes(entry.quote));
}
const primaryPassage = readClassicalPassages(1, 1, []).passages[0];
for (const number of [9, 10, 11, 12]) {
  const chapter = skill.classicalCorpus.find(record => record.kingWen === number)!;
  for (let position = number === 9 ? 0 : 1; position <= 6; position++) {
    const coins = chapter.passages.slice(1, 7).map((line, index) => {
      const yang = line.label.includes('九');
      if (index + 1 === position) return yang ? '333' : '222';
      return yang ? '223' : '233';
    });
    const selected = calculateDaishi(coins, '今天任務能完成嗎？', true).asuraGuide.passages[0];
    assert.equal(selected.id, `${number}-${position}`);
    assert.equal(selected.modern?.lines?.length, 3);
    assert.equal(new Set(selected.modern.lines).size, 3);
    assert.equal(calculateDaishi(coins).asuraGuide.passages[0].modern, null);
  }
}
const reviewed = { ...registry.entries['1-0'], review: '已審定', reviewedBy: '測試用', reviewedVersion: registry.version };
assert.equal(approvedModernReading(primaryPassage, reviewed)?.text, reviewed.copy);
assert.equal(approvedModernReading(primaryPassage, { ...reviewed, review: '待逐段審定' }), null);
assert.equal(approvedModernReading(primaryPassage, { ...reviewed, reviewedVersion: '舊版' }), null);
assert.equal(approvedModernReading(primaryPassage, { ...reviewed, quote: '不屬於原文' }), null);
assert.equal(approvedModernReading(readClassicalPassages(2, 2, []).passages[0], reviewed), null);

const seen = new Set<string>();
let supplements = 0;
const correctionCases = new Map<string, {coins: string[]; passage: ReturnType<typeof readClassicalPassages>['passages'][number]}>();
for(let base=0;base<64;base++) for(let changes=0;changes<64;changes++) {
  const coins=Array.from({length:6},(_,i)=>base&(1<<i) ? changes&(1<<i)?'333':'223' : changes&(1<<i)?'222':'233');
  const result=calculateDaishi(coins,'測試問題，不用於生成答案');
  const reading=result.reading;
  assert.equal(result.asuraGuide.background.id, `${result.primary.kingWen}-0`);
  const background = result.asuraGuide.background;
  const selected = reading.passages.some(p => p.id === background.id);
  assert.equal(background.supplement === null, selected);
  if (background.supplement) {
    supplements++;
    assert.equal(background.supplement.priority, 'background');
    assert.match(background.supplement.priorityLabel, /不列入此次取辭/);
  }
  const articles = [...reading.passages, ...(background.supplement ? [background.supplement] : [])];
  assert.equal(new Set(articles.map(p => p.id)).size, articles.length);
  const article = articles.find(p => p.id === background.id)!;
  const original = skill.classicalCorpus.find(c => c.kingWen === result.primary.kingWen)!;
  assert.equal(article.text, original.passages[0].text);
  assert.equal(article.source.passageSha256, original.passages[0].sha256);
  assert.equal(article.source.url, original.sourceUrl);
  assert.equal(background.url, article.source.url);
  assert.deepEqual(article.source.corrections, original.passages[0].corrections);
  assert.deepEqual(article.parallelEdition, skill.parallelEditionReferences.find(p => p.id === background.id));
  assert.ok(result.asuraGuide.overview.includes(`第 ${result.primary.kingWen} 卦「${result.primary.name}」`));
  assert.ok(result.asuraGuide.overview.includes(result.changingText));
  assert.equal(result.asuraGuide.overview.includes('變卦是'), changes !== 0);
  assert.deepEqual(result.asuraGuide.passages.map(({ id, title, priority }) => ({ id, title, priority })),
    reading.passages.map(({ id, title, priority }) => ({ id, title, priority })));
  assert.ok(result.asuraGuide.modernStatus.includes('暫不提供解說'));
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
assert.equal(supplements, 2752, '只在本卦卦辭未列入取辭時補上背景');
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
