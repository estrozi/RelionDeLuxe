import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {downloadableOutput} from '../public/node-download.js';
import {attachExtractionOutputs} from '../lib/extraction-outputs.mjs';

test('only the requested finished output types use a download action',()=>{
 for(const [type,file] of [[15,'PostProcess/job001/postprocess.star'],[20,'Polish/job002/opt_params_all_groups.txt'],[5,'Extract/job003/extractpick.star']]){
  assert.equal(downloadableOutput(type,file,'Output'),true);
  assert.equal(downloadableOutput(type,file,'Input'),false);
 }
 assert.equal(downloadableOutput(5,'Extract/job003/particles.star','Output'),false);
 assert.equal(downloadableOutput(15,'PostProcess/job001/other.star','Output'),false);
});

test('completed extraction hides an absent reextract.star but keeps a real one',async t=>{
 const project=await fs.mkdtemp(path.join(os.tmpdir(),'extract-outputs-'));t.after(()=>fs.rm(project,{recursive:true,force:true}));
 const missing='Extract/job001/reextract.star',present='Extract/job002/reextract.star';
 await fs.mkdir(path.join(project,'Extract/job002'),{recursive:true});await fs.writeFile(path.join(project,present),'data_particles\n');
 const state={jobs:[{name:'Extract/job001/',type:5,status:'Succeeded',outputs:[missing,'Extract/job001/particles.star']},{name:'Extract/job002/',type:5,status:'Succeeded',outputs:[present]}],nodes:[{name:missing},{name:present}]};
 await attachExtractionOutputs(project,state);
 assert.deepEqual(state.jobs[0].outputs,['Extract/job001/particles.star']);
 assert.deepEqual(state.jobs[1].outputs,[present]);assert.deepEqual(state.nodes,[{name:present}]);
});
