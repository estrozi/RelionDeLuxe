import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {sequentialDefaults} from '../lib/sequential-defaults.mjs';
import {compatibleInputs,inputField} from '../lib/inputs.mjs';

const layout=JSON.parse(await fs.readFile(new URL('../public/layout-tomo.json',import.meta.url)));
const catalog=JSON.parse(await fs.readFile(new URL('../public/catalog-tomo.json',import.meta.url)));
test('Align tilt-series defaults to CTF or exclusion outputs while browse keeps all compatible files',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'align-tilt-default-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const outputs=[
  {type:2,name:'CtfFind/job001/',file:'tilt_series_ctf.star'},
  {type:57,name:'ExcludeTiltImages/job002/',file:'selected_tilt_series.star'},
  {type:55,name:'AlignTiltSeries/job003/',file:'aligned_tilt_series.star'},
  {type:1,name:'MotionCorr/job004/',file:'corrected_tilt_series.star'}
 ];
 const field=inputField(catalog,55,'in_tiltseries'),group=field.nodeType.split('.')[0];
 const jobs=outputs.map(o=>({name:o.name,type:o.type,status:'Succeeded',outputs:[o.name+o.file]}));
 const state={jobs,nodes:jobs.map(j=>({name:j.outputs[0],type:field.nodeType}))};
 for(const job of jobs){
  const file=job.outputs[0];await fs.mkdir(path.join(root,path.dirname(file)),{recursive:true});await fs.writeFile(path.join(root,file),'data_tilt_series\n');
  const marker=path.join(root,'.Nodes',group,file);await fs.mkdir(path.dirname(marker),{recursive:true});await fs.writeFile(marker,'');
 }
 assert.equal((await sequentialDefaults(root,[],state,layout,catalog,55)).in_tiltseries,jobs[1].outputs[0]);
 assert((await compatibleInputs(root,[],field,state)).entries.some(e=>e.path===jobs[3].outputs[0]));
 state.jobs=jobs.slice(2);assert.equal((await sequentialDefaults(root,[],state,layout,catalog,55)).in_tiltseries,undefined);
 state.jobs=[jobs[0],jobs[2],jobs[3]];assert.equal((await sequentialDefaults(root,[],state,layout,catalog,55)).in_tiltseries,jobs[0].outputs[0]);
});
