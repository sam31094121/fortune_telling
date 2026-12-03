'use strict';
const assert = require('assert');
const fs = require('fs'), path = require('path');

const css = fs.readFileSync(path.join(__dirname, '../components/battlefield/BattleScreen.module.css'), 'utf8');
assert(css.includes("bottom: var(--battle-dock-h, 164px)"), 'settlement pane sits above the dock reserve');
assert(css.includes('[data-settlement-pane]'), 'settlement pane selector present');
assert(/z-index:\s*80/.test(css), 'settlement pane stacks above OpponentShred/AsuraDeathFx (body, fixed, z-index 40 / default 60)');
assert(css.includes("[data-finished='true']::before"), 'full-width mask covers body-ported shred beside the 640px column');
assert(/\.split\[data-dock='true'\]\[data-finished='true'\]::before[^{]*\{[^}]*z-index:\s*70/.test(css), 'mask z-index 70 is above shred 40 and below the pane 80');
assert(/\.page:has\(\[data-settlement-pane\]\) \.header[^{]*\{[^}]*z-index:\s*90/.test(css), 'header stays above the mask so 回首頁 remains visible');

assert(!/\.split\[data-dock='true'\] > \[data-settlement-pane\][^}]*z-index:\s*8;/.test(css), 'settlement pane is no longer z-index 8');
assert(css.includes("[data-finished='true'] > [data-battle-visual]"), 'finished arena visual is hidden behind the opaque pane');
assert(/flex:\s*1 1 0%/.test(css), 'scroll area is flex 1 1 0% so it ends above the footer');
assert(/\[data-settlement-pane\][^}]*gap:\s*8px/.test(css) , 'pane keeps a gap between scroll and footer');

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

const footerAt = css.lastIndexOf('[data-settlement-footer]');
assert(footerAt > hideAt, 'footer rule is present');
const footerBlock = css.slice(footerAt, css.indexOf('}', footerAt) + 1);
assert(footerBlock.includes('position: static'), 'settlement footer is not sticky and cannot cover scroll content');
assert(footerBlock.includes('flex: 0 0 auto'), 'settlement footer stays at the bottom of the pane flex column');

const page = fs.readFileSync(path.join(__dirname, '../app/beast-game/battlefield/page.tsx'), 'utf8');
assert(page.includes('data-settlement-pane'), 'battlefield renders a settlement pane');
assert(page.includes("useBattleControlsReserve(match?.status === 'PLAYING' || match?.status === 'FINISHED')"), 'reserve stays on through FINISHED');
const paneStart = page.indexOf('data-settlement-pane');
assert(paneStart > 0);
const pane = page.slice(paneStart, page.indexOf('BattleDock', paneStart));
assert(pane.includes('BattlePanel'), 'result banner (BattlePanel) lives in the pane, not only in hidden controls');
assert(pane.includes('data-settlement-scroll'), 'pane has a dedicated scroll region');
assert(pane.includes('data-settlement-footer'), 'pane has a dedicated footer region');
assert(pane.includes('BeastStakeResult'), 'stake result lives in the pane');
assert(pane.includes('data-battle-result'), 'trial result copy lives in the pane');
assert(pane.includes('FreeBattleShards'), 'shards live in the scroll region');
assert(pane.includes('StarterPackAfterBattle'), 'starter pack lives in the pane');
assert(pane.includes('重新選卡挑戰本關') || pane.includes('保存完成・前往下一關選卡'), 'settlement actions live in the pane');
const footerChunk = pane.slice(pane.indexOf('data-settlement-footer'));
assert(footerChunk.includes('StarterPackAfterBattle'), 'starter-pack status belongs in the footer, not over the shard list');
assert(footerChunk.includes('重新選卡挑戰本關') || footerChunk.includes('保存完成・前往下一關選卡'), 'primary actions belong in the footer');
// in-flow footer must not still own the finished buttons
const inFlow = page.slice(0, paneStart);
assert(!/match\?\.status === 'FINISHED' && !playing && !inspection/.test(inFlow), 'finished footer is not inside in-flow controls');

const turn = fs.readFileSync(path.join(__dirname, '../components/BeastTurnGame.tsx'), 'utf8');
assert(turn.includes('data-settlement-pane'), 'free battle also uses a settlement pane');
assert(turn.includes("useBattleControlsReserve(match?.status === 'PLAYING' || match?.status === 'FINISHED')"), 'free battle keeps reserve through finish');
assert(turn.includes('data-free-result-actions'), 'free-battle result actions stay in the pane');
const tPane = turn.slice(turn.indexOf('data-settlement-pane'));
assert(tPane.includes('BattlePanel'), 'free-battle result banner lives in the pane');
assert(tPane.includes('data-settlement-scroll') && tPane.includes('data-settlement-footer'), 'free-battle pane uses the same scroll/footer split');
assert(tPane.includes('同陣容再戰') && tPane.includes('更換陣容'), 'free-battle buttons live in the pane');


assert(css.includes('flex: 1 1 0%'), 'scroll area is flex 1 1 0% so it shrinks and ends above the footer');
assert(css.includes('gap: 8px'), 'flex gap keeps footer from sitting flush on clipped scroll content');
const scrollAt = css.lastIndexOf('[data-settlement-scroll]');
const scrollBlock = css.slice(scrollAt, css.indexOf('}', scrollAt) + 1);
assert(scrollBlock.includes('min-height: 0'), 'scroll min-height 0 allows shrinking');
assert(/overflow-y:\s*auto/.test(scrollBlock), 'overflow is only inside the scroll area');

console.log('beast-battle-settlement-pane PASS');

