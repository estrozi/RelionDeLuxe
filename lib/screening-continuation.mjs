import fs from 'node:fs/promises';

// Find the latest committed selection, even after an unsaved continuation was archived.
export async function screeningContinuationContext(job){
 const readJson=async file=>fs.readFile(file,'utf8').then(JSON.parse,()=>null);
 let baseline=null;
 const saved=await readJson(job+'selected.json'),previous=await readJson(job+'screening.json');
 if(saved&&previous?.revision===saved.revision)baseline={previous,saved,copied:await readJson(job+'screening-copy.json')};
 if(!baseline){
  const historyRoot=job+'screening-history/';
  for(const entry of await fs.readdir(historyRoot).catch(e=>{if(e.code==='ENOENT')return [];throw e;})){
   const dir=historyRoot+entry+'/';
   const [candidate,selection,copied,stat]=await Promise.all([readJson(dir+'screening.json'),readJson(dir+'selected.json'),readJson(dir+'screening-copy.json'),fs.stat(dir+'selected.json').catch(()=>null)]);
   if(stat&&candidate?.revision===selection?.revision&&(!baseline||stat.mtimeMs>baseline.mtimeMs))baseline={previous:candidate,saved:selection,copied,mtimeMs:stat.mtimeMs};
  }
 }
 return {continuation:true,previousFolder:baseline?.copied?.folder,previousRows:baseline?.previous?.rows||[],selectedSources:(baseline?.saved?.indices||[]).map(i=>baseline.previous.rows[i]?.source).filter(Boolean)};
}
