import assert from 'node:assert/strict';
import {
  printAnnualShenShaInk,
  printLifeStageAgeInk,
  printShenShaInk,
  printTenGodInk,
  printTwelveStageInk,
} from '../lib/print-shensha-ink';

assert.equal(printShenShaInk('tianyi'), 'gold');
assert.equal(printShenShaInk('tiande'), 'gold');
assert.equal(printShenShaInk('fuxing'), 'gold');
assert.equal(printShenShaInk('taijiGuiren'), 'gold');
assert.equal(printShenShaInk('taohua'), 'gold');
assert.equal(printShenShaInk('waiTaohua'), 'gold');
assert.equal(printShenShaInk('longde'), 'gold');
assert.equal(printShenShaInk('jinkui'), 'gold');

assert.equal(printShenShaInk('yangren'), 'red');
assert.equal(printShenShaInk('xueren'), 'red');
assert.equal(printShenShaInk('zaisha'), 'red');
assert.equal(printShenShaInk('jiangxing'), 'red');
assert.equal(printShenShaInk('yima'), 'red');
assert.equal(printShenShaInk('huagai'), 'red');
assert.equal(printShenShaInk('liue'), 'red');
assert.equal(printShenShaInk('tiangou'), 'red');
assert.equal(printShenShaInk('unknownStar'), 'red');

for (const name of ['正官', '正財', '正印', '食神']) assert.equal(printTenGodInk(name), 'gold', name);
for (const name of ['七殺', '傷官', '劫財', '偏印', '比肩', '偏財']) assert.equal(printTenGodInk(name), 'red', name);
assert.equal(printTenGodInk('日主'), null);
assert.equal(printTenGodInk('未定'), null);

for (const name of ['長生', '冠帶', '臨官', '帝旺']) assert.equal(printTwelveStageInk(name), 'gold', name);
for (const name of ['沐浴', '衰', '病', '死', '墓', '絕', '胎', '養']) assert.equal(printTwelveStageInk(name), 'red', name);
assert.equal(printTwelveStageInk('UNKNOWN'), null);
assert.equal(printLifeStageAgeInk(), 'gold');

assert.equal(printAnnualShenShaInk('龍德'), 'gold');
assert.equal(printAnnualShenShaInk('福德'), 'gold');
assert.equal(printAnnualShenShaInk('太歲'), 'red');
assert.equal(printAnnualShenShaInk('太陽'), 'red');
assert.equal(printAnnualShenShaInk('太陰'), 'red');
assert.equal(printAnnualShenShaInk('死符'), 'red');
assert.equal(printAnnualShenShaInk('白虎'), 'red');
assert.equal(printAnnualShenShaInk('病符'), 'red');
assert.equal(printAnnualShenShaInk('暫時無法取得'), 'red');

console.log('PASS: print shensha ink maps auspicious to gold and others to red');
