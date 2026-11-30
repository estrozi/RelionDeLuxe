import path from 'node:path';
import fs from 'node:fs/promises';
import {parseStar} from './gallery.mjs';
export async function ctfPowerSpectra(project,adapter,state,input,motionType){
 if(typeof input!=='string'||!input.trim())return {disabled:false};
 const canonical=value=>{let name=path.posix.normalize(path.isAbsolute(value)?path.relative(project,value):value);for(const j of state.jobs)if(j.alias&&j.alias!=='None'&&name.startsWith(j.alias))return j.name+name.slice(j.alias.length);return name;};
 const file=canonical(input.trim());
 const producer=state.jobs.find(j=>(j.outputs||[]).some(out=>canonical(out)===file))
  ||state.jobs.find(j=>j.type===motionType&&file===j.name+'corrected_micrographs.star');
 // RELION may omit the corrected STAR from the registered output list. In
 // that case trust the job path only after checking the actual STAR metadata.
 if(producer&&!(producer.outputs||[]).some(out=>canonical(out)===file)){
  try{
   const star=parseStar(await fs.readFile(path.join(project,file),'utf8'));
   if(!star.flatMap(b=>b.tables).some(t=>t.labels.includes('rlnMicrographName')&&t.labels.includes('rlnCtfPowerSpectrum')))return {disabled:true,value:'No',reason:'The selected Motion correction STAR has no saved power spectra.'};
  }catch{return {disabled:true,value:'No',reason:'The selected Motion correction STAR is unavailable.'};}
 }
 if(!producer||producer.type!==motionType)return {disabled:true,value:'No',reason:'Disabled because this input is not a registered Motion correction output. CTFFIND will use the micrographs instead.'};
 const data=await adapter.call(['job',producer.name]);
 return data.values.do_save_ps!=='Yes'?{disabled:true,value:'No',source:producer.name,reason:'Disabled because '+producer.name+' has “Save sum of power spectra?” set to No. CTFFIND will use the micrographs instead.'}:{disabled:false,source:producer.name,...(['Yes','No'].includes(data.values.do_save_ps)?{value:data.values.do_save_ps}:{})};
}
