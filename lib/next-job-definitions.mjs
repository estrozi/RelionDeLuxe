import fs from 'node:fs/promises';
import path from 'node:path';
import {validateTemplate} from './ideal-pipeline.mjs';
export const nextJobDirectories={0:'Import',1:'MotionCorr',2:'CtfFind',3:'ManualPick',4:'AutoPick',5:'Extract',7:'Select',8:'Class2D',9:'Class3D',10:'Refine3D',12:'MaskCreate',13:'JoinStar',14:'Subtract',15:'PostProcess',16:'LocalRes',18:'InitialModel',19:'MultiBody',20:'Polish',21:'CtfRefine',22:'DynaMight',23:'ModelAngelo',99:'External',1001:'InitialModelHelical',1002:'External',1003:'External',1004:'External',50:'Import',51:'Extract',52:'CtfRefine',53:'Polish',54:'Reconstruct',55:'AlignTiltSeries',56:'Tomograms',57:'ExcludeTiltImages',58:'Denoise',59:'Picks'};
export async function nextJobRoot(installation,project,{seed=false}={}){
 const root=path.join(project,'next-job');
 if(seed){
  try{await fs.access(root);}catch(e){
   if(e.code!=='ENOENT')throw e;
   await fs.cp(path.join(installation,'next-job'),root,{recursive:true,force:false,errorOnExist:false});
  }
  // Existing projects keep their editable copy. Install this new starter once,
  // and update the old Class2D starter only if it was never customized.
  const marker=path.join(project,'.reliondeluxe','select-ctf-next-job-v1');
  if(!await fs.stat(marker).catch(()=>null)){
   const select=path.join(root,'SPA','Select'),oldFile=path.join(select,'04-draft-relion-class2d.json');
   const old=await fs.readFile(oldFile,'utf8').catch(()=>null);
   if(old){try{const data=JSON.parse(old);if(data.format==='RelionDeLuxe.next-job'&&data.source==='relion.select'&&data.target==='relion.class2d'&&Object.keys(data).sort().join(',')==='action,format,source,target,version')await fs.copyFile(path.join(installation,'next-job','SPA','Select','04-draft-relion-class2d.json'),oldFile);}catch{}}
   const target=path.join(select,'05-draft-relion-ctffind.json');
   if(!await fs.stat(target).catch(()=>null)){await fs.mkdir(select,{recursive:true});await fs.copyFile(path.join(installation,'next-job','SPA','Select','05-draft-relion-ctffind.json'),target);}
   await fs.mkdir(path.dirname(marker),{recursive:true});await fs.writeFile(marker,'');
  }
  // Add the two new Select starters once to projects that already have a
  // private next-job copy. Later user removals and edits remain untouched.
  const pickingMarker=path.join(project,'.reliondeluxe','select-picking-next-job-v1');
  if(!await fs.stat(pickingMarker).catch(()=>null)){
   const select=path.join(root,'SPA','Select');
   for(const file of ['06-draft-relion-manualpick.json','07-draft-relion-autopick.json']){
    const target=path.join(select,file);
    if(!await fs.stat(target).catch(()=>null)){await fs.mkdir(select,{recursive:true});await fs.copyFile(path.join(installation,'next-job','SPA','Select',file),target);}
   }
   await fs.mkdir(path.dirname(pickingMarker),{recursive:true});await fs.writeFile(pickingMarker,'');
  }
  // Existing projects own their definitions. Upgrade only the unedited
  // CTF-only Class2D starter, and remember the migration so user edits stick.
  const extractMarker=path.join(project,'.reliondeluxe','select-class2d-extract-v1');
  if(!await fs.stat(extractMarker).catch(()=>null)){
   const file=path.join(root,'SPA','Select','04-draft-relion-class2d.json');
   const old=await fs.readFile(file,'utf8').catch(()=>null);
   if(old)try{
    const data=JSON.parse(old),when=data.when;
    if(data.format==='RelionDeLuxe.next-job'&&data.version===1&&data.source==='relion.select'&&data.action==='draft'&&data.target==='relion.class2d'&&
     Object.keys(data).sort().join(',')==='action,format,source,target,version,when'&&
     when?.field==='context.hasCompletedCTFJob'&&when.equals===true&&Object.keys(when).sort().join(',')==='equals,field')
     await fs.copyFile(path.join(installation,'next-job','SPA','Select','04-draft-relion-class2d.json'),file);
   }catch{}
   await fs.mkdir(path.dirname(extractMarker),{recursive:true});await fs.writeFile(extractMarker,'');
  }
  // Upgrade only the original CTF+Extract starter. Project-specific edits win.
  const dominantMarker=path.join(project,'.reliondeluxe','select-class2d-dominant-v1');
  if(!await fs.stat(dominantMarker).catch(()=>null)){
   const file=path.join(root,'SPA','Select','04-draft-relion-class2d.json');
   const old=await fs.readFile(file,'utf8').catch(()=>null);
   if(old)try{
    const data=JSON.parse(old),expected={format:'RelionDeLuxe.next-job',version:1,source:'relion.select',action:'draft',target:'relion.class2d',when:{all:[{field:'context.hasCompletedCTFJob',equals:true},{field:'context.hasCompletedExtractJob',equals:true}]}};
    if(JSON.stringify(data)===JSON.stringify(expected))await fs.copyFile(path.join(installation,'next-job','SPA','Select','04-draft-relion-class2d.json'),file);
   }catch{}
   await fs.mkdir(path.dirname(dominantMarker),{recursive:true});await fs.writeFile(dominantMarker,'');
  }
  const classMaskMarker=path.join(project,'.reliondeluxe','class3d-mask-next-job-v1');
  if(!await fs.stat(classMaskMarker).catch(()=>null)){
   const folder=path.join(root,'SPA','Class3D'),file='02-draft-relion-maskcreate.json';
   if(!await fs.stat(path.join(folder,file)).catch(()=>null)){
    await fs.mkdir(folder,{recursive:true});
    await fs.copyFile(path.join(installation,'next-job','SPA','Class3D',file),path.join(folder,file));
   }
   await fs.mkdir(path.dirname(classMaskMarker),{recursive:true});await fs.writeFile(classMaskMarker,'');
  }
  // Apply the resolution gate to the shipped ModelAngelo starter once while
  // preserving any project-specific rule or deliberate removal.
  const modelAngeloMarker=path.join(project,'.reliondeluxe','postprocess-modelangelo-resolution-v1');
  if(!await fs.stat(modelAngeloMarker).catch(()=>null)){
   const file=path.join(root,'SPA','PostProcess','02-draft-modelangelo.json');
   const old=await fs.readFile(file,'utf8').catch(()=>null);
   if(old)try{
    const data=JSON.parse(old),original={format:'RelionDeLuxe.next-job',version:1,source:'relion.postprocess',action:'draft',target:'modelangelo'};
    if(JSON.stringify(data)===JSON.stringify(original))await fs.copyFile(path.join(installation,'next-job','SPA','PostProcess','02-draft-modelangelo.json'),file);
   }catch{}
   await fs.mkdir(path.dirname(modelAngeloMarker),{recursive:true});await fs.writeFile(modelAngeloMarker,'');
  }
 }
 return await fs.stat(root).then(s=>s.isDirectory()?root:path.join(installation,'next-job'),()=>path.join(installation,'next-job'));
}
function checkCondition(rule,depth=0){
 if(rule===undefined)return;
 if(!rule||typeof rule!=='object'||Array.isArray(rule)||depth>12)throw Error('Invalid next-job condition');
 for(const key of ['all','any'])if(Object.hasOwn(rule,key)){
  if(!Array.isArray(rule[key])||rule[key].length>100)throw Error('Invalid next-job condition');
  rule[key].forEach(r=>checkCondition(r,depth+1));return;
 }
 if(Object.hasOwn(rule,'not')){checkCondition(rule.not,depth+1);return;}
 if(!/^(job|values|context)\.[A-Za-z][A-Za-z0-9_]*$/.test(rule.field||'')||!['equals','in','contains','empty','atMost','below'].some(k=>Object.hasOwn(rule,k)))throw Error('Invalid next-job condition');
 for(const key of ['atMost','below'])if(Object.hasOwn(rule,key)&&(!Number.isFinite(rule[key])||rule[key]<=0))throw Error('Condition '+key+' must be a positive finite number');
 if(Object.hasOwn(rule,'in')&&!Array.isArray(rule.in))throw Error('Condition in must be an array');
 if(Object.hasOwn(rule,'empty')&&typeof rule.empty!=='boolean')throw Error('Condition empty must be a boolean');
}
export async function readNextDefinition(root,mode,type,file,layout,catalog){
 if(!/^[A-Za-z0-9_.-]+\.json$/i.test(file)||file.startsWith('.'))throw Error('Invalid next-job filename');
 const folder=nextJobDirectories[type];if(!folder)throw Error('Unknown source job type');
 const dir=path.join(root,mode==='tomo'?'STA':'SPA',folder),actual=await fs.realpath(path.join(dir,file));
 const canonical=await fs.realpath(root);if(!actual.startsWith(canonical+path.sep))throw Error('Next-job file escapes its folder tree');
 if((await fs.stat(actual)).size>2*1024*1024)throw Error('Next-job JSON exceeds 2 MiB');
 const data=JSON.parse(await fs.readFile(actual,'utf8')),source=layout.find(l=>l.id===type);
 if(data.format==='RelionDeLuxe.ideal-pipeline'){
  const template=validateTemplate(data,layout,catalog),meta=data.nextJob||{};checkCondition(meta.when);if(meta.binding&&meta.binding!=='postprocess')throw Error('Unknown input binding');
  return {file,source:meta.source||source?.label,label:meta.label||data.name,when:meta.when,action:template.steps.length===1&&!template.steps[0].continuation?'template-draft':'pipeline',binding:meta.binding,template,optionalInputs:meta.optionalInputs||[]};
 }
 if(data.format!=='RelionDeLuxe.next-job'||data.version!==1)throw Error('Expected next-job version 1 or an idealized pipeline');
 checkCondition(data.when);const action=data.action||'draft';
 if(!['draft','continue-manual','continue-with-mask'].includes(action))throw Error('Unsupported next-job action');
 const target=layout.find(l=>l.label===data.target||l.name===data.target);
 if(action==='draft'&&!target)throw Error('Unknown target job type: '+data.target);
 const values=data.values||{};
 if(typeof values!=='object'||Array.isArray(values)||Object.entries(values).some(([k,v])=>typeof v!=='string'||(target&&!catalog.find(s=>s.id===target.id)?.options.some(f=>f.key===k))))throw Error('Invalid next-job parameter values');
 return {file,source:data.source||source?.label,label:data.label||(target?'Add next job: '+target.name:action),action,target:target?.id,values,when:data.when};
}
export async function loadNextDefinitions(root,mode,layout,catalog){
 const definitions={},errors=[];
 for(const l of layout){
  const folder=nextJobDirectories[l.id];if(!folder)continue;
  const dir=path.join(root,mode==='tomo'?'STA':'SPA',folder);
  const files=await fs.readdir(dir).catch(e=>{if(e.code==='ENOENT')return [];throw e;});
  definitions[l.id]=[];
  for(const file of files.filter(f=>f.endsWith('.json')).sort())try{
   const d=await readNextDefinition(root,mode,l.id,file,layout,catalog);
   if(d.source!==l.label)continue;
   const {template,...summary}=d;
   const names=template?template.steps.map(step=>layout.find(item=>item.label===step.type)?.name||step.title||'External'):
    [d.action==='continue-with-mask'?'3D auto-refine':d.action==='continue-manual'?'Auto-picking':layout.find(item=>item.id===d.target)?.name||'External'];
   summary.iconNames=[...new Set(names)];
   definitions[l.id].push(summary);
  }catch(e){errors.push(folder+'/'+file+': '+e.message);}
 }
 return {definitions,errors,root};
}
