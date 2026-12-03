'use strict';
const assert = require('assert');
const fs = require('fs'), path = require('path');

const css = fs.readFileSync(path.join(__dirname, '../components/battlefield/BattleScreen.module.css'), 'utf8');
assert(css.includes("bottom: var(--battle-dock-h, 164px)"), 'settlement pane sits above the dock reserve');
assert(css.includes('[data-settlement-pane]'), 'settlement pane selector present');
assert(/z-index:\s*8/.test(css), 'settlement pane z-index is below the dock (9)');
const hideRule = ".split[data-dock='true'][data-finished='true']:has(> [data-settlement-pane]) > [data-battle-controls]";
assert(css.includes(hideRule), 'in-flow controls freeze/hide only when the settlement pane is present');
const hideAt = css.indexOf(hideRule);
const hideBlock = css.slice(hideAt, css.indexOf('}', hideAt) + 1);
assert(hideBlock.includes('min-height: var(--battle-controls-reserve, 141.5px)'), 'finished in-flow bar stays reserved height');
assert(hideBlock.includes('max-height: var(--battle-controls-reserve, 141.5px)'), 'finished in-flow bar cannot grow to 76dvh');
assert(hideBlock.includes('visibility: hidden'), 'in-flow bar is hidden under the pane');
assert(hideBlock.includes('pointer-events: none'), 'in-flow bar does not intercept taps');

const later76 = css.lastIndexOf('76dvh');
assert(later76 < hideAt, '76dvh finished max-height is overridden by the settlement freeze rule');

const page = fs.readFileSync(path.join(__dirname, '../app/beast-game/battlefield/page.tsx'), 'utf8');
assert(page.includes('data-settlement-pane'), 'battlefield renders a settlement pane');
assert(page.includes("useBattleControlsReserve(match?.status === 'PLAYING' || match?.status === 'FINISHED')"), 'reserve stays on through FINISHED');
const paneStart = page.indexOf('data-settlement-pane');
assert(paneStart > 0);
const pane = page.slice(paneStart, page.indexOf('BattleDock', paneStart));
assert(pane.includes('BeastStakeResult'), 'stake result lives in the pane');
assert(pane.includes('data-battle-result'), 'trial result copy lives in the pane');
assert(pane.includes('FreeBattleShards'), 'shards live in the pane');
assert(pane.includes('StarterPackAfterBattle'), 'starter pack lives in the pane');
assert(pane.includes('重新選卡挑戰本關') || pane.includes('保存完成・前往下一關選卡'), 'settlement actions live in the pane');
// in-flow footer must not still own the finished buttons
const controlsEnd = page.indexOf('data-settlement-pane');
const inFlow = page.slice(0, controlsEnd);
assert(!/match\?\.status === 'FINISHED' && !playing && !inspection/.test(inFlow), 'finished footer is not inside in-flow controls');

const turn = fs.readFileSync(path.join(__dirname, '../components/BeastTurnGame.tsx'), 'utf8');
assert(turn.includes('data-settlement-pane'), 'free battle also uses a settlement pane');
assert(turn.includes("useBattleControlsReserve(match?.status === 'PLAYING' || match?.status === 'FINISHED')"), 'free battle keeps reserve through finish');
assert(turn.includes('data-free-result-actions'), 'free-battle result actions stay in the pane');
const tPane = turn.slice(turn.indexOf('data-settlement-pane'));
assert(tPane.includes('同陣容再戰') && tPane.includes('更換陣容'), 'free-battle buttons live in the pane');

console.log('beast-battle-settlement-pane PASS');
