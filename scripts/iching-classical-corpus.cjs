const crypto = require('node:crypto');

// 原文只能從技能檔既存的固定版本保存庫讀取；不向另一套摘要取 fallback。
function buildClassicalCorpus(markdown, corrections = []) {
  const archive = markdown.slice(markdown.indexOf('## 十六、周易正義六十四卦錄文保存庫'));
  const sections = [...archive.matchAll(/<summary>(\d+)．([^<]+)｜來源錄文<\/summary>\s*\n\n來源：([\s\S]*?)SHA256：`([A-Fa-f0-9]+)`。\s*\n\n```text\n([\s\S]*?)\n```/g)];
  if (sections.length !== 64) throw new Error('經注保存庫必須有64篇');
  return sections.map((section, index) => {
    const [ , number, chapter, source, sha256, text] = section;
    if (Number(number) !== index + 1 || crypto.createHash('sha256').update(text).digest('hex') !== sha256) throw new Error(`經注原文指紋不符：${chapter}`);
    const url = source.match(/https:\/\/zh\.wikisource\.org\/w\/index\.php\?[^\s)]+oldid=\d+/)?.[0];
    if (!url) throw new Error(`缺固定版本：${chapter}`);
    const start = text.search(/[乾兌離震巽坎艮坤]下[乾兌離震巽坎艮坤]上/);
    const matches = [...text.matchAll(/(?:^|\n)\s*(初[九六]|[九六][二三四五]|上[九六]|用[九六])[：:，]/g)];
    const expected = [/^初[九六]$/, /^[九六]二$/, /^[九六]三$/, /^[九六]四$/, /^[九六]五$/, /^上[九六]$/];
    const first = expected.map(re => matches.find(match => re.test(match[1])));
    if (start < 0 || first.some(match => !match)) throw new Error(`經注分段缺漏：${chapter}`);
    const anchors = first.map(match => ({label:match[1], offset:match.index}));
    if (index < 2) {
      const use = matches.find(match => match[1] === (index === 0 ? '用九' : '用六'));
      if (!use) throw new Error(`缺二用：${chapter}`);
      anchors.push({label:use[1], offset:use.index});
    }
    if (anchors.some((anchor, i) => i > 0 && anchor.offset <= anchors[i-1].offset)) throw new Error(`爻序錯位：${chapter}`);
    const segment = (label, from, to) => {
      const content = text.slice(from, to).trim();
      if (!content || !/(?:正義曰|疏)/.test(content)) throw new Error(`缺經注正文：${chapter}/${label}`);
      const applied=corrections.filter(c=>c.kingWen===Number(number) && c.label===label);
      let corrected=content;
      for(const correction of applied){
        if(correction.status!=='IMAGE_CHECKED_CHARACTER_CORRECTION' || !correction.scanUrl || !correction.page || !correction.imageSha256) throw new Error(`校訂缺影像依據：${chapter}/${label}`);
        if(corrected.split(correction.before).length!==2) throw new Error(`校訂原字串必須唯一：${chapter}/${label}`);
        corrected=corrected.replace(correction.before,correction.after);
      }
      return {label, text:corrected, transcriptionText:content, corrections:applied,
        sourceStart:from, sourceEnd:to, transcriptionSha256:crypto.createHash('sha256').update(content).digest('hex'),
        sha256:crypto.createHash('sha256').update(corrected).digest('hex')};
    };
    const passages = [segment('卦辭與經注', start, anchors[0].offset)];
    anchors.forEach((anchor,i) => {
      let end = anchors[i+1]?.offset ?? text.length;
      // 乾、坤的文言及乾卦後置彖象是整卦附文，不混入二用的選取段落。
      if (anchor.label.startsWith('用')) {
        const tail = text.slice(anchor.offset);
        const boundary = tail.search(/\n\s*《(?:彖|文言)》曰/);
        if (boundary >= 0) end = Math.min(end, anchor.offset + boundary);
      }
      passages.push(segment(anchor.label,anchor.offset,end));
    });
    return {kingWen:Number(number),chapter,sourceUrl:url,sourceSha256:sha256,
      sourceStatus:'FIXED_TRANSCRIPTION_LINKED_SCAN_COLLATION_PARTIAL',passages};
  });
}
module.exports = {buildClassicalCorpus};
