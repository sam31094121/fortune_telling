const fs=require('node:fs'),crypto=require('node:crypto');
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const file='docs/技能戰鬥檔案/易經/易經技能檔.md';
let md=fs.readFileSync(file,'utf8');
const re=/(```json iching-skill:classical-collation\r?\n)([\s\S]*?)(\r?\n```)/;
const match=md.match(re);if(!match)throw Error('Missing authoritative block');
const block=JSON.parse(match[2]);
for(const [id,label,before,after,page] of [
 ['guimei-second-lue','九二','故無不言也','故略不言也',299],
 ['guimei-top-yang','上六','「刲血」而「無血」','「刲羊」而「無血」',300]
]){
 const imagePath=`reports/iching/source-scans/guimei-full-${page}.png`;
 if(!block.corrections.some(x=>x.id===id))block.corrections.push({id,kingWen:54,label,before,after,status:'IMAGE_CHECKED_CHARACTER_CORRECTION',page,scanUrl:`https://commons.wikimedia.org/wiki/File:四部備要_周易正義.pdf#page=${page}`,pdfSha256:'d65ede4a334a3e10e59ef0857c5207897078675644ee9572e4df02d5231cbbe3',imagePath,imageSha256:hash(fs.readFileSync(imagePath)),displayNote:`校記：固定錄文「${before}」依四部備要影印本第${page}頁校作「${after}」，原錄文另存。`});
}
fs.writeFileSync(file,md.replace(re,(_,a,b,c)=>a+JSON.stringify(block,null,2)+c));
