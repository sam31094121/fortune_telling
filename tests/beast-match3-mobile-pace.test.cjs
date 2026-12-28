// 寶石捷連線手機節奏／說明鈕／選角預載／開戰失敗可見性守門。不改戰鬥數值。
const assert = require('node:assert/strict');
const fs = require('node:fs');

const board = fs.readFileSync('components/battlefield/Match3Board.tsx', 'utf8');
const css = fs.readFileSync('components/battlefield/Match3Board.module.css', 'utf8');
const picker = fs.readFileSync('components/battlefield/HardCampaignEntry.tsx', 'utf8');
const pickerCss = fs.readFileSync('components/battlefield/Match3TeamPicker.module.css', 'utf8');

assert.match(board, /MATCH3_COUNTER_HOLD_MS = 280/);
assert.match(board, /MATCH3_IMPACT_BUFFER_MS = 40/);
assert.match(board, /earlyStrikeAt/);
assert.match(board, /counterPreviewAt/);
assert.match(board, /previewHardCounter/);
assert.match(board, /showStrike\(prepared\.actualHits/);
assert.match(board, /later\(applyCounter, Math\.max\(0, impactWait - already\)\)/);
assert.match(board, /window\.scrollTo\(0, 0\)/);
assert.doesNotMatch(board, /RIG_IMPACT_MS \+ 100/);
assert.doesNotMatch(board, /cp\.hits\.length \? 420/);
assert.match(pickerCss, /\.resumeNotice \{[^}]*top: max\(54px/);
assert.doesNotMatch(pickerCss, /\.resumeNotice \{[^}]*top: 79vh/);

assert.match(board, /data-testid="orb-init-error"/);
assert.match(board, /<p className=\{styles\.initErrorText\}>\{holdBlocked/);
assert.doesNotMatch(board, /initErrorText\}><span className=\{styles\.srOnly\}/);
assert.match(css, /\.initErrorText \{[^}]*font-size: 20px/);
assert.match(css, /\.initErrorText \{[^}]*background: #6a1f28/);

assert.match(css, /padding: max\(6px, env\(safe-area-inset-top\)\) max\(10px, env\(safe-area-inset-right\)\)/);
assert.match(css, /\.wrap\[data-mode\^="hard"\] \{[^}]*overflow-x: clip/);
assert.match(css, /\.wrap\[data-mode\^="hard"\] \.head \{ width: 100%; max-width: 100%;/);

assert.match(picker, /function preloadPickerArt/);
assert.match(picker, /preloadPickerArt\(pool\.filter/);
assert.match(pickerCss, /fv1Back/);
assert.match(pickerCss, /\.choiceError/);
assert.match(picker, /className=\{picker\.choiceError\}/);

console.log('beast-match3-mobile-pace: presentation, help inset, picker preload, visible start errors passed');
