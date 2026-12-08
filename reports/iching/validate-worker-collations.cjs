const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const corpus=require('../../data/iching-skill-file.generated.json').classicalCorpus;
const paths=fs.readdirSync('reports/iching').filter(n=>/^collation-worker-\d+-\d+\.json$/.test(n));
const ids=new Set(),summary=[];
for(const name of paths){
 const report=JSON.parse(fs.readFileSync('reports/iching/'+name));let pending=0,proposed=0;
 for(const e of report.entries){
  assert.ok(!ids.has(e.id),'Overlapping worker ownership '+e.id);ids.add(e.id);
  const [k,i]=e.id.split('-').map(Number),p=corpus[k-1].passages[i];
  assert.equal(e.transcriptionSha256,p.transcriptionSha256,'Stale original '+e.id);
  assert.ok(e.pages.length&&e.proofImages.length,'Missing proof '+e.id);
  for(const raw of e.proofImages){const path=typeof raw==='string'?raw:raw.path;const actual=hash(fs.readFileSync(path));const expected=typeof raw==='string'?e.proofImageSha256?.[path]:raw.sha256;if(expected)assert.equal(actual,expected,'Changed proof '+path);}
  for(const d of (e.differences||e.corrections||[])){
   if(d.before===d.after)continue;
   assert.ok(p.transcriptionText.includes(d.before),'Missing original '+e.id+' '+d.before);
   assert.ok(e.pages.includes(d.page),'Correction outside cited pages '+e.id);proposed++;
  }
  if((e.uncertainties||e.unresolved||[]).length)pending++;
 }
 summary.push({file:name,passages:report.entries.length,proposedCorrections:proposed,unresolvedPassages:pending});
}
fs.writeFileSync('reports/iching/worker-evidence-validation.json',JSON.stringify({status:'EVIDENCE_FILES_VALIDATED_NOT_FULL_COLLATION_APPROVAL',uniquePassages:ids.size,summary},null,2)+'\n');
console.log(JSON.stringify({uniquePassages:ids.size,summary}));
