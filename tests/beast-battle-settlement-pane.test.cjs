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
assert(/\.settlementPane,[^{]*\{[^}]*overflow-y:\s*auto/.test(css), '12-04: the whole pane is the single scroller (footer follows the shards, never pins over them)');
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


assert(!css.includes('flex: 1 1 0%'), '12-04: content block no longer shrinks into a tiny inner scroll window above a tall footer');
assert(css.includes('gap: 8px'), 'flex gap keeps footer from sitting flush on clipped scroll content');
const scrollAt = css.lastIndexOf('[data-settlement-scroll]');
const scrollBlock = css.slice(scrollAt, css.indexOf('}', scrollAt) + 1);
assert(scrollBlock.includes('flex: 0 0 auto'), 'content block keeps its natural height inside the pane scroller');
assert(/overflow:\s*visible/.test(scrollBlock), 'content block does not clip; the pane scrolls');

console.log('beast-battle-settlement-pane PASS');

// 項目8（12-04）：戰利碎片緊接在勝負橫幅後面；結算層內橫幅收緊、兌換鈕並排，首屏放得下整個碎片框。
const scrollChunk = pane.slice(pane.indexOf('data-settlement-scroll'), pane.indexOf('data-settlement-footer'));
assert(scrollChunk.indexOf('FreeBattleShards') > scrollChunk.indexOf('BattlePanel'), 'shards come after the result banner');
assert(scrollChunk.indexOf('FreeBattleShards') < scrollChunk.indexOf('BeastStakeResult'), 'shards come right after the banner, before stake details');
assert(scrollChunk.indexOf('FreeBattleShards') < scrollChunk.indexOf('data-battle-result'), 'shards come before the trial notice');
assert(/\.settlementScroll \[data-battle-result-banner\]/.test(css), 'banner is compacted only inside the settlement pane');
assert(/\.settlementScroll \[data-free-battle-shards\] div:has\(> button \+ button\) \{[^}]*repeat\(2/.test(css), 'shard exchange buttons sit side by side in the pane');
console.log('beast-battle-settlement-pane 12-04 PASS');
