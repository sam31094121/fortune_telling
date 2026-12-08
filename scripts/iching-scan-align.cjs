// OCR比對只產生待人工對讀的頁碼候選，不改古文、不進入運算或放行狀態。
const fs = require('node:fs');
const crypto = require('node:crypto');
const skill = require('../data/iching-skill-file.generated.json');
const dir='reports/iching/source-ocr';
const clean=s=>s.replace(/[^\p{Script=Han}]/gu,'');
const grams=s=>new Set(Array.from({length:Math.max(0,s.length-2)},(_,i)=>s.slice(i,i+3)));
const pages=fs.readdirSync(dir).filter(n=>/^page-\d+\.json$/.test(n)).map(n=>{
  const p=JSON.parse(fs.readFileSync(`${dir}/${n}`,'utf8'));
  return {...p,grams:grams(clean(p.ocrText))};
});
const results=skill.classicalCorpus.flatMap(ch=>ch.passages.map((p,i)=>{
  const norm=clean(p.text);
  const starts=grams(norm.slice(0,200));
  const ends=grams(norm.slice(-200));
  const rank=set=>pages.map(page=>{
    const matches=[...set].filter(x=>page.grams.has(x));
    return {page:page.pdfPage,matchingTriples:matches.length,examples:matches.slice(0,12)};
  }).sort((a,b)=>b.matchingTriples-a.matchingTriples).slice(0,3);
  return {id:`${ch.kingWen}-${i}`,chapter:ch.chapter,label:p.label,passageSha256:p.sha256,
    startCandidates:rank(starts),endCandidates:rank(ends),status:'UNVERIFIED_OCR_CANDIDATES'};
}));
fs.writeFileSync('reports/iching/classical-scan-candidates.json',JSON.stringify({
  scope:'僅定位輔助；三字片段重合不是逐字校勘，不得作客戶原文或放行依據。',
  scanSha256:crypto.createHash('sha256').update(fs.readFileSync('reports/iching/source-scans/sibu-beiyao-zhouyi-zhengyi.pdf')).digest('hex'),
  ocrPages:pages.length,totalPagesToLocate:329,results,
},null,2)+'\n');
console.log(`${pages.length}/329頁OCR；450段待對讀候選已存檔，無來源狀態升級`);
