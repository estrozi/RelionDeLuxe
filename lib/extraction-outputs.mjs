import fs from 'node:fs/promises';
import {readablePath} from './paths.mjs';

// RELION can register reextract.star even though extraction produces no such file.
// Keep native pipeline metadata intact and omit only missing completed outputs from the GUI.
export async function attachExtractionOutputs(project,state){
 const missing=new Set();
 for(const job of state.jobs){
  if(job.type!==5||['Running','Scheduled'].includes(job.status))continue;
  const outputs=[];
  for(const file of job.outputs||[]){
   if(/(?:^|\/)reextract\.star$/i.test(file)){
    const exists=await readablePath(project,[],file).then(p=>fs.stat(p)).then(s=>s.isFile(),()=>false);
    if(!exists){missing.add(file);continue;}
   }
   outputs.push(file);
  }
  job.outputs=outputs;
 }
 if(missing.size)state.nodes=state.nodes.filter(node=>!missing.has(node.name));
 return state;
}
