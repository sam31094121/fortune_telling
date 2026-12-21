import skill from '../data/iching-skill-file.generated.json';
import { selectClassicalReferences } from './iching-classical-selection';
import { requireClassicalPassageSource } from './iching-wikisource-source-gate';

/** 原文檢索層；不接舊摘要、分數、LLM或按問題文字生成結論。 */
export function readClassicalPassages(primary: number, changed: number, moving: readonly number[]) {
  if (!skill.classicalSelection.readyForCustomerReading || skill.classicalSelection.readingMode !== 'SOURCED_CLASSICAL_TEXT') throw new Error('古籍經注來源尚未完成核對，暫時無法取得。');
  if (!Number.isInteger(changed) || changed < 1 || changed > 64) throw new Error('變卦卦序無效');
  const selection = selectClassicalReferences(primary, moving);
  const passages = selection.references.map(reference => {
    const number = reference.hexagram === 'primary' ? primary : changed;
    const chapter = skill.classicalCorpus.find(record => record.kingWen === number);
    const index = reference.passage === 'judgment' ? 0 : reference.passage === 'use' ? 7 : reference.position;
    const passage = index === undefined ? undefined : chapter?.passages[index];
    if (!chapter || !passage) throw new Error('暫時無法取得對應古籍經注，請稍後重試。');
    const wikisource = requireClassicalPassageSource(`${number}-${index}`);
    return {
      id: `${number}-${index}`, kingWen: number,
      title: `${reference.hexagram === 'primary' ? '本卦' : '變卦'}・${chapter.chapter.split('·').at(-1)}・${passage.label}`,
      priority: reference.priority, priorityLabel: reference.priority === 'primary' ? '主要取辭' : '並讀取辭',
      text: passage.text,
      parallelEdition: skill.parallelEditionReferences.find(entry => entry.id === `${number}-${index}`),
      source: { title: `《周易正義》${chapter.chapter}`, url:chapter.sourceUrl,
        authors:'王弼、韓康伯注；孔穎達等正義', status:chapter.sourceStatus,
        chapterSha256:chapter.sourceSha256, passageSha256:passage.sha256,
        transcriptionSha256:passage.transcriptionSha256, corrections:passage.corrections,
        start:passage.sourceStart,end:passage.sourceEnd,
        wikisource: { title: '《周易注疏（四庫全書本）》', url: wikisource.url, 經: wikisource.經, 注: wikisource.注, 疏: wikisource.疏, 缺欄: wikisource.缺欄, 原因: wikisource.原因 ?? null } },
    };
  });
  return {
    status: 'SOURCED_CLASSICAL_TEXT' as const,
    version: selection.evidence.ruleVersion,
    collationVersion: skill.classicalCollation.version,
    title: '古籍卦爻辭解說',
    scope: '依取辭規則呈現《周易正義》經注原文；不產生現代事件斷語或評分。',
    sourceNote: '固定版本錄文可追溯；影印本已保存，逐字影像校勘尚未全部完成。',
    attribution: '古籍原文屬公有領域；維基文庫編輯層依 CC BY-SA 4.0，保留固定版本來源。',
    selection: selection.evidence,
    authorInferenceNote: selection.authorInference ? '本項取辭主次為《易學啟蒙通釋》所載推例，非《周易》經文直接規定。' : null,
    passages,
  };
}
