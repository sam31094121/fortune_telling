const fs=require('fs'),crypto=require('crypto');const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const file='docs/技能戰鬥檔案/易經/易經技能檔.md',re=/(```json iching-skill:classical-collation\r?\n)([\s\S]*?)(\r?\n```)/;
let md=fs.readFileSync(file,'utf8');const block=JSON.parse(md.match(re)[2]);
const rows=[
 ['sun-first-jing','初九','初九：巳事遄往','初九：已事遄往',239],
 ['sun-first-shu','初九','「巳事遄往無咎」者','「已事遄往無咎」者',239],
 ['sun-first-definition','初九','巳，竟也','已，竟也',239],
 ['sun-first-citation','初九','「巳事遄往無咎也」','「已事遄往無咎也」',239],
 ['sun-first-xiang','初九','《象》曰：「巳事遄往」','《象》曰：「已事遄往」',239],
 ['sun-first-jiu','初九','雖免乎無咎','雖免乎咎',239],
 ['sun-third-note','六三','謂自六三巳上三陰也','謂自六三已上三陰也',240],
 ['sun-third-shu','六三','謂自六三巳上三陰」','謂自六三已上三陰」',240]
];
for(const [id,label,before,after,page] of rows){if(block.corrections.some(c=>c.id===id))continue;const imagePath=`reports/iching/source-scans/worker40-44-page-${page}.png`;block.corrections.push({id,kingWen:41,label,before,after,status:'IMAGE_CHECKED_CHARACTER_CORRECTION',page,scanUrl:`https://commons.wikimedia.org/wiki/File:四部備要_周易正義.pdf#page=${page}`,pdfSha256:'d65ede4a334a3e10e59ef0857c5207897078675644ee9572e4df02d5231cbbe3',imagePath,imageSha256:hash(fs.readFileSync(imagePath)),displayNote:`校記：固定錄文「${before}」依四部備要影印本第${page}頁校作「${after}」，原錄文另存。`});}
fs.writeFileSync(file,md.replace(re,(_,a,b,c)=>a+JSON.stringify(block,null,2)+c));
