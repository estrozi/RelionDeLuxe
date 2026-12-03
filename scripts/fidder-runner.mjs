import fs from 'node:fs/promises';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {parseStar} from '../lib/gallery.mjs';
import {serialize} from '../lib/tilt-excluder.mjs';
import {readablePath} from '../lib/paths.mjs';
import {starValue} from '../lib/settings.mjs';

const args=process.argv.slice(2),get=key=>args[args.indexOf(key)+1],out=get('--o');
if(!/^External\/job\d+\/$/.test(out||''))throw Error('Invalid Fidder External output directory.');
const run=promisify(execFile),project=process.cwd();
const abort=async()=>{if(await fs.stat(out+'RELION_JOB_ABORT_NOW').then(()=>true,()=>false))throw Object.assign(Error('Fidder job aborted.'),{aborted:true});};
try{
 for(const mark of ['SUCCESS','FAILURE','ABORTED'])await fs.rm(out+'RELION_JOB_EXIT_'+mark,{force:true});
 const roots=JSON.parse(Buffer.from(get('--read_roots'),'base64url').toString());
 const command=JSON.parse(Buffer.from(get('--fidder_command'),'base64url').toString());
 if(!command||typeof command.command!=='string'||!Array.isArray(command.prefix)||command.prefix.some(s=>typeof s!=='string'))throw Error('Invalid Fidder executable configuration.');
 const input=get('--in_mics'),source=input?.match(/^(MotionCorr\/job\d+\/)corrected_tilt_series\.star$/)?.[1];
 if(!source)throw Error('Fidder requires MotionCorr/jobXXX/corrected_tilt_series.star.');
 const threshold=Number(get('--probability_threshold'));
 if(!Number.isFinite(threshold)||threshold<=0||threshold>=1)throw Error('Invalid probability threshold.');
 const global=parseStar(await fs.readFile(await readablePath(project,roots,input),'utf8'));
 const table=global.flatMap(b=>b.tables).find(t=>t.labels.includes('rlnTomoTiltSeriesStarFile'));
 if(!table?.rows.length)throw Error('Input has no tilt-series references.');
 const folder=out+'tilt_series/',frames=out+'frames/',masks=out+'.fidder-masks/';
 await fs.mkdir(folder,{recursive:true});await fs.mkdir(frames,{recursive:true});await fs.mkdir(masks,{recursive:true});
 const series=[],images=new Map(),claimed=new Set();
 for(const [index,row] of table.rows.entries()){
  const file=row.rlnTomoTiltSeriesStarFile;
  if(typeof file!=='string'||file!==source+'tilt_series/'+path.posix.basename(file)||!/^[-\w.]+\.star$/.test(path.posix.basename(file)))throw Error('Unexpected Motion correction tilt-series reference: '+file);
  const name=path.posix.basename(file);if(claimed.has('tilt_series/'+name))throw Error('Duplicate tilt-series filename: '+name);claimed.add('tilt_series/'+name);
  const data=parseStar(await fs.readFile(await readablePath(project,roots,file),'utf8'));
  const tilts=data.flatMap(b=>b.tables).find(t=>t.labels.includes('rlnMicrographName'));
  if(!tilts?.rows.length)throw Error('Tilt series has no micrograph rows: '+file);
  for(const tilt of tilts.rows)for(const key of ['rlnMicrographName','rlnMicrographNameEven','rlnMicrographNameOdd']){
   const original=tilt[key];if(original===undefined||['?','.','','None','none','-'].includes(original))continue;
   if(original!==source+'frames/'+path.posix.basename(original)||!/^[-\w.]+\.mrc$/i.test(path.posix.basename(original)))throw Error('Unexpected Motion correction image: '+original);
   const basename=path.posix.basename(original),target=frames+basename;
   const erased=frames+basename.replace(/\.mrc$/i,'_erased.mrc');
   if(!images.has(original))images.set(original,{original,target,erased});
   tilt[key]=target;
  }
  row.rlnTomoTiltSeriesStarFile=folder+name;series.push({name,data,index});
 }
 if(!images.size)throw Error('No motion-corrected images found.');
 const destinations=new Set();for(const image of images.values())for(const file of [image.target,image.erased]){if(destinations.has(file))throw Error('Image output filename collision: '+file);destinations.add(file);}
 let done=0;
 for(const image of images.values()){
  await abort();const sourceFile=await readablePath(project,roots,image.original);
  const mask=masks+String(done).padStart(6,'0')+'.mrc',temporary=image.erased+'.partial.mrc';
  try{
   await run(command.command,[...command.prefix,'predict','--input-image',sourceFile,'--probability-threshold',String(threshold),'--output-mask',mask],{cwd:project,maxBuffer:8*1024*1024});
   await abort();
   await run(command.command,[...command.prefix,'erase','--input-image',sourceFile,'--input-mask',mask,'--output-image',temporary],{cwd:project,maxBuffer:8*1024*1024});
   if(!(await fs.stat(temporary)).size)throw Error('Fidder produced an empty image: '+image.original);
   await fs.rename(temporary,image.erased);await fs.rm(image.target,{force:true});await fs.link(image.erased,image.target);
   console.log(`Fidder ${++done}/${images.size}: ${image.original}`);
  }finally{await fs.rm(mask,{force:true});await fs.rm(temporary,{force:true});}
 }
 await abort();
 for(const {name,data} of series)await fs.writeFile(folder+name,serialize(data));
 const result=out+'corrected_erased_tilt_series.star';await fs.writeFile(result,serialize(global));
 await fs.writeFile(out+'RELION_OUTPUT_NODES.star','data_output_nodes\nloop_\n_rlnPipeLineNodeName #1\n_rlnPipeLineNodeTypeLabel #2\n'+starValue(result)+' TomogramGroupMetadata.star.relion\n');
 await fs.writeFile(out+'RELION_JOB_EXIT_SUCCESS','');
}catch(error){
 console.error('Fidder failed: '+error.message);
 await fs.writeFile(out+'RELION_JOB_EXIT_'+(error.aborted?'ABORTED':'FAILURE'),'').catch(()=>{});
 process.exitCode=error.aborted?2:1;
}
