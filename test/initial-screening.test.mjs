import test from 'node:test';
import assert from 'node:assert/strict';
import {initialScreeningType} from '../public/initial-screening.js';

const config={mode:'spa',screeningReadRoot:'/mnt/collection',layout:[{id:0,name:'Import'},{id:1002,name:'Screening'}]};
test('new SPA project opens Screening only when its read root has images',async()=>{
 const routes=[],api=async route=>{routes.push(route);return {count:3};};
 assert.equal(await initialScreeningType(config,[],api),1002);
 assert.deepEqual(routes,['screening-count?path=%2Fmnt%2Fcollection']);
 assert.equal(await initialScreeningType(config,[],async()=>({count:0})),null);
 assert.equal(await initialScreeningType(config,[],async()=>{throw Error('host down');}),null);
});
test('existing jobs, STA, and absent read root retain their usual startup selection',async()=>{
 const never=()=>{throw Error('Unexpected image scan');};
 assert.equal(await initialScreeningType(config,[{name:'Import/job001/'}],never),null);
 assert.equal(await initialScreeningType({...config,mode:'tomo'},[],never),null);
 assert.equal(await initialScreeningType({...config,screeningReadRoot:''},[],never),null);
});
