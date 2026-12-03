import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {resolveExecutable} from './executables.mjs';

const run=promisify(execFile);
export async function detectFidder({cwd=process.cwd(),env=process.env}={}){
 const candidates=[];
 const override=env.RELIONDELUXE_FIDDER?.trim();
 if(override)candidates.push({name:override});
 else for(const name of ['fidder','python.fidder'])candidates.push({name});
 for(const candidate of candidates){
  const command=await resolveExecutable(candidate.name,{cwd,env});
  if(!command)continue;
  try{await run(command,[],{cwd,env,timeout:15000,maxBuffer:65536});return {command,prefix:[]};}catch{}
 }
 // The server need not remain inside the RELION Conda environment. Use conda
 // only for Fidder's child processes when its entry point is not on PATH.
 const conda=await resolveExecutable(env.CONDA_EXE||'conda',{cwd,env});
 if(conda){
  const environment=env.RELIONDELUXE_FIDDER_CONDA_ENV?.trim()||'relion-5.1';
  if(!/^[A-Za-z0-9_.-]+$/.test(environment))throw Error('Invalid RELIONDELUXE_FIDDER_CONDA_ENV');
  for(const name of override?[override]:['fidder','python.fidder']){
   const prefix=['run','--no-capture-output','-n',environment,name];
   try{await run(conda,prefix,{cwd,env,timeout:30000,maxBuffer:65536});return {command:conda,prefix};}catch{}
  }
 }
 return null;
}
