import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createInterface} from 'node:readline';
import path from 'node:path';
import {jobPath,readablePath} from './paths.mjs';

const cache=new Map();
const candidate=/^run(?:_ct\d+)*_it(\d+)_data\.star$/;

// Compute the population z-score of the largest finite value without holding
// a potentially multi-gigabyte particle table in server memory.
export async function significantSampleFile(file){
 const input=createReadStream(file,{encoding:'utf8'}),lines=createInterface({input,crlfDelay:Infinity});
 let particles=false,loop=false,labels=[],column=-1,rowCount=0,count=0,mean=0,m2=0,max=-Infinity;
 try{
  for await(const line of lines){
   if(line.length>2*1024*1024)throw Error('STAR row exceeds 2 MiB');
   const value=line.trim();if(!value||value.startsWith('#'))continue;
   if(/^data_/i.test(value)){particles=/^data_particles(?:\s|$)/i.test(value);loop=false;labels=[];column=-1;continue;}
   if(!particles)continue;
   if(/^loop_(?:\s|$)/i.test(value)){loop=true;labels=[];column=-1;rowCount=0;continue;}
   if(/^stop_(?:\s|$)/i.test(value)){loop=false;continue;}
   if(!loop)continue;
   if(value.startsWith('_')){if(rowCount)throw Error('Unexpected STAR label after particle rows');labels.push(value.split(/\s+/)[0]);if(labels.at(-1)==='_rlnNrOfSignificantSamples')column=labels.length-1;continue;}
   if(column<0)continue;
   const fields=value.match(/"(?:[^"]|"")*"|'(?:[^']|'')*'|\S+/g)||[];
   if(fields.length!==labels.length)throw Error('Incomplete particle STAR row');
   const n=Number(fields[column]);if(!Number.isFinite(n)||n<0)continue;
   rowCount++;count++;const delta=n-mean;mean+=delta/count;m2+=delta*(n-mean);max=Math.max(max,n);
  }
 }finally{lines.close();input.destroy();}
 if(!count)throw Error('No significant-samples particle values');
 const deviation=Math.sqrt(m2/count);
 return {count,maximum:max,mean,deviation,zScore:deviation>0?(max-mean)/deviation:0};
}

export async function significantSamples(project,roots,job){
 const dir=await readablePath(project,roots,jobPath(project,job));
 const names=(await fs.readdir(dir)).filter(name=>candidate.test(name)).sort();
 const byIteration=new Map(),warnings=[];
 for(const name of names){
  try{
   const file=await readablePath(project,roots,path.join(dir,name)),before=await fs.stat(file);
   if(!before.isFile())continue;
   const stamp=before.size+':'+before.mtimeMs+':'+before.ctimeMs;
   let entry=cache.get(file);
   if(entry?.stamp!==stamp){
    const data=await significantSampleFile(file),after=await fs.stat(file);
    if(after.size!==before.size||after.mtimeMs!==before.mtimeMs)throw Error('File is still being written');
    entry={stamp,data};cache.set(file,entry);
    if(cache.size>256)cache.delete(cache.keys().next().value);
   }
   const iteration=Number(name.match(candidate)[1]),previous=byIteration.get(iteration);
   if(!previous||before.mtimeMs>=previous.modified)byIteration.set(iteration,{iteration,file:name,...entry.data,modified:before.mtimeMs});
  }catch(e){warnings.push(name+': '+e.message);}
 }
 const iterations=[...byIteration.values()].sort((a,b)=>a.iteration-b.iteration);
 return {iterations,peak:iterations.reduce((a,b)=>!a||b.zScore>a.zScore?b:a,null),warnings};
}
