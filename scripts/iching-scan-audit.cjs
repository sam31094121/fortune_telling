// 影像校勘進度獨立於錄文完整性；不得因查表或測試通過自動提升來源狀態。
const fs = require('node:fs');
const crypto = require('node:crypto');
const skill = require('../data/iching-skill-file.generated.json');
const pdf = 'reports/iching/source-scans/sibu-beiyao-zhouyi-zhengyi.pdf';
const anchors = [
  {pages:[33,34], text:'乾元亨利貞', note:'卷一首葉；卦辭及疏文至第34頁潛龍勿用之前。'},
  {pages:[34,35], text:'潛龍勿用', note:'第34頁文言備矣與疏文；延續至第35頁九二之前。'},
  {pages:[35,36], text:'九二見龍在田利見大人', note:'第35頁王注出潛離隱；疏延續至第36頁九三之前。'},
  {pages:[36,37], text:'九三君子終日乾乾夕惕若厲无咎', note:'第36頁處下體之極注；疏延續至第37頁九四之前。'},
  {pages:[37,38], text:'九四或躍在淵无咎', note:'第37頁去下體之極注；疏延續至第38頁九五之前。'},
  {pages:[38], text:'九五飛龍在天利見大人', note:'第38頁經文、注與疏位於上九之前。'},
  {pages:[38,39], text:'亢龍有悔', note:'第38頁經文與疏；延續至第39頁用九之前。'},
  {pages:[39], text:'用九見羣龍无首吉', note:'第39頁九天之德也注及疏；止於大哉乾元之前。'},
];
function build(manual=JSON.parse(fs.readFileSync('reports/iching/manual-scan-collations.json','utf8'))) {
  const result= {
    scope:'64卦450段經注的影像對照台帳；原文定位不等於逐字校勘完成。',
    scan:{path:pdf,sha256:crypto.createHash('sha256').update(fs.readFileSync(pdf)).digest('hex'),pages:543,
      catalogueUrl:'https://commons.wikimedia.org/wiki/File:四部備要_周易正義.pdf',
      editionRelationship:'版本對讀；尚未證明此影印本為固定錄文的直接底本。',
      volumes:[{volume:1,page:33},{volume:2,page:89},{volume:3,page:147},{volume:4,page:209},{volume:5,page:262},{volume:6,page:320},{volume:7,page:362}]},
    entries:skill.classicalCorpus.flatMap(chapter=>chapter.passages.map((p,i)=>({
      id:`${chapter.kingWen}-${i}`,kingWen:chapter.kingWen,chapter:chapter.chapter,label:p.label,
      transcriptionUrl:chapter.sourceUrl,transcriptionSha256:p.transcriptionSha256,displaySha256:p.sha256,
      scanStatus:chapter.kingWen===1?'ANCHOR_AND_SEGMENT_BOUNDARY_LOCATED':'NOT_YET_LOCATED',
      ...(chapter.kingWen===1?{anchor:anchors[i]}:{}),
      fullTextCollation:'PENDING',verifiedForFullScanClaim:false,
    }))),
    completion:{totalPassages:450,locatedPassages:8,fullyCollatedPassages:0,readyForFullScanReview:false},
    exclusions:['不啟用舊評分','不從OCR生成經注或改寫古文','不以錄文雜湊或API測試取代影像逐字校勘'],
  };
  if(manual.pdfSha256!==result.scan.sha256) throw new Error('人工校記影印本指紋不符');
  if(new Set(manual.entries.map(record=>record.id)).size!==manual.entries.length) throw new Error('人工校記段落重複，不得重複計入完成數');
  for(const record of manual.entries){
    const entry=result.entries.find(e=>e.id===record.id);
    if(!entry || record.status!=='VERIFIED' || !record.pages.length || !record.proofImages.length) throw new Error('人工校記無效');
    if(record.transcriptionSha256!==entry.transcriptionSha256 || record.displaySha256!==entry.displaySha256) throw new Error('已校段落文字變動，必須重新核對影像');
    if(record.pages.some(page=>!Number.isInteger(page) || page<1 || page>result.scan.pages)) throw new Error('人工校記頁碼無效');
    for(const path of record.proofImages) if(!fs.existsSync(path)) throw new Error('人工校記缺證據影像');
    if(record.supplementaryScan && crypto.createHash('sha256').update(fs.readFileSync(record.supplementaryScan.path)).digest('hex')!==record.supplementaryScan.sha256) throw new Error('補充影像版本指紋不符');
    entry.scanStatus='SEGMENT_IMAGE_COLLATED_WITH_APPARATUS';
    entry.fullTextCollation='VERIFIED';
    entry.verifiedForFullScanClaim=true;
    entry.manualRecord=record;
  }
  result.completion.locatedPassages=result.entries.filter(e=>e.scanStatus!=='NOT_YET_LOCATED').length;
  result.completion.fullyCollatedPassages=result.entries.filter(e=>e.verifiedForFullScanClaim).length;
  result.completion.readyForFullScanReview=result.entries.every(e=>e.verifiedForFullScanClaim);
  return result;
}
if(require.main===module){
  const target='reports/iching/classical-scan-audit.json';
  const output=JSON.stringify(build(),null,2)+'\n';
  if(process.argv.includes('--check')) {
    if(fs.readFileSync(target,'utf8')!==output) throw new Error('影像對照台帳與原文指紋不一致');
    console.log('PASS: 450段來源指紋及影印本指紋一致；仍未完成全面影像校勘');
  } else fs.writeFileSync(target,output);
}
module.exports={build};
