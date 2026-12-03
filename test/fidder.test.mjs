import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {detectFidder} from '../lib/fidder-executable.mjs';
import {FIDDER,FidderAdapter,validateFidder} from '../lib/fidder.mjs';
import {parseStar} from '../lib/gallery.mjs';
import {validInputProducer} from '../lib/inputs.mjs';
import {nextJobInputs} from '../public/workspace-feed.js';
import {fidderSchema} from '../lib/fidder.mjs';
import {jobProgress} from '../lib/job-progress.mjs';
const run=promisify(execFile),script=fileURLToPath(new URL('../scripts/fidder-runner.mjs',import.meta.url));
const input='MotionCorr/job001/corrected_tilt_series.star',job='External/job002/';
const shell='#!/bin/sh\n[ "$#" -eq 0 ] && exit 0\nmode="$1"; shift\nwhile [ "$#" -gt 0 ]; do case "$1" in --input-image) source="$2";; --output-mask|--output-image) target="$2";; esac; shift 2; done\n[ "$mode" = predict ] || [ "$mode" = erase ] || exit 1\ncp "$source" "$target"\n';
async function fixture(){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'fidder-'));await fs.mkdir(path.join(dir,'MotionCorr/job001/tilt_series'),{recursive:true});await fs.mkdir(path.join(dir,'MotionCorr/job001/frames'));await fs.mkdir(path.join(dir,job),{recursive:true});await fs.writeFile(path.join(dir,input),'data_global\nloop_\n_rlnTomoName #1\n_rlnTomoTiltSeriesStarFile #2\nTS_01 MotionCorr/job001/tilt_series/TS_01.star\n');await fs.writeFile(path.join(dir,'MotionCorr/job001/tilt_series/TS_01.star'),'data_tilt_series\nloop_\n_rlnMicrographName #1\n_rlnMicrographNameEven #2\n_rlnMicrographNameOdd #3\n_rlnTomoNominalStageTiltAngle #4\nMotionCorr/job001/frames/image.mrc MotionCorr/job001/frames/image_EVN.mrc MotionCorr/job001/frames/image_ODD.mrc -30\n');for(const name of ['image.mrc','image_EVN.mrc','image_ODD.mrc'])await fs.writeFile(path.join(dir,'MotionCorr/job001/frames',name),name);const fidder=path.join(dir,'fidder');await fs.writeFile(fidder,shell,{mode:0o700});return {dir,fidder};}

test('Fidder is STA External, requires a motion output and validates its threshold',async()=>{
 assert.equal(FIDDER,1004);assert.deepEqual(validateFidder({in_tiltseries:input,probability_threshold:'0.5'}),{in_tiltseries:input,probability_threshold:'0.5'});
 assert.throws(()=>validateFidder({in_tiltseries:'Import/job001/tilt_series.star',probability_threshold:'0.5'}),/Motion correction/);
 assert.throws(()=>validateFidder({in_tiltseries:input,probability_threshold:'1'}),/threshold/);
 const {dir,fidder}=await fixture();try{
  const executable=await detectFidder({cwd:dir,env:{...process.env,PATH:dir}});assert.equal(executable.command,fidder);
  const base={env:process.env,call:async args=>args[0]==='schema'?[{id:99}]:args[0]==='state'?{jobs:[{name:'MotionCorr/job001/',type:1,outputs:[input]}]}:{},submit:async(action,layout,schema,values)=>({action,layout,values,inputs:[]})};
  const adapter=new FidderAdapter(base,dir,[],{executable});
  const result=await adapter.submit('preview',{id:FIDDER},{},{in_tiltseries:input,probability_threshold:'0.5'});
  assert.equal(result.layout.id,99);assert.equal(result.values.in_mic,input);assert.equal(result.values.param2_value,'0.5');assert.equal(result.inputs[0].type,'TomogramGroupMetadata.star.relion');
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test('Fidder processes each regular, even and odd image and publishes compatible STAR outputs',async()=>{
 const {dir,fidder}=await fixture();try{
  const args=['--o',job,'--in_mics',input,'--probability_threshold','0.5','--read_roots',Buffer.from('[]').toString('base64url'),'--fidder_command',Buffer.from(JSON.stringify({command:fidder,prefix:[]})).toString('base64url')];
  const {stdout}=await run(process.execPath,[script,...args],{cwd:dir});
  assert.equal(jobProgress('Fidder',stdout).fraction,1);
  const global=parseStar(await fs.readFile(path.join(dir,job,'corrected_erased_tilt_series.star'),'utf8')).flatMap(b=>b.tables)[0];
  assert.equal(global.rows[0].rlnTomoTiltSeriesStarFile,job+'tilt_series/TS_01.star');
  const tilt=parseStar(await fs.readFile(path.join(dir,job,'tilt_series/TS_01.star'),'utf8')).flatMap(b=>b.tables)[0].rows[0];
  assert.equal(tilt.rlnTomoNominalStageTiltAngle,'-30');
  for(const [key,name]of [['rlnMicrographName','image.mrc'],['rlnMicrographNameEven','image_EVN.mrc'],['rlnMicrographNameOdd','image_ODD.mrc']]){
   assert.equal(tilt[key],job+'frames/'+name);
   const original=path.join(dir,job,'frames',name);
   assert.equal(await fs.readFile(original,'utf8'),name);
  }
  assert.deepEqual((await fs.readdir(path.join(dir,job,'frames'))).sort(),['image.mrc','image_EVN.mrc','image_ODD.mrc'].sort());
  assert.match(await fs.readFile(path.join(dir,job,'RELION_OUTPUT_NODES.star'),'utf8'),/TomogramGroupMetadata\.star\.relion/);
  await fs.access(path.join(dir,job,'RELION_JOB_EXIT_SUCCESS'));
  assert.deepEqual(await fs.readdir(path.join(dir,job,'.fidder-masks')),[]);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test('Fidder progress reads the latest completed image count',()=>{
 const lines='Fidder 1/615: MotionCorr/job002/frames/TS_01_000_0_0.mrc\nFidder 2/615: MotionCorr/job002/frames/TS_01_000_0_0_EVN.mrc\nFidder 3/615: MotionCorr/job002/frames/TS_01_000_0_0_ODD.mrc\n';
 assert.deepEqual(jobProgress('Fidder',lines),{fraction:3/615,label:'Fidder: 3 of 615 images (0%)'});
 assert.equal(jobProgress('Fidder',lines+'Fidder 615/615: last.mrc\n').fraction,1);
 assert.equal(jobProgress('Fidder','Fidder 616/615: invalid.mrc').fraction,null);
 assert.equal(jobProgress('Fidder','Starting Fidder').fraction,null);
});

test('Fidder output is eligible wherever a corrected tilt-series output is accepted',()=>{
 const output=job+'corrected_erased_tilt_series.star',source={type:FIDDER,outputs:[output]};
 assert.equal(validInputProducer({tiltSeriesOnly:true},source),true);
 assert.deepEqual(nextJobInputs(source,{name:'Exclude tilt-images'}),{in_tiltseries:output});
 assert.deepEqual(nextJobInputs({outputs:[input]},{name:'Fidder'}),{in_tiltseries:input});
 assert.equal(fidderSchema.options[0].nodeType,'TomogramGroupMetadata.star.relion');
});

test('Fidder can be detected through an existing RELION Conda environment without changing the server shell',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'fidder-conda-'));
 try{
  const conda=path.join(dir,'conda');
  await fs.writeFile(conda,'#!/bin/sh\n[ "$1" = run ] && [ "$2" = --no-capture-output ] && [ "$3" = -n ] && [ "$4" = relion-5.1 ] && [ "$5" = fidder ]\n',{mode:0o700});
  assert.deepEqual(await detectFidder({cwd:dir,env:{...process.env,PATH:dir,CONDA_EXE:conda}}),{command:conda,prefix:['run','--no-capture-output','-n','relion-5.1','fidder']});
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test('a failed prediction marks the External job failed and does not publish a STAR output',async()=>{
 const {dir,fidder}=await fixture();try{
  await fs.writeFile(fidder,'#!/bin/sh\n[ "$#" -eq 0 ] && exit 0\necho "prediction failed" >&2\nexit 1\n',{mode:0o700});
  const args=['--o',job,'--in_mics',input,'--probability_threshold','0.5','--read_roots',Buffer.from('[]').toString('base64url'),'--fidder_command',Buffer.from(JSON.stringify({command:fidder,prefix:[]})).toString('base64url')];
  await assert.rejects(run(process.execPath,[script,...args],{cwd:dir}));
  await fs.access(path.join(dir,job,'RELION_JOB_EXIT_FAILURE'));
  await assert.rejects(fs.access(path.join(dir,job,'corrected_erased_tilt_series.star')));
  assert.equal(await fs.readFile(path.join(dir,'MotionCorr/job001/frames/image.mrc'),'utf8'),'image.mrc');
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
