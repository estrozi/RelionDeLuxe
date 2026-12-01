import test from 'node:test';import assert from 'node:assert/strict';import {ctfPowerSpectra} from '../lib/ctf-power-spectra.mjs';
test('CTF power-spectrum constraint follows registered MotionCorr outputs and aliases',async()=>{
 const state={jobs:[{name:'MotionCorr/job002/',alias:'MotionCorr/aligned/',type:1,outputs:['MotionCorr/job002/corrected_micrographs.star']}]};let saved='No';const adapter={call:async()=>({values:{do_save_ps:saved}})};
 for(const input of ['MotionCorr/job002/corrected_micrographs.star','MotionCorr/aligned/corrected_micrographs.star','/project/MotionCorr/job002/corrected_micrographs.star']){const rule=await ctfPowerSpectra('/project',adapter,state,input,1);assert(rule.disabled);assert.match(rule.reason,/job002/);}
 saved='Yes';assert.equal((await ctfPowerSpectra('/project',adapter,state,state.jobs[0].outputs[0],1)).disabled,false);
 saved='No';assert.equal((await ctfPowerSpectra('/project',adapter,state,'elsewhere.star',1)).disabled,true);state.jobs[0].type=2;assert.equal((await ctfPowerSpectra('/project',adapter,state,state.jobs[0].outputs[0],1)).disabled,true);
});

test('unregistered corrected micrographs STAR still permits saved spectra',async t=>{
 const fs=await import('node:fs/promises'),os=await import('node:os'),path=await import('node:path');
 const project=await fs.mkdtemp(path.join(os.tmpdir(),'ctf-ps-'));t.after(()=>fs.rm(project,{recursive:true,force:true}));
 const name='MotionCorr/job003/',file=name+'corrected_micrographs.star';
 await fs.mkdir(path.join(project,name),{recursive:true});
 await fs.writeFile(path.join(project,file),'data_micrographs\nloop_\n_rlnMicrographName\n_rlnCtfPowerSpectrum\na.mrc a_ps.mrc\n');
 const state={jobs:[{name,type:1,outputs:[]}]},adapter={call:async()=>({values:{do_save_ps:'Yes'}})};
 assert.equal((await ctfPowerSpectra(project,adapter,state,file,1)).disabled,false);
 assert.equal((await ctfPowerSpectra(project,adapter,state,'MotionCorr/job003/other.star',1)).disabled,true);
});

test('saved spectra remain available after Subset selection',async t=>{
 const fs=await import('node:fs/promises'),os=await import('node:os'),path=await import('node:path');
 const project=await fs.mkdtemp(path.join(os.tmpdir(),'ctf-selected-'));t.after(()=>fs.rm(project,{recursive:true,force:true}));
 const file='Select/job004/micrographs.star';await fs.mkdir(path.join(project,'Select/job004'),{recursive:true});
 await fs.writeFile(path.join(project,file),'data_micrographs\nloop_\n_rlnMicrographName\n_rlnCtfPowerSpectrum\na.mrc a_ps.mrc\n');
 const state={jobs:[{name:'Select/job004/',type:7,outputs:[file]}]},adapter={call:async()=>{throw Error('No producer settings needed');}};
 assert.deepEqual((await ctfPowerSpectra(project,adapter,state,file,1)).disabled,false);
 await fs.writeFile(path.join(project,file),'data_micrographs\nloop_\n_rlnMicrographName\na.mrc\n');
 assert.equal((await ctfPowerSpectra(project,adapter,state,file,1)).disabled,true);
});
