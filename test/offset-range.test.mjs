import test from 'node:test';
import assert from 'node:assert/strict';
import {boxSizeFromOptics,offsetReachGeometry} from '../public/offset-range.js';

test('particle optics give an unambiguous box size',()=>{
 assert.equal(boxSizeFromOptics([{boxSize:256},{boxSize:'256'}]),256);
 assert.throws(()=>boxSizeFromOptics([{boxSize:256},{boxSize:128}]),/different/);
 assert.throws(()=>boxSizeFromOptics([{boxSize:0}]),/valid/);
});
test('translation radius occupies twice its value in the particle box',()=>{
 const geometry=offsetReachGeometry(256,32);
 assert.equal(geometry.outer,88);
 assert.equal(geometry.side,22);
 assert.equal(geometry.x,45);
 assert.equal(geometry.exceedsBox,false);
 assert.equal(offsetReachGeometry(256,129).exceedsBox,true);
 assert.equal(offsetReachGeometry(256,-1),null);
 assert.equal(offsetReachGeometry(0,5),null);
});
