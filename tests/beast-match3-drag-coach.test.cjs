// 寶石捷連線：盤面拖曳提示與誤點回饋。不改戰鬥數值。
const assert = require('node:assert/strict');
const fs = require('node:fs');

const board = fs.readFileSync('components/battlefield/Match3Board.tsx', 'utf8');
const css = fs.readFileSync('components/battlefield/Match3Board.module.css', 'utf8');

assert.match(board, /按住拖過 3 顆以上相鄰同色珠（可斜連）/);
assert.match(board, /請按住手指拖曳相鄰 3 顆同色珠，不是單點喔！/);
assert.match(board, /data-testid="match3-drag-coach"/);
assert.match(board, /if \(path\.length < 2\) \{ if \(rigEnabled && path\.length === 1\) showCoachNudge\(\); return; \}/);
assert.match(board, /if \(rigEnabled && path\.length >= 3\) setCoachSettled\(true\)/);
assert.doesNotMatch(board, /不跳任何提示或結果訊息/);
assert.match(css, /\.dragCoach \{[^}]*pointer-events: none/);
assert.match(css, /\.dragCoachSettled \{[^}]*opacity: 0\.42/);
assert.match(css, /\.dragCoachNudge/);
assert.match(board, /COACH_LANE_PX = 24/);
assert.match(board, /coachBelowBoardBox/);
assert.match(board, /visibility: 'visible'/);
assert.match(board, /if \(!portrait && round && help\)/);
assert.match(board, /if \(!next\) return prev;/);

const ui = [board.match(/DRAG_COACH_GUIDE = '([^']+)'/)[1], board.match(/DRAG_COACH_NUDGE = '([^']+)'/)[1], board.match(/DRAG_COACH_SETTLED = '([^']+)'/)[1]].join('');
assert.doesNotMatch(ui, /[A-Za-z]/);
assert.doesNotMatch(ui, /拖曳提示|debug|click|tap/i);

console.log('beast-match3-drag-coach: visible guide, tap nudge, settle copy passed');
