export async function initialScreeningType(config,jobs,api){
 if(config.mode!=='spa'||jobs.length||!config.screeningReadRoot)return null;
 const screening=config.layout.find(job=>job.name==='Screening');
 if(!screening)return null;
 try{
  const {count}=await api('screening-count?'+new URLSearchParams({path:config.screeningReadRoot}));
  return count>0?screening.id:null;
 }catch{return null;}
}
