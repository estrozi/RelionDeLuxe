import test from 'node:test';
import assert from 'node:assert/strict';
import {preflight} from '../lib/preflight.mjs';

test('LoG range is checked at submission without changing either typed value',async()=>{
 const layout={name:'Auto-picking'},schema={options:[]},adapter={call:()=>{throw Error('Range should be rejected before native preview');}};
 for(const max of ['1','', '79','NaN']){
  const values={do_log:'Yes',log_diam_min:'80',log_diam_max:max};
  await assert.rejects(preflight({layout,schema,values,adapter,project:'/tmp',action:'preview'}),/LoG diameters must be positive/);
  assert.equal(values.log_diam_max,max);
 }
});
