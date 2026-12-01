import fs from 'node:fs';
import {readablePath} from './paths.mjs';

export const PARTICLE_CHUNK_SIZE=4096;
const cache=new Map(),MAX_HEADER=4*1024*1024,MAX_LINE=2*1024*1024;
async function* lines(file,start=0){
 const stream=fs.createReadStream(file,{start,highWaterMark:64*1024});let pending=Buffer.alloc(0),position=start;
 try{
  for await(const part of stream){
   pending=pending.length?Buffer.concat([pending,part]):part;
   let end;
   while((end=pending.indexOf(10))>=0){
    const data=pending.subarray(0,end),next=position+end+1;
    yield {line:data.toString('utf8').replace(/\r$/,''),offset:position,next};
    position=next;pending=pending.subarray(end+1);
   }
   if(pending.length>MAX_LINE)throw Error('STAR row exceeds the gallery line limit.');
  }
  if(pending.length)yield {line:pending.toString('utf8'),offset:position,next:position+pending.length};
 }finally{stream.destroy();}
}
function rowLine(line){
 const value=line.trim();
 return value&&!value.startsWith('#')&&!/^(?:data_|loop_|stop_|save_|_)/i.test(value);
}
async function header(file,parseStar){
 let preamble='',particleBlock=false,inLoop=false,labels=[],first=null;
 for await(const item of lines(file)){
  const value=item.line.trim();
  if(particleBlock&&inLoop&&labels.length&&rowLine(item.line)){first=item.offset;break;}
  preamble+=item.line+'\n';
  if(Buffer.byteLength(preamble)>MAX_HEADER)throw Error('Particle STAR header exceeds 4 MiB.');
  if(/^data_particles(?:\s|$)/i.test(value)){particleBlock=true;inLoop=false;labels=[];}
  else if(particleBlock&&/^loop_(?:\s|$)/i.test(value)){inLoop=true;labels=[];}
  else if(particleBlock&&inLoop&&/^_/.test(value))labels.push(value.split(/\s+/)[0]);
 }
 if(first===null||!labels.includes('_rlnImageName'))throw Error('Large particle STAR needs a data_particles loop with rlnImageName.');
 const blocks=parseStar(preamble),optics=blocks.find(b=>b.name==='optics')?.tables[0]?.rows||[];
 const labelNames=labels.map(label=>label.slice(1));
 return {first,labels,labelNames,optics,offsets:[first],total:null,indexing:null};
}
async function scan(file,offset,collect=false){
 const rows=[];let count=0,nextOffset=null;
 for await(const item of lines(file,offset)){
  if(!rowLine(item.line)){
   if(/^(?:data_|loop_|stop_|save_)/i.test(item.line.trim()))break;
   continue;
  }
  if(count===PARTICLE_CHUNK_SIZE){nextOffset=item.offset;break;}
  if(collect)rows.push(item.line);
  count++;
 }
 return {rows,count,nextOffset};
}
async function indexRemaining(file,entry){
 let n=entry.offsets.length-1;
 while(entry.total===null){
  const result=await scan(file,entry.offsets[n]);
  if(result.nextOffset===null){entry.total=n*PARTICLE_CHUNK_SIZE+result.count;break;}
  entry.offsets[n+1]=result.nextOffset;n++;
  // Yield between chunks so image requests can run during indexing.
  await new Promise(resolve=>setTimeout(resolve,5));
 }
}
export async function chunkedParticleManifest(project,roots,input,actual,stat,chunk,parseStar){
 if(!Number.isSafeInteger(chunk)||chunk<0||chunk>100000)throw Error('Invalid gallery chunk.');
 const revision=actual+'|'+stat.size+'|'+stat.mtimeMs;
 let entry=cache.get(revision);
 if(!entry){entry=await header(actual,parseStar);cache.set(revision,entry);if(cache.size>8)cache.delete(cache.keys().next().value);}
 if(entry.total!==null&&chunk*PARTICLE_CHUNK_SIZE>=entry.total)throw Error('Gallery chunk is beyond the end of the STAR file.');
 while(entry.offsets[chunk]===undefined){
  const last=entry.offsets.length-1,result=await scan(actual,entry.offsets[last]);
  if(result.nextOffset===null){entry.total=last*PARTICLE_CHUNK_SIZE+result.count;throw Error('Gallery chunk is beyond the end of the STAR file.');}
  entry.offsets[last+1]=result.nextOffset;
 }
 const result=await scan(actual,entry.offsets[chunk],true);
 if(result.nextOffset!==null)entry.offsets[chunk+1]=result.nextOffset;
 else entry.total=chunk*PARTICLE_CHUNK_SIZE+result.count;
 if(chunk===0&&result.nextOffset!==null&&!entry.indexing)entry.indexing=indexRemaining(actual,entry).catch(()=>{entry.indexing=null;});
 const text='data_particles\nloop_\n'+entry.labels.join('\n')+'\n'+result.rows.join('\n')+'\n';
 const parsed=parseStar(text).find(b=>b.name==='particles')?.tables[0]?.rows||[];
 const imageLabels=['rlnReferenceImage','rlnImageName','rlnCtfImage','rlnCtfPowerSpectrum','rlnMicrographName'];
 const imageColumns=imageLabels.filter(label=>entry.labelNames.includes(label));
 const optics=new Map(entry.optics.map(o=>[o.rlnOpticsGroup,o]));
 return {file:input,classDataFile:null,memberClass:null,memberSource:null,imageColumns,labels:entry.labelNames,
  rows:parsed.map((row,i)=>({index:chunk*PARTICLE_CHUNK_SIZE+i,...row,pixelSize:Number(optics.get(row.rlnOpticsGroup)?.rlnImagePixelSize||row.rlnImagePixelSize)||null})),
  chunk:{index:chunk,size:PARTICLE_CHUNK_SIZE,hasNext:result.nextOffset!==null,total:entry.total}};
}
