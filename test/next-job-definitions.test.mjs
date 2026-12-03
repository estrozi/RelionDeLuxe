import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {loadNextDefinitions,nextJobRoot} from '../lib/next-job-definitions.mjs';
import {helicalLayout,helicalSchema} from '../lib/helical.mjs';
import {screeningLayout,screeningSchema} from '../lib/screening.mjs';
import {nextCondition,nextContext} from '../public/next-job-definitions.js';
const root=path.resolve('.');
for(const mode of ['spa','tomo'])test('valid starter definitions: '+mode,async()=>{
 const suffix=mode==='tomo'?'-tomo':'';
 const layout=JSON.parse(await fs.readFile(`public/layout${suffix}.json`)),catalog=JSON.parse(await fs.readFile(`public/catalog${suffix}.json`));
 if(mode==='spa'){layout.push(helicalLayout,screeningLayout);catalog.push(helicalSchema,screeningSchema);}
 const result=await loadNextDefinitions(path.join(root,'next-job'),mode,layout,catalog);
 assert.deepEqual(result.errors,[]);
 for(const fn_mask of ['', 'MaskCreate/job010/mask.mrc']){
 const matches=result.definitions[10].filter(d=>nextCondition(d.when,nextContext({status:'Succeeded'},{fn_mask})));
 assert.equal(matches.length,1);assert(matches.some(d=>d.target===(fn_mask?15:12)));
 }
 for(const defs of Object.values(result.definitions))for(const d of defs){assert.ok(d.iconNames.length);assert.equal(d.iconNames.length,new Set(d.iconNames).size);}
 assert.deepEqual(result.definitions[1].find(d=>d.target===2).iconNames,['CTF estimation']);
  if(mode==='spa'){
   assert(result.definitions[9].some(d=>d.target===12&&d.source==='relion.class3d'));
   const select=result.definitions[7],job={status:'Succeeded'};
   const noCtf=select.filter(d=>nextCondition(d.when,nextContext(job,{},[])));
   const withCtf=select.filter(d=>nextCondition(d.when,nextContext(job,{},[{type:2,status:'Succeeded'}])));
   const withExtract=select.filter(d=>nextCondition(d.when,nextContext(job,{},[{type:5,status:'Succeeded'}])));
   const withBoth=select.filter(d=>nextCondition(d.when,nextContext(job,{},[{type:2,status:'Succeeded'},{type:5,status:'Succeeded'}])));
   assert(noCtf.some(d=>d.target===2));assert(!noCtf.some(d=>d.target===8));
   assert(!withCtf.some(d=>d.target===8));assert(!withCtf.some(d=>d.target===2));
   assert(!withExtract.some(d=>d.target===8));
   assert(withBoth.some(d=>d.target===8));
   const dominant=select.filter(d=>nextCondition(d.when,nextContext(job,{do_dominant_3d:'Yes',fn_model:'Class3D/job003/run_it025_optimiser.star'},[{type:2,status:'Succeeded'},{type:5,status:'Succeeded'}])));
   assert(!dominant.some(d=>d.target===8));assert(dominant.some(d=>d.target===10));
   assert(noCtf.some(d=>d.target===3));assert(noCtf.some(d=>d.target===4));
   const manualDone=select.filter(d=>nextCondition(d.when,nextContext(job,{},[{type:3,status:'Succeeded'}])));
   assert(!manualDone.some(d=>d.target===3));assert(manualDone.some(d=>d.target===4));
   const autoDone=select.filter(d=>nextCondition(d.when,nextContext(job,{},[{type:4,status:'Succeeded'}])));
   assert(!autoDone.some(d=>d.target===3));assert(!autoDone.some(d=>d.target===4));
   const bothDone=select.filter(d=>nextCondition(d.when,nextContext(job,{},[{type:3,status:'Succeeded'},{type:4,status:'Succeeded'}])));
   assert(!bothDone.some(d=>[3,4].includes(d.target)));
  }
 if(mode==='spa'){
  const pipeline=result.definitions[15].find(d=>d.action==='pipeline');assert.ok(pipeline);
  const modelAngelo=result.definitions[15].find(d=>d.target===23);assert.ok(modelAngelo);
  for(const [resolution,expected] of [[3.49,true],[3.5,false],[4,false],[undefined,false]])
   assert.equal(nextCondition(modelAngelo.when,nextContext({status:'Succeeded',resolutionAngstrom:resolution},{})),expected);
  assert.deepEqual(pipeline.iconNames,['CTF refinement','3D auto-refine','Post-processing','Bayesian polishing']);
  assert.deepEqual(result.definitions[4].find(d=>d.action==='continue-manual').iconNames,['Auto-picking']);
 }
 assert.deepEqual(result.definitions[12].find(d=>d.action==='continue-with-mask').iconNames,['3D auto-refine']);
});
test('existing projects update only the original ModelAngelo starter once',async t=>{
 const original={format:'RelionDeLuxe.next-job',version:1,source:'relion.postprocess',action:'draft',target:'modelangelo'};
 for(const [suffix,definition] of [['original',original],['custom',{...original,label:'My ModelAngelo'}]]){
  const project=await fs.mkdtemp(path.join(os.tmpdir(),'nextjobs-modelangelo-'+suffix+'-'));t.after(()=>fs.rm(project,{recursive:true,force:true}));
  const file=path.join(project,'next-job','SPA','PostProcess','02-draft-modelangelo.json');await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,JSON.stringify(definition));
  await nextJobRoot(root,project,{seed:true});const saved=JSON.parse(await fs.readFile(file));
  if(suffix==='original'){
   assert.deepEqual(saved.when,{field:'job.resolutionAngstrom',below:3.5});
   await fs.writeFile(file,JSON.stringify(original));await nextJobRoot(root,project,{seed:true});assert.deepEqual(JSON.parse(await fs.readFile(file)),original);
  }else assert.deepEqual(saved,definition);
 }
});
test('existing project receives the Class3D mask starter once and preserves its removal',async t=>{
 const project=await fs.mkdtemp(path.join(os.tmpdir(),'nextjobs-classmask-'));t.after(()=>fs.rm(project,{recursive:true,force:true}));
 const folder=path.join(project,'next-job','SPA','Class3D');await fs.mkdir(folder,{recursive:true});
 await nextJobRoot(root,project,{seed:true});const file=path.join(folder,'02-draft-relion-maskcreate.json');
 assert.equal(JSON.parse(await fs.readFile(file)).target,'relion.maskcreate');
 await fs.unlink(file);await nextJobRoot(root,project,{seed:true});await assert.rejects(fs.stat(file),{code:'ENOENT'});
});
test('project starter copy preserves user removals',async t=>{
 const project=await fs.mkdtemp(path.join(os.tmpdir(),'nextjobs-'));t.after(()=>fs.rm(project,{recursive:true,force:true}));
 const dest=await nextJobRoot(root,project,{seed:true});
 const files=await fs.readdir(path.join(dest,'SPA','Select'));const filename=files.find(f=>f.endsWith('.json'));
 await fs.unlink(path.join(dest,'SPA','Select',filename));
 await nextJobRoot(root,project,{seed:true});
 await assert.rejects(fs.stat(path.join(dest,'SPA','Select',filename)),{code:'ENOENT'});
});
test('malformed definitions are isolated and user additions load',async t=>{
 const project=await fs.mkdtemp(path.join(os.tmpdir(),'nextcustom-'));t.after(()=>fs.rm(project,{recursive:true,force:true}));
 const dest=await nextJobRoot(root,project,{seed:true});
 const dir=path.join(dest,'SPA','Select');
 await fs.writeFile(path.join(dir,'00-custom.json'),JSON.stringify({format:'RelionDeLuxe.next-job',version:1,target:'relion.class3d',values:{nr_classes:'7'}}));
 await fs.writeFile(path.join(dir,'99-broken.json'),'{');
 const layout=JSON.parse(await fs.readFile('public/layout.json')),catalog=JSON.parse(await fs.readFile('public/catalog.json'));
 const result=await loadNextDefinitions(dest,'spa',layout,catalog);
 assert.equal(result.errors.length,1);assert.match(result.errors[0],/99-broken.json/);
 assert.equal(result.definitions[7][0].values.nr_classes,'7');
});
test('existing project receives the Select CTF starter once without replacing custom rules',async t=>{
 const project=await fs.mkdtemp(path.join(os.tmpdir(),'nextjobs-upgrade-'));t.after(()=>fs.rm(project,{recursive:true,force:true}));
 const select=path.join(project,'next-job','SPA','Select');await fs.mkdir(select,{recursive:true});
 const old={format:'RelionDeLuxe.next-job',version:1,source:'relion.select',action:'draft',target:'relion.class2d'};
 await fs.writeFile(path.join(select,'04-draft-relion-class2d.json'),JSON.stringify(old));
 await nextJobRoot(root,project,{seed:true});
 assert.deepEqual(JSON.parse(await fs.readFile(path.join(select,'04-draft-relion-class2d.json'))).when.all.map(rule=>rule.field||'not'),['context.hasCompletedCTFJob','context.hasCompletedExtractJob','not']);
 const added=path.join(select,'05-draft-relion-ctffind.json');assert.equal(JSON.parse(await fs.readFile(added)).target,'relion.ctffind');
 await fs.unlink(added);await nextJobRoot(root,project,{seed:true});await assert.rejects(fs.stat(added),{code:'ENOENT'});
});
test('existing projects gain picking starters once and preserve removals',async t=>{
 const project=await fs.mkdtemp(path.join(os.tmpdir(),'nextjobs-picking-'));t.after(()=>fs.rm(project,{recursive:true,force:true}));
 const select=path.join(project,'next-job','SPA','Select');await fs.mkdir(select,{recursive:true});
 await nextJobRoot(root,project,{seed:true});
 const manual=path.join(select,'06-draft-relion-manualpick.json'),auto=path.join(select,'07-draft-relion-autopick.json');
 assert.equal(JSON.parse(await fs.readFile(manual)).target,'relion.manualpick');
 assert.equal(JSON.parse(await fs.readFile(auto)).target,'relion.autopick');
 await fs.unlink(manual);await nextJobRoot(root,project,{seed:true});
 await assert.rejects(fs.stat(manual),{code:'ENOENT'});
});
test('existing project upgrades only the pristine CTF-only Class2D starter',async t=>{
 const project=await fs.mkdtemp(path.join(os.tmpdir(),'nextjobs-extract-'));t.after(()=>fs.rm(project,{recursive:true,force:true}));
 const select=path.join(project,'next-job','SPA','Select');await fs.mkdir(select,{recursive:true});
 const file=path.join(select,'04-draft-relion-class2d.json');
 const previous={format:'RelionDeLuxe.next-job',version:1,source:'relion.select',action:'draft',target:'relion.class2d',when:{field:'context.hasCompletedCTFJob',equals:true}};
 await fs.writeFile(file,JSON.stringify(previous));
 await nextJobRoot(root,project,{seed:true});
 assert.equal(JSON.parse(await fs.readFile(file)).when.all.length,3);
 await fs.writeFile(file,JSON.stringify(previous));
 await nextJobRoot(root,project,{seed:true});
 assert.deepEqual(JSON.parse(await fs.readFile(file)),previous,'later project edits are preserved');
 const custom=await fs.mkdtemp(path.join(os.tmpdir(),'nextjobs-extract-custom-'));t.after(()=>fs.rm(custom,{recursive:true,force:true}));
 const customDir=path.join(custom,'next-job','SPA','Select');await fs.mkdir(customDir,{recursive:true});
 await fs.writeFile(path.join(customDir,'04-draft-relion-class2d.json'),JSON.stringify({...previous,label:'My 2D draft'}));
 await nextJobRoot(root,custom,{seed:true});
 assert.equal(JSON.parse(await fs.readFile(path.join(customDir,'04-draft-relion-class2d.json'))).label,'My 2D draft');
});
test('existing project upgrades only the unedited CTF+Extract Class2D starter',async t=>{
 const previous={format:'RelionDeLuxe.next-job',version:1,source:'relion.select',action:'draft',target:'relion.class2d',when:{all:[{field:'context.hasCompletedCTFJob',equals:true},{field:'context.hasCompletedExtractJob',equals:true}]}};
 for(const [suffix,definition] of [['pristine',previous],['custom',{...previous,label:'Keep my selection rule'}]]){
  const project=await fs.mkdtemp(path.join(os.tmpdir(),'nextjobs-dominant-'+suffix+'-'));t.after(()=>fs.rm(project,{recursive:true,force:true}));
  const file=path.join(project,'next-job','SPA','Select','04-draft-relion-class2d.json');await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,JSON.stringify(definition));
  await nextJobRoot(root,project,{seed:true});const saved=JSON.parse(await fs.readFile(file));
  if(suffix==='pristine')assert.deepEqual(saved.when.all[2],{not:{field:'values.do_dominant_3d',equals:'Yes'}});
  else assert.deepEqual(saved,definition);
 }
});
