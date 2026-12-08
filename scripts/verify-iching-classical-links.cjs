const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const skill = require('../data/iching-skill-file.generated.json');
async function main() {
  const results = [];
  for(let offset=0;offset<64;offset+=4) {
    const batch=await Promise.all(skill.classicalCorpus.slice(offset,offset+4).map(async chapter=>{
      const response=await fetch(chapter.sourceUrl,{signal:AbortSignal.timeout(45000)});
      if(!response.ok) throw new Error(`${chapter.kingWen}: HTTP ${response.status}`);
      const dom=new JSDOM(await response.text());
      const body=dom.window.document.querySelector('.mw-parser-output');
      if(!body) throw new Error(`${chapter.kingWen}: missing source body`);
      body.querySelectorAll('script,style,.mw-editsection,.noprint,.navbox,.licenseContainer').forEach(node=>node.remove());
      const text=body.textContent.trim();
      const missing=chapter.passages.filter(p=>!text.includes(p.transcriptionText)).map(p=>p.label);
      dom.window.close();
      return {kingWen:chapter.kingWen,chapter:chapter.chapter,url:chapter.sourceUrl,passages:chapter.passages.length,missing,status:missing.length?'MISMATCH':'MATCHED_FIXED_TRANSCRIPTION'};
    }));
    results.push(...batch);
    console.log(`已核對固定版本 ${results.length}/64`);
  }
  const report={checkedAt:new Date().toISOString(),scope:'450段經注與固定版本網頁逐字比對；不等於逐頁影印校勘',results};
  fs.writeFileSync('reports/iching/classical-fixed-source-verification.json',JSON.stringify(report,null,2)+'\n');
  if(results.some(r=>r.missing.length)) throw new Error('古籍固定版本比對失敗，詳見報告');
  console.log('PASS: 64固定來源、450段經注逐字對應；未生成任何解說');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
