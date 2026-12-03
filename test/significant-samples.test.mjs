import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {significantSampleFile,significantSamples} from '../lib/significant-samples.mjs';

const star=(count,large)=>'data_optics\nloop_\n_rlnOpticsGroup\n1\n\ndata_particles\nloop_\n_rlnImageName #1\n_rlnNrOfSignificantSamples #2\n'+Array.from({length:count-1},(_,i)=>`${i+1}@stack.mrcs 1\n`).join('')+`${count}@stack.mrcs ${large}\n`;
test('streams significant-samples z-scores and tracks completed iterations',async()=>{
 const root=await fs.mkdtemp(path.join(process.cwd(),'maxsig-'));
 try{
  const dir=path.join(root,'Class3D/job001');await fs.mkdir(dir,{recursive:true});
  const first=path.join(dir,'run_it001_data.star'),second=path.join(dir,'run_ct0_it002_data.star');
  await fs.writeFile(first,star(30000,50000));await fs.writeFile(second,star(50000,50000));
  const single=await significantSampleFile(first);
  assert.equal(single.count,30000);assert.equal(single.maximum,50000);assert(single.zScore>150&&single.zScore<200);
  let result=await significantSamples(root,[],'Class3D/job001/');
  assert.deepEqual(result.iterations.map(i=>i.iteration),[1,2]);assert.equal(result.peak.iteration,2);assert(result.peak.zScore>200);
  await fs.writeFile(second,star(50000,1));
  result=await significantSamples(root,[],'Class3D/job001/');assert.equal(result.peak.iteration,1);
  await fs.writeFile(path.join(dir,'run_it003_data.star'),'data_particles\nloop_\n_rlnNrOfSignificantSamples\n');
  result=await significantSamples(root,[],'Class3D/job001/');assert.equal(result.iterations.length,2);assert.match(result.warnings[0],/it003.*No significant-samples/);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
test('inspector warning appears only while the latest iteration is at least 150',async()=>{
 const source=await fs.readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const code=source.slice(source.indexOf('let significantSnapshot='),source.indexOf('async function loadLog('));
 const classes=new Set(),tab={hidden:true,classList:{toggle(name,on){if(on)classes.add(name);else classes.delete(name);}}};
 const context={selected:'Class3D/job001/',logKind:'stdout',$:()=>tab};vm.createContext(context);vm.runInContext(code,context);
 const check=z=>{vm.runInContext(`significantJob='Class3D/job001/';significantSnapshot={iterations:[{iteration:1,zScore:220},{iteration:2,zScore:${z},maximum:5595,mean:33.6,deviation:148.3}],peak:{iteration:1,zScore:220},warnings:[]};showSignificantSamples()`,context);};
 check(201);assert.equal(tab.hidden,false);assert.equal(classes.has('critical'),true);
 check(200);assert.equal(tab.hidden,false);assert.equal(classes.has('critical'),false);
 check(199);assert.equal(tab.hidden,false);assert.equal(classes.has('critical'),false);assert.equal(classes.has('healthy'),false);
 check(150);assert.equal(tab.hidden,false);
 vm.runInContext("logKind='significant-samples'",context);
 check(37.5);assert.equal(tab.hidden,true);assert.equal(vm.runInContext('logKind',context),'stdout');
 assert.doesNotMatch(vm.runInContext('significantSampleText()',context),/Consider stopping this job/);
 check(151);assert.equal(tab.hidden,false);assert.match(vm.runInContext('significantSampleText()',context),/Consider stopping this job/);
 vm.runInContext("logKind='significant-samples';selected='Class3D/job002/';showSignificantSamples()",context);
 assert.equal(tab.hidden,true);assert.equal(vm.runInContext('logKind',context),'stdout');
});
