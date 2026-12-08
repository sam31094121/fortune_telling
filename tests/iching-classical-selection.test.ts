import assert from 'node:assert/strict';
import { selectClassicalReferences as select } from '../lib/iching-classical-selection';

assert.deepEqual(select(1, []).references, [{hexagram:'primary',passage:'judgment',priority:'primary'}]);
assert.deepEqual(select(1, [2]).references, [{hexagram:'primary',passage:'line',position:2,priority:'primary'}]);
assert.deepEqual(select(43, [1,6]).references.map(r => [r.hexagram,r.position,r.priority]), [['primary',6,'primary'],['primary',1,'secondary']]);
assert.equal(select(43, [1,6]).authorInference, true);
assert.deepEqual(select(1, [1,2,3,4]).references.map(r => [r.hexagram,r.position,r.priority]), [['changed',5,'primary'],['changed',6,'secondary']]);
// 穆姜艮之隨：五爻變，唯二爻不變，取之卦六二。
assert.deepEqual(select(52,[1,3,4,5,6]).references, [{hexagram:'changed',passage:'line',position:2,priority:'primary'}]);
for (const kingWen of [1,2]) assert.equal(select(kingWen,[1,2,3,4,5,6]).references[0].passage,'use');
assert.deepEqual(select(3,[1,2,3,4,5,6]).references, [{hexagram:'changed',passage:'judgment',priority:'primary'}]);
// 原圖乾之否（初二三）前十主貞；乾之益（二三上）後十主悔。
assert.equal(select(1,[1,2,3]).references[0].hexagram,'primary');
assert.equal(select(1,[2,3,6]).references[0].hexagram,'changed');
for(let hex=1;hex<=64;hex++) for(let mask=0;mask<64;mask++) {
  const moving = [1,2,3,4,5,6].filter(position=>mask & (1 << (position-1)));
  const actual=select(hex,moving);
  assert.equal(actual.status,'SELECTED');
  assert.ok(actual.references.length>0);
}
assert.throws(()=>select(0,[]));
assert.throws(()=>select(65,[]));
assert.throws(()=>select(1,[1,1]));
assert.throws(()=>select(1,[7]));
console.log('PASS: 4096種取辭位置；不代表經注校勘或完整解卦接入已完成');
