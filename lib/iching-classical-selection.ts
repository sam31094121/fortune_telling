/**
 * 《易學啟蒙通釋》考變占第四，PDF 24–28 頁。
 * 只決定取辭位置，不生成卦義、不判個人事件吉凶。
 * 三爻主次依第一圖與《田間易學》卷首上圖解對讀：有初爻變主貞，否則主悔。
 * 圖解證據：文淵閣四庫全書0039冊影像640（頁腳39-635）。
 */
import skill from '../data/iching-skill-file.generated.json';

export type ClassicalReference = {
  hexagram: 'primary' | 'changed';
  passage: 'judgment' | 'line' | 'use';
  position?: number;
  priority: 'primary' | 'secondary';
};

export function selectClassicalReferences(primaryKingWen: number, movingPositions: readonly number[]) {
  if (!Number.isInteger(primaryKingWen) || primaryKingWen < 1 || primaryKingWen > 64 ||
      new Set(movingPositions).size !== movingPositions.length ||
      movingPositions.some(position => !Number.isInteger(position) || position < 1 || position > 6)) {
    throw new Error('卦序或動爻位置無效');
  }
  const moving = [...movingPositions].sort((a, b) => a - b);
  const references: ClassicalReference[] = [];
  const add = (hexagram: ClassicalReference['hexagram'], passage: ClassicalReference['passage'], position?: number, priority: ClassicalReference['priority'] = 'primary') => references.push({ hexagram, passage, ...(position === undefined ? {} : { position }), priority });
  let authorInference = false;
  switch (moving.length) {
    case 0: add('primary', 'judgment'); break;
    case 1: add('primary', 'line', moving[0]); break;
    case 2:
      add('primary', 'line', moving[1]);
      add('primary', 'line', moving[0], 'secondary');
      authorInference = true;
      break;
    case 3:
      add(moving.includes(1) ? 'primary' : 'changed', 'judgment');
      add(moving.includes(1) ? 'changed' : 'primary', 'judgment', undefined, 'secondary');
      break;
    case 4: {
      const unchanged = [1, 2, 3, 4, 5, 6].filter(position => !moving.includes(position));
      add('changed', 'line', unchanged[0]);
      add('changed', 'line', unchanged[1], 'secondary');
      authorInference = true;
      break;
    }
    case 5: add('changed', 'line', [1, 2, 3, 4, 5, 6].find(position => !moving.includes(position))!); break;
    case 6: add(primaryKingWen <= 2 ? 'primary' : 'changed', primaryKingWen <= 2 ? 'use' : 'judgment'); break;
  }
  const sourceRule = skill.classicalSelection.rules.find(rule => rule.movingCount === moving.length);
  if (!sourceRule || sourceRule.authorInference !== authorInference) throw new Error('取辭程式與技能來源不一致');
  return {
    status: 'SELECTED' as const, reason: null, references, authorInference,
    evidence: {
      ruleVersion: skill.classicalSelection.version,
      sourceTitle: skill.classicalSelection.sourceTitle,
      sourceUrl: skill.classicalSelection.sourceUrl,
      selection: sourceRule.selection,
      ...(moving.length === 3 ? { diagramCommentary: skill.classicalSelection.threeMovingDiagramCommentary } : {}),
    },
  };
}
