import test from 'node:test';
import assert from 'node:assert/strict';
import {sphereFitButtonState,sphereFitSpacingEditable} from '../public/tomo-editor.js';

test('sphere fit start remains disabled until fit ends or is cancelled',()=>{
 assert.deepEqual(sphereFitButtonState(null,false,true,true),{startDisabled:false,endDisabled:true});
 for(const length of [0,3])assert.deepEqual(sphereFitButtonState({points:Array(length)},false,true,true),{startDisabled:true,endDisabled:true});
 assert.deepEqual(sphereFitButtonState({points:Array(4)},false,true,true),{startDisabled:true,endDisabled:false});
 assert.equal(sphereFitButtonState(null,false,true,true).startDisabled,false);
 assert.equal(sphereFitButtonState(null,false,false,true).startDisabled,true);
 assert.equal(sphereFitSpacingEditable({points:[]},false,true),true);
 assert.equal(sphereFitSpacingEditable({points:[]},true,true),false);
 assert.equal(sphereFitSpacingEditable(null,false,true),false);
});
