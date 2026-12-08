const fs=require('node:fs');
const file='reports/iching/manual-scan-collations.json';
const audit=JSON.parse(fs.readFileSync(file,'utf8'));
const corpus=require('../../data/iching-skill-file.generated.json').classicalCorpus[53];
for(const [index,pages,observations] of [
 [2,[299],['故略不言也已按影像校訂。','疏文九三失位在影像本身亦如此；保留印本文字，不依爻位推理改作九二。']],
 [4,[299],['經注及疏文完整對讀；居下得位亦見印本，不憑義理改成失位。']],
 [5,[299,300],['王注自第299頁接300頁，含全部正義與象疏。','可以從少、不必少女等用字保留影像原文，未自行潤飾。']],
 [6,[300],['注中重複刲羊而無血，錄文誤作刲血已獨立校訂。','疏文乾而無和在影印本亦為無和；不因上文無血擅自統一。']]
]){
 const p=corpus.passages[index]; const id=`54-${index}`;
 if(audit.entries.some(x=>x.id===id))throw Error('Already recorded '+id);
 audit.entries.push({id,pages,status:'VERIFIED',method:'逐段對讀所列影像全部經、注、疏；忽略現代標點、編輯標籤及無/无等字形通用，印本可疑用字保留並說明，不以義理改字。',boundary:`歸妹${p.label}起，至下一爻前；上六至卷五正文結束。`,correctionIds:p.corrections.map(x=>x.id),observations,proofImages:pages.map(n=>`reports/iching/source-scans/guimei-full-${n}.png`),transcriptionSha256:p.transcriptionSha256,displaySha256:p.sha256});
}
fs.writeFileSync(file,JSON.stringify(audit,null,2)+'\n');
