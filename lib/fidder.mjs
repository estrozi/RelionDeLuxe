import {fileURLToPath} from 'node:url';

export const FIDDER=1004;
const marker='reliondeluxe_fidder';
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'";
export const fidderSchema={id:FIDDER,options:[
 {key:'in_tiltseries',label:'Motion-corrected tilt series:',default:'',help:'MotionCorr/jobXXX/corrected_tilt_series.star from a completed or scheduled Motion correction job.',type:3,nodeType:'TomogramGroupMetadata.star.relion',nodeDepth:1,pattern:'Tilt-series STAR files (corrected_tilt_series.star)',choices:[]},
 {key:'probability_threshold',label:'Probability threshold:',default:'0.5',help:'Fidder segmentation probability threshold (greater than 0 and less than 1).',type:0,nodeType:'',nodeDepth:1,pattern:'',choices:[]}
]};
export const fidderLayout={id:FIDDER,label:'relion.external.fidder',name:'Fidder',custom:true,directory:'External',tabs:{'I/O':['in_tiltseries','probability_threshold']},fields:{},overrides:{}};
export function validateFidder(values){
 const input=values.in_tiltseries||'',threshold=Number(values.probability_threshold);
 if(!/^MotionCorr\/job\d+\/corrected_tilt_series\.star$/.test(input))throw Error('Choose a Motion correction corrected_tilt_series.star input.');
 if(!String(values.probability_threshold??'').trim()||!Number.isFinite(threshold)||threshold<=0||threshold>=1)throw Error('Probability threshold must be between 0 and 1 (exclusive).');
 return {in_tiltseries:input,probability_threshold:String(threshold)};
}
export class FidderAdapter{
 constructor(base,project,roots,{executable=null}={}){this.base=base;this.env=base.env;this.project=project;this.roots=roots;this.executable=executable;}
 async call(args){const result=await this.base.call(args);
  if(args[0]==='schema')return [...result,fidderSchema];
  if(args[0]==='job'&&result.type===99&&result.values.param1_label===marker)return {...result,type:FIDDER,values:{in_tiltseries:result.values.in_mic,probability_threshold:result.values.param2_value}};
  if(['state','refresh'].includes(args[0]))for(const job of result.jobs)if(job.type===99)try{const data=await this.base.call(['job',job.name]);if(data.values.param1_label===marker)job.type=FIDDER;}catch{}
  return result;
 }
 async submit(action,layout,schema,values,existing,alias,planning={}){
  if(layout.id!==FIDDER)return this.base.submit(action,layout,schema,values,existing,alias,planning);
  const v=validateFidder(values),state=await this.base.call(['state']);
  if(!state.jobs.some(job=>job.name===v.in_tiltseries.slice(0,v.in_tiltseries.indexOf('corrected_tilt_series.star'))&&job.type===1&&job.outputs?.includes(v.in_tiltseries)))throw Error('The input must be a registered Motion correction tilt-series output.');
  if(existing){const job=await this.base.call(['job',existing]);if(job.type!==99||job.values.param1_label!==marker)throw Error('This is not a Fidder External job.');}
  const executable=this.executable;
  if(!executable)throw Error('Fidder is unavailable. Activate the RELION Conda environment or install fidder and restart the server.');
  const ext=(await this.base.call(['schema'])).find(s=>s.id===99);
  const runner=fileURLToPath(new URL('../scripts/fidder-runner.mjs',import.meta.url));
  const result=await this.base.submit(action,{id:99,label:'relion.external'},ext,{
   fn_exe:quote(process.execPath)+' '+quote(runner),in_mic:v.in_tiltseries,
   param1_label:marker,param1_value:'Yes',param2_label:'probability_threshold',param2_value:v.probability_threshold,
   param3_label:'read_roots',param3_value:Buffer.from(JSON.stringify(this.roots)).toString('base64url'),
   param4_label:'fidder_command',param4_value:Buffer.from(JSON.stringify(executable)).toString('base64url'),
   nr_threads:'1',do_queue:'No',other_args:''
  },existing,alias,planning);
  if(result.inputs)result.inputs=[{name:v.in_tiltseries,type:'TomogramGroupMetadata.star.relion'}];
  return result;
 }
}
