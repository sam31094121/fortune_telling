'use strict';
// 項目6（業主 12-01）：手機／平板擊倒後保留開局敵方列高（--foe-row-reserve），棋盤與珠徑不跳；頂列保留 44px。
const fs = require('fs'), path = require('path'), assert = require('assert');
const tsx = fs.readFileSync(path.join(__dirname, '../components/battlefield/Match3Board.tsx'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../components/battlefield/Match3Board.module.css'), 'utf8');
const m = tsx.match(/const wide = ([^;]+);/);
assert(m, 'reserve gate found');
assert(!/innerWidth\s*>=\s*1000/.test(m[1]), 'reserve no longer limited to >=1000');
assert(/data-landscape-play/.test(m[1]) && /data-guardian-duel/.test(m[1]), 'landscape split and guardian duel still excluded');
const rule = '.wrap[data-mode^="hard"]:not([data-landscape-play="true"]) > .foes:not([data-guardian-duel="true"]) { min-height: var(--foe-row-reserve, 0px); align-content: start; }';
const at = css.indexOf(rule);
assert(at > 0, 'reserve css rule present');
const before = css.slice(0, at), open = (before.match(/\{/g) || []).length - (before.match(/\}/g) || []).length;
assert.strictEqual(open, 0, 'reserve rule is top-level (not inside a width media query)');
assert(/\.wrap\[data-mode\^="hard"\]:not\(\[data-landscape-play="true"\]\) > \.head \{ min-height: 44px; \}/.test(css), 'hard header keeps 44px');
console.log('beast-match3-ko-reserve PASS');
