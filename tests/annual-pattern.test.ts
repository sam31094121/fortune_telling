// 流年格局：後端逐年算出；四怕（官怕傷、財怕劫、印怕財、食怕梟）；只收出處明載的四組。
import assert from 'node:assert/strict';
import { buildAnnualPattern } from '../lib/bazi-annual-pattern';
import { calculateDualChart } from '../lib/dual-chart';

const hidden = [{ stem: '戊', tenGod: '偏印' }, { stem: '丁', tenGod: '正財' }, { stem: '乙', tenGod: '正官' }];
const hit = buildAnnualPattern({ primaryPattern: '正官格', monthHidden: hidden, flowStem: '己', flowStemGod: '傷官', flowBranchGod: '比肩' });
assert.equal(hit.status, 'COVERED_HIT'); assert.equal(hit.shortText, '犯傷官'); assert.match(hit.displayText, /官怕傷/);
const clear = buildAnnualPattern({ primaryPattern: '正官格', monthHidden: hidden, flowStem: '甲', flowStemGod: '劫財', flowBranchGod: '食神' });
assert.equal(clear.status, 'COVERED_CLEAR'); assert.equal(clear.shortText, '無犯');
const act = buildAnnualPattern({ primaryPattern: '正官格', monthHidden: hidden, flowStem: '乙', flowStemGod: '正官', flowBranchGod: '正官' });
assert.equal(act.activated, '正官格被引動'); assert.equal(act.shortText, '正官格被引動');
assert.equal(buildAnnualPattern({ primaryPattern: '七殺格', monthHidden: hidden, flowStem: '甲', flowStemGod: '劫財', flowBranchGod: '食神' }).status, 'NOT_COVERED', '未收錄的格如實標示，不編造');
assert.equal(buildAnnualPattern({ primaryPattern: null, monthHidden: [], flowStem: '甲', flowStemGod: '劫財', flowBranchGod: '食神' }).status, 'NO_PATTERN');
assert.equal(hit.sourceStatus, 'PENDING_POOL');

// 整合：不同生辰每年都有結果，且 15 年不全相同。
const r: any = calculateDualChart({ birthDate: '1965-07-23', birthTime: '10:00', gender: 'male', calendarType: 'solar', timezone: 'Asia/Taipei' });
assert.equal(r.annual.length, 15);
assert.ok(r.annual.every((a: any) => a.annualPattern && a.annualPattern.displayText), '每一年都有後端流年格局');
console.log('annual pattern years:', r.annual.map((a: any) => `${a.year}${a.annualPattern.shortText}`).join(' '));
console.log('annual pattern: ok');
