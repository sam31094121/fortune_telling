import assert from 'node:assert/strict';
import { printShenShaInk } from '../lib/print-shensha-ink';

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

console.log('PASS: print shensha ink maps auspicious to gold and others to red');
