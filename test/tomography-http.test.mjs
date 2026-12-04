import {bridge} from './helpers/native-bridge.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {NativeAdapter} from '../lib/native.mjs';
const root=new URL('..',import.meta.url);
for(const demo of [true,false])test('STA HTTP startup, assets and '+(demo?'demo configuration':'native preflight and scheduling'),{skip:!demo&&!bridge,timeout:20000},async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'sta-http-')),port=demo?24782:24783,origin='http://127.0.0.1:'+port;
 let child;
 try{
  if(demo)await fs.writeFile(path.join(dir,'slow-fidder'),'#!/bin/sh\nsleep 25\n',{mode:0o700});
  if(!demo)await new NativeAdapter(dir,path.resolve(bridge),{...process.env,RELIONDELUXE_MODE:'tomo'}).call(['init']);
  child=spawn(process.execPath,['server.mjs','--accept-startup-warnings','--no-browser','--tomo','--project',dir,'--port',String(port),...(demo?['--demo']:['--bridge',path.resolve(bridge)])],{cwd:root,env:{...process.env,...(demo?{RELIONDELUXE_FIDDER:path.join(dir,'slow-fidder')}:{})},stdio:['ignore','pipe','pipe']});let output='';
  child.stderr.on('data',chunk=>output+=chunk);
  const token=await new Promise((resolve,reject)=>{child.stdout.on('data',chunk=>{output+=chunk;const m=output.match(/#token=([a-f0-9]+)/);if(m)resolve(m[1]);});child.once('error',reject);child.once('exit',code=>reject(Error('Server exited '+code+': '+output)));});
  const headers={'X-Relion-Token':token};const get=async uri=>{const r=await fetch(origin+uri,{headers});assert.equal(r.status,200);return r.json();};
  const post=async(uri,data)=>{const r=await fetch(origin+'/api/'+uri,{method:'POST',headers:{...headers,'Content-Type':'application/json','X-Request-ID':randomUUID()},body:JSON.stringify(data)});const result=await r.json();assert.equal(r.status,200,JSON.stringify(result));return result;};
  const config=await get('/api/config');assert.equal(config.mode,'tomo');assert.equal(config.layout[0].id,50);assert.deepEqual(config.catalog.map(s=>s.id).sort((a,b)=>a-b),config.layout.map(l=>l.id).sort((a,b)=>a-b));assert.equal(new Set(config.catalog.map(s=>s.id)).size,config.catalog.length);assert.equal((await get('/api/state')).jobs.length,0);assert.deepEqual((await get('/api/trash')).entries,[]);
  assert.equal(config.layout[config.layout.findIndex(l=>l.name==='Motion correction')+1].name,'Fidder');
  assert.equal(typeof config.fidderAvailable,'boolean');
  assert.equal(config.executionKeys.includes('imod_dir'),!process.env.IMOD_DIR);
  assert.equal(config.executionDefaults.fn_batchtomo_exe,'/programs/x86_64-linux/imod/5.2.17b/imod_5.2.17/bin/batchruntomo');
  if(!process.env.IMOD_DIR){assert.equal(config.executionDefaults.imod_dir,'/programs/x86_64-linux/imod/5.2.17b/IMOD');const saved=await post('project-defaults',{values:{imod_dir:'/custom/IMOD',fn_batchtomo_exe:''}});assert.equal(saved.values.imod_dir,'/custom/IMOD');assert.equal((await get('/api/config')).executionDefaults.imod_dir,'/custom/IMOD');}
  if(demo&&!process.env.IMOD_DIR){
   const executable=path.join(dir,'batchruntomo');
   await fs.writeFile(executable,'#!/bin/sh\nif [ -z "$IMOD_DIR" ]; then echo "IMOD_DIR is not defined!" >&2; exit 1; fi\necho "Usage: batchruntomo"\n',{mode:0o700});
   const query=new URLSearchParams({key:'fn_batchtomo_exe',value:executable});
   assert.equal((await get('/api/executable-health?'+query)).status,'pass');
   query.set('imod_dir','');assert.equal((await get('/api/executable-health?'+query)).status,'fail');
   query.set('imod_dir','/edited/IMOD');assert.equal((await get('/api/executable-health?'+query)).status,'pass');
  }
  for(const file of ['app.js','template-resources.js','job-ports.js'])assert.match((await fetch(origin+'/'+file)).headers.get('content-type'),/javascript/);
  if(!demo){
   await post('project-defaults',{values:{globalNcpus:'4',globalNgpus:'1',gpu_ids:'',do_queue:'No',fn_ctffind_exe:'',fn_motioncor2_exe:'',fn_resmap:''}});
   const req={type:50,values:{movie_files:'Movies/*.mrc',mdoc_files:'MDOC/*.mdoc',dose_rate:'2.0'}};
   const warning=await post('schedule',req);assert(warning.verificationWarning);assert(warning.verification.report.some(r=>r.severity==='warning'));
   const scheduled=await post('schedule',{...req,verificationApproval:warning.approval});assert.equal(scheduled.name,'Import/job001/');
   const motionRequest={type:1,values:{input_star_mics:'Import/job001/tilt_series.star',do_own_motioncor:'Yes',do_queue:'No'}};let motion=await post('schedule',motionRequest);if(motion.verificationWarning){assert(motion.approval);assert.equal((await get('/api/state')).jobs.length,1);motion=await post('schedule',{...motionRequest,verificationApproval:motion.approval});}assert.equal(motion.name,'MotionCorr/job002/',JSON.stringify(motion));
   const choices=await get('/api/inputs?type=1&field=input_star_mics');assert(choices.entries.some(e=>e.path==='Import/job001/tilt_series.star'));
  }
 }finally{if(child&&child.exitCode===null){child.kill();await once(child,'exit');}await fs.rm(dir,{recursive:true,force:true});}
});
