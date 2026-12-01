import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import {createHash} from 'node:crypto';
import {logPreviewArgs,logPickingPreview,logPreviewMicrograph} from '../lib/log-picking-preview.mjs';
const values={do_log:'Yes',log_diam_min:'150',log_diam_max:'180',log_maxres:'20',log_adjust_thr:'-1',log_upper_thr:'5',log_invert:'Yes',fn_input_autopick:'micrographs.star'};
test('LoG arguments match native flags and reject unsupported settings',()=>{
 const a=logPreviewArgs(values);assert.ok(a.includes('--Log_invert'));assert.equal(a[a.indexOf('--lowpass')+1],'20');assert.equal(a[a.indexOf('--LoG_adjust_threshold')+1],'-1');assert.ok(!logPreviewArgs({...values,log_upper_thr:'999'}).includes('--LoG_upper_threshold'));
 assert.throws(()=>logPreviewArgs({...values,other_args:'--anything'}),/Additional/);assert.throws(()=>logPreviewArgs({...values,log_diam_min:'200'}),/diameters/);
});
test('one-image input, optics retained, coordinates returned, temporary files cleaned on success and failure',async()=>{
 const project=await fs.mkdtemp(path.join(os.tmpdir(),'log-test-')),old=process.env.PATH;
 try{
 await fs.mkdir(path.join(project,'bin'));process.env.PATH=path.join(project,'bin')+':'+old;
 await fs.writeFile(path.join(project,'image.mrc'),'test');
 await fs.writeFile(path.join(project,'other.mrc'),'test');
 await fs.writeFile(path.join(project,'micrographs.star'),'data_optics\nloop_\n_rlnOpticsGroup\n_rlnMicrographPixelSize\n1 1.25\n\ndata_micrographs\nloop_\n_rlnMicrographName\n_rlnOpticsGroup\n_rlnDefocusU\nimage.mrc 1 20000\nother.mrc 1 10000\n');
 const seed='draft-id',chosen=logPreviewMicrograph({mics:[{file:'image.mrc',defocusU:20000},{file:'other.mrc',defocusU:10000}]},seed).file;
 const revision=createHash('sha256').update(await fs.readFile(path.join(project,'micrographs.star'))).digest('hex');
 const exe=path.join(project,'bin','relion_autopick');
 await fs.writeFile(exe,`#!/usr/bin/env node\nconst fs=require('fs');const s=fs.readFileSync('input.star','utf8');if(s.includes('other.mrc')||s.includes('image.mrc')||!s.includes('1.25')||!fs.existsSync('micrograph.mrc'))process.exit(3);fs.writeFileSync('output/micrograph_autopick.star','data_\\nloop_\\n_rlnCoordinateX\\n_rlnCoordinateY\\n_rlnAutopickFigureOfMerit\\n15 25 2.5\\n');`,{mode:0o755});
 const r=await logPickingPreview(project,[],{values,micrograph:chosen,revision});assert.deepEqual(r.points,[{x:15,y:25,fom:2.5}]);assert.equal(r.diameter,165);assert.deepEqual(await fs.readdir(path.join(project,'.reliondeluxe')),[]);
 const other=chosen==='image.mrc'?'other.mrc':'image.mrc';
 const alternate=await logPickingPreview(project,[],{values,micrograph:other,revision});assert.deepEqual(alternate.points,r.points);
 await assert.rejects(logPickingPreview(project,[],{values,micrograph:'missing.mrc',revision}),/changed/);
 await assert.rejects(logPickingPreview(project,[],{values,micrograph:chosen,revision:'old'}),/changed/);
 await fs.writeFile(exe,`#!/usr/bin/env node\nprocess.exit(2);`,{mode:0o755});await assert.rejects(logPickingPreview(project,[],{values,micrograph:chosen,revision}));assert.deepEqual(await fs.readdir(path.join(project,'.reliondeluxe')),[]);
 }finally{process.env.PATH=old;await fs.rm(project,{recursive:true,force:true});}
});

test('preview seed samples all micrographs and is stable between image and picking',()=>{
 const snapshot={mics:[{file:'high.mrc',defocusU:50000},{file:'low.mrc',defocusU:10000},{file:'missing-defocus.mrc',defocusU:null}]};
 const chosen=logPreviewMicrograph(snapshot,'stable-draft');
 assert.equal(logPreviewMicrograph(snapshot,'stable-draft'),chosen);
 assert(snapshot.mics.includes(chosen));
 for(let i=0;i<20;i++)assert.notEqual(logPreviewMicrograph(snapshot,'refresh-'+i,chosen.file).file,chosen.file);
 assert.equal(logPreviewMicrograph({mics:[chosen]},'refresh',chosen.file),chosen,'single-image inputs reuse their only micrograph');
 const choices=new Set(Array.from({length:100},(_,i)=>logPreviewMicrograph(snapshot,'draft-'+i).file));
 assert.deepEqual(choices,new Set(snapshot.mics.map(m=>m.file)));
 assert.throws(()=>logPreviewMicrograph(snapshot,''),/identity/);
 assert.throws(()=>logPreviewMicrograph({mics:[]},'draft'),/No input micrographs/);
});
