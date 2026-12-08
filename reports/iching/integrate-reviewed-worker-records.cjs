// Only IDs whose actual images have been reviewed by the integrating agent.
const fs=require('node:fs'),crypto=require('node:crypto');
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const reports=[
 {report:require('./collation-team-18-22.json'),reviewed:new Set(['18-1','18-2','18-6'])},
 {report:require('./collation-team-23-24.json'),reviewed:new Set(['23-0','23-2','23-6','24-0','24-1','24-3','24-4']),reviewedDifferences:new Set(['23-0:0','23-2:0','23-6:0','24-0:0','24-0:1','24-0:2','24-0:3','24-1:0','24-3:0','24-4:0'])},
 {report:require('./collation-worker-45-49.json'),reviewed:new Set(['45-1','45-4','45-6'])},
 {report:require('./collation-worker-50-53.json'),reviewed:new Set(['52-2','53-2'])},
 {report:require('./collation-worker-40-44.json'),reviewed:new Set(['40-0','40-1','40-2','40-3','40-4','40-5','40-6','41-0','41-2','41-4','41-5','41-6','42-0','42-1','42-2','42-3','42-4','42-5','42-6'])}
];
const file='docs/技能戰鬥檔案/易經/易經技能檔.md';
const re=/(```json iching-skill:classical-collation\r?\n)([\s\S]*?)(\r?\n```)/;
let md=fs.readFileSync(file,'utf8'); const block=JSON.parse(md.match(re)[2]);
const corpus=require('../../data/iching-skill-file.generated.json').classicalCorpus;
for(const {report,reviewed,reviewedDifferences} of reports)for(const e of report.entries.filter(e=>reviewed.has(e.id))){
 const [kingWen,index]=e.id.split('-').map(Number);const p=corpus[kingWen-1].passages[index];
 if(e.transcriptionSha256!==p.transcriptionSha256)throw Error('Stale transcription '+e.id);
 for(const [n,d] of (e.differences||e.corrections).entries()){
  if(reviewedDifferences&&!reviewedDifferences.has(`${e.id}:${n}`))continue;
  const id=`reviewed-${e.id}-${n+1}`;if(block.corrections.some(c=>c.id===id))continue;
  if(!p.transcriptionText.includes(d.before)||d.before===d.after)throw Error('Invalid correction');
  const proof=e.proofImages.map(i=>typeof i==='string'?{path:i,sha256:e.proofImageSha256?.[i]||hash(fs.readFileSync(i))}:i).find(i=>i.path.endsWith(`-${d.page}.png`));
  if(hash(fs.readFileSync(proof.path))!==proof.sha256)throw Error('Changed proof');
  block.corrections.push({id,kingWen,label:e.label,before:d.before,after:d.after,status:'IMAGE_CHECKED_CHARACTER_CORRECTION',page:d.page,scanUrl:`https://commons.wikimedia.org/wiki/File:四部備要_周易正義.pdf#page=${d.page}`,pdfSha256:report.pdfSha256,imagePath:proof.path,imageSha256:proof.sha256,displayNote:`校記：固定錄文「${d.before}」依四部備要影印本第${d.page}頁校作「${d.after}」，原錄文另存。`});
 }
}
fs.writeFileSync(file,md.replace(re,(_,a,b,c)=>a+JSON.stringify(block,null,2)+c));
