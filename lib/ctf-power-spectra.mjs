import path from 'node:path';
import fs from 'node:fs/promises';
import {parseStar} from './gallery.mjs';
import {readablePath} from './paths.mjs';

export async function ctfPowerSpectra(project,adapter,state,input,motionType,roots=[]){
 if(typeof input!=='string'||!input.trim())return {disabled:false};
 const canonical=value=>{let name=path.posix.normalize(path.isAbsolute(value)?path.relative(project,value):value);for(const j of state.jobs)if(j.alias&&j.alias!=='None'&&name.startsWith(j.alias))return j.name+name.slice(j.alias.length);return name;};
 const file=canonical(input.trim());
 const producer=state.jobs.find(j=>(j.outputs||[]).some(out=>canonical(out)===file))
  ||state.jobs.find(j=>j.type===motionType&&file===j.name+'corrected_micrographs.star');
 // The STAR may have passed through Select or may not be registered by RELION.
 // Its actual spectrum column is authoritative for the CTFFIND input.
 try{
  const blocks=parseStar(await fs.readFile(await readablePath(project,roots,input.trim()),'utf8'));
  const tables=blocks.flatMap(b=>b.tables).filter(t=>t.labels.includes('rlnMicrographName'));
  if(tables.some(t=>t.rows.length)&&tables.every(t=>t.labels.includes('rlnCtfPowerSpectrum')&&t.rows.every(r=>r.rlnCtfPowerSpectrum&&!['?','-'].includes(r.rlnCtfPowerSpectrum))))
   return {disabled:false,value:'Yes',source:producer?.name};
  return {disabled:true,value:'No',reason:'The selected input STAR has no saved power spectra for every micrograph. CTFFIND will use the micrographs instead.'};
 }catch(error){
  if(error.code!=='ENOENT'||!producer||producer.type!==motionType)return {disabled:true,value:'No',reason:'Could not inspect the input STAR power spectra: '+error.message};
 }
 // A registered Motion correction output can be selected before its STAR exists.
 const data=await adapter.call(['job',producer.name]);
 return data.values.do_save_ps==='Yes'
  ?{disabled:false,value:'Yes',source:producer.name}
  :{disabled:true,value:'No',source:producer.name,reason:'Disabled because '+producer.name+' has “Save sum of power spectra?” set to No. CTFFIND will use the micrographs instead.'};
}
