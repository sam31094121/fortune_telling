'use strict';
// 項目9／10（業主 2026-12-04）：最後一隻不讓出戰卡列長高；「繼續，阿修羅換卡」與「？」點擊範圍至少 44×44、版面不動。
const assert = require('assert');
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const dockCss = read('components/battlefield/BattleDock.module.css');
const dockTsx = read('components/battlefield/BattleDock.tsx');
assert(!/data-last-ally='true'\] > \.card > span:first-child \{ width: 100%/.test(dockCss), 'last ally card face is not enlarged (dock height would grow ~150px)');
assert(!/minmax\(0, min\(46%, 184px\)\)/.test(dockCss), 'last ally card is not widened to 46%/184px');
assert(/\.dock\[data-last-ally='true'\] \{[^}]*grid-auto-columns: calc\(\(100% - \(var\(--dock-count, 5\) - 1\) \* 6px\) \/ var\(--dock-count, 5\)\)/.test(dockCss), 'last ally keeps the same column width as a normal dock slot');
assert(/'--dock-count': team\.length/.test(dockTsx), 'BattleDock passes the team size for the slot width');

const panelCss = read('components/battlefield/BattlePanel.module.css');
assert(/\.compactActions > \.actionButton \{[^}]*min-height: 44px/.test(panelCss), '繼續，阿修羅換卡 is at least 44px tall');

const paceCss = read('components/battlefield/BattlePace.module.css');
assert(/\.infoBtn \{[^}]*width: 22px; height: 22px/.test(paceCss), 'flattened header keeps the 22px ? circle');
assert(/\.pace \{ height: 28px !important/.test(paceCss), 'flattened 28px pace bar is kept');
const m = paceCss.match(/\.infoBtn::before \{([^}]*)\}/);
assert(m, '? has an invisible hit expansion');
const px = k => -Number((m[1].match(new RegExp(k + ':\\s*(-?\\d+)px')) || [])[1]);
assert(22 + px('left') + px('right') >= 44, '? hit width >= 44');
assert(22 + px('top') + px('bottom') >= 44, '? hit height >= 44');
assert(px('left') <= 4, '? hit expansion does not reach into the 自動 button (4px gap)');
console.log('beast-battle-items9-10 PASS');
