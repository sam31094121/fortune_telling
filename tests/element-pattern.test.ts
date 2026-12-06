import assert from 'node:assert/strict';
import { buildElementPattern } from '../lib/bazi-element-pattern';
import { calculateDualChart } from '../lib/dual-chart';

const p = (dayStem: string, monthBranch: string, branches: string[]) => buildElementPattern({ dayStem, monthBranch, branches, ready: true });
// 三命通會卷六各條：日干＋地支三合局齊全
assert.equal(p('丙', '午', ['寅', '午', '戌', '子']).name, '炎上格');
assert.equal(p('丁', '寅', ['寅', '午', '戌', '子']).name, '炎上格');
assert.equal(p('甲', '卯', ['亥', '卯', '未', '子']).name, '曲直格');
assert.equal(p('乙', '亥', ['亥', '卯', '未', '子']).name, '曲直格');
assert.equal(p('庚', '酉', ['巳', '酉', '丑', '子']).name, '從革格');
assert.equal(p('壬', '子', ['申', '子', '辰', '寅']).name, '潤下格');
assert.equal(p('癸', '申', ['申', '子', '辰', '寅']).name, '潤下格');
assert.equal(p('戊', '辰', ['子', '辰', '寅', '午']).name, '稼穡格');
assert.equal(p('己', '未', ['子', '未', '寅', '午']).name, '稼穡格');
// 不成格：半合、日干不對應、三會不算（原文只有三合局）
assert.equal(p('丙', '午', ['寅', '午', '子', '酉']).name, '', '半合不算');
assert.equal(p('庚', '酉', ['寅', '午', '戌', '子']).name, '', '日干與三合局不對應');
assert.equal(p('丙', '午', ['巳', '午', '未', '子']).name, '', '三會不在原文條文內');
assert.equal(p('戊', '午', ['子', '午', '寅', '辰']).name, '', '稼穡要月逢四季');
const bad = buildElementPattern({ dayStem: '丙', monthBranch: '午', branches: [], ready: false });
assert.equal(bad.displayText, '資料核對未通過');
assert.equal(p('丙', '午', ['寅', '午', '戌', '子']).sourceStatus, 'PENDING_POOL');
assert.ok(p('丙', '午', ['寅', '午', '戌', '子']).clause.includes('卷六'));

const r: any = calculateDualChart({ birthDate: '1972-06-24', birthTime: '18:00', gender: 'female', calendarType: 'solar', timezone: 'Asia/Taipei' });
assert.equal(r.elementPattern.displayText, '未成五行專旺格');
console.log('element pattern: ok');
