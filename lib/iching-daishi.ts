import skill from '../data/iching-skill-file.generated.json';
import { describeHexagramLines } from './iching-engine';
import { readClassicalPassages } from './iching-classical-reading';
import { approvedModernReading } from './iching-modern-reading';
import { assertClassicalSourcesReady, requireClassicalPassageSource } from './iching-wikisource-source-gate';

const rule = skill.daishiCasting;
const positions = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
export function daishiForm() {
  return {
    ruleVersion: rule.version, readingVersion: skill.classicalSelection.version, title: rule.title, sourceUrl: rule.url,
    instructions: rule.input, options: rule.options,
    fields: positions.map((position, index) => ({ label: `第 ${index + 1} 次・${position}`, hint: index === 0 ? '第一次：三枚銅錢一起投，數一數朝上的背面，再選下面符合的結果。這次記在卦的最下面。' : index === 5 ? '最後一次：再投三枚，記下結果，就完成六爻。' : `再投三枚銅錢，記錄第 ${index + 1} 次結果；和前一次相同也沒關係。` })),
  };
}
export function calculateDaishi(input: unknown, question: unknown = undefined, localPreview = false) {
  if (Array.isArray(input)) input = input.map(value => Array.isArray(value) && value.length === 3 && value.every(face => face === '字' || face === '背') ? value.map(face => face === '字' ? '2' : '3').sort().join('') : value);
  if (!Array.isArray(input) || input.length !== 6 || input.some(value => typeof value !== 'string' || !rule.options.some(option => option.value === value))) {
    throw new Error('請完整記錄六次結果，每次須為三枚銅錢實際出現的字、背結果。');
  }
  if (question !== undefined && (typeof question !== 'string' || !question.trim() || question.trim().length > 500)) throw new Error('請填寫要問的事情，最多五百字。');
  const lines = input.map((value: string, index: number) => {
    const total = [...value].reduce((sum, digit) => sum + Number(digit), 0);
    const entry = rule.lineRules[String(total) as keyof typeof rule.lineRules];
    return { position: index + 1, label: positions[index], input: value, inputLabel: rule.options.find(option => option.value === value)!.label, total,
      name: entry.name, yang: entry.yang, moving: entry.moving,
      detail: `${positions[index]}・${entry.name}${entry.moving ? '・動' : '・靜'}` };
  });
  const moving = lines.filter(line => line.moving);
  const primary = describeHexagramLines(lines.map(line => line.yang));
  const changed = describeHexagramLines(lines.map(line => line.moving ? 1 - line.yang : line.yang));
  assertClassicalSourcesReady();
  const reading = readClassicalPassages(primary.kingWen, changed.kingWen, moving.map(line => line.position));
  for (const passage of reading.passages) requireClassicalPassageSource(passage.id);
  // 本卦卦辭作背景；主要取辭與並讀次序仍由原取辭規則決定。
  const selectedBackground = reading.passages.find(passage => passage.id === `${primary.kingWen}-0`);
  const background = selectedBackground ?? readClassicalPassages(primary.kingWen, primary.kingWen, []).passages[0];
  const changingText = moving.length ? moving.map(line => line.label).join('、') + '動' : '無動爻，本卦不變';
  return {
    status: 'CALCULATED' as const, question: typeof question === 'string' ? question.trim() : '', ruleVersion: rule.version,
    primary, changed,
    reading,
    asuraGuide: {
      background: {
        title: background.title, id: background.id, url: background.source.url,
        modern: approvedModernReading(background, undefined, localPreview),
        supplement: selectedBackground ? null : {
          ...background, priority: 'background' as const, priorityLabel: '本卦背景・不列入此次取辭',
        },
      },
      overview: `先看這次的卦象。本卦是第 ${primary.kingWen} 卦「${primary.name}」。${changingText}。${moving.length ? `變卦是第 ${changed.kingWen} 卦「${changed.name}」。` : ''}`,
      passages: reading.passages.map(passage => ({
        id: passage.id, title: passage.title, priority: passage.priority, modern: approvedModernReading(passage, undefined, localPreview),
      })),
      modernStatus: '卦象已排出；解卦依據尚未核實，暫不提供解說。',
    },
    lines, displayLines: [...lines].reverse(),
    changingText,
    source: { title: rule.title, url: rule.url, status: rule.sourceStatus, scope: rule.scope },
    evidence: lines.map(line => ({ position: line.position, values: [...line.input].map(Number), total: line.total, rule: line.name })),
  };
}
export type DaishiResult = ReturnType<typeof calculateDaishi>;
export type DaishiForm = ReturnType<typeof daishiForm>;
