const assert=require('node:assert/strict');
const fs=require('node:fs');
async function main(){
 const base=process.env.ICHING_TEST_URL || 'http://localhost:8888';
 const form=await (await fetch(base+'/api/iching-daishi')).json();
 assert.ok(form.readingVersion);
 const cases=[];
 for(let count=0;count<=6;count++){
  const throws=Array.from({length:6},(_,i)=>i<count?'333':'223');
  const response=await fetch(base+'/api/iching-daishi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({throws,question:'古籍接線驗收，非實際占問'})});
  const data=await response.json();
  assert.equal(response.status,200);
  assert.match(response.headers.get('cache-control'),/no-store/);
  assert.equal(data.reading.status,'SOURCED_CLASSICAL_TEXT');
  assert.equal(data.reading.version,form.readingVersion);
  assert.ok(data.reading.passages.every(p=>p.text && /oldid=\d+/.test(p.source.url)));
  assert.equal('score' in data,false);
  assert.equal('verdict' in data,false);
  cases.push({movingCount:count,primary:data.primary.name,changed:data.changed.name,titles:data.reading.passages.map(p=>p.title)});
 }
 for(const body of [{throws:[],question:'測試'},{throws:Array(6).fill('223'),question:''},{throws:Array(6).fill('444'),question:'測試'}]){
  const response=await fetch(base+'/api/iching-daishi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json();
  assert.equal(response.status,400);
  assert.equal(typeof data.error,'string');
  assert.equal('reading' in data,false);
 }
 fs.writeFileSync('reports/iching/classical-api-verification.json',JSON.stringify({base,checkedAt:new Date().toISOString(),cases,invalidInputs:3},null,2)+'\n');
 console.log('PASS: API 0–6動爻、固定來源與版本、禁評分、三項無效輸入');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
