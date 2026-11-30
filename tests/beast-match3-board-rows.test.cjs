/** 困難關新局 7 列；舊 8 列中途存檔仍可驗證／補珠。 */
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, f);

const C = require('../lib/beast-game/match3/config.ts');
const R = require('../lib/beast-game/match3/board-rows.ts');
const M = require('../lib/beast-game/match3/index.ts');

let pass = 0; const t = (n, f) => { f(); pass++; console.log('  ok ' + n); };

t('模式表：困難／困難 II 都是 7×7＝49，簡單仍 7×5', () => {
  assert.equal(C.MATCH3_MODES.hard45.rows, 7);
  assert.equal(C.MATCH3_MODES.hard45b.rows, 7);
  assert.equal(C.MATCH3_MODES.hard45.cols, 7);
  assert.equal(C.MATCH3_MODES.medium.rows, 5);
  assert.equal(R.HARD_ROWS, 7);
  assert.equal(R.HARD_ROWS_LEGACY, 8);
  assert.equal(R.boardRowsForTurn('hard45'), 7);
  assert.equal(R.boardRowsForTurn('hard45b'), 7);
  assert.equal(R.boardRowsForTurn('medium'), 5);
});

t('新 7 列盤：列數跟模式表走，路徑上限 49', () => {
  const board = Array.from({ length: 7 }, () => Array(7).fill('FIRE'));
  const magic = Array.from({ length: 7 }, () => Array(7).fill(0));
  assert.equal(R.boardRowsForTurn('hard45', board, magic), 7);
  assert.equal(R.maxPathLengthForRows(7), 49);
});

t('舊 8 列中途存檔：盤面與魔珠都是 8 列時沿用 8，路徑上限 56', () => {
  const board = Array.from({ length: 8 }, () => Array(7).fill('WATER'));
  const magic = Array.from({ length: 8 }, () => Array(7).fill(0));
  assert.equal(R.boardRowsForTurn('hard45', board, magic), 8);
  assert.equal(R.boardRowsForTurn('hard45b', board, magic), 8);
  assert.equal(R.maxPathLengthForRows(8), 56);
  assert.equal(R.boardRowsForTurn('medium', board, magic), 5, '簡單關不因 8 列盤而改列數');
});

t('8 列盤但魔珠列數對不上：不當作舊存檔，回到 7', () => {
  const board = Array.from({ length: 8 }, () => Array(7).fill('FIRE'));
  const magic = Array.from({ length: 7 }, () => Array(7).fill(0));
  assert.equal(R.boardRowsForTurn('hard45', board, magic), 7);
});

t('產生 7 列與 8 列盤都滿列滿欄，開局無現成三連', () => {
  for (const rows of [7, 8]) {
    const board = M.generateDragBoard(M.seededRng(49 + rows), rows, 7, true);
    const magic = M.emptyMagic(board);
    assert.equal(board.length, rows);
    assert.equal(board[0].length, 7);
    assert.equal(magic.length, rows);
    assert.equal(magic[0].length, 7);
    assert.equal(M.findGroups(board, true).length, 0);
  }
});

console.log('beast-match3-board-rows: ' + pass + ' passed');
