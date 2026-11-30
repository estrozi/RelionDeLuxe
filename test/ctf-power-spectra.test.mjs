undefined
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
