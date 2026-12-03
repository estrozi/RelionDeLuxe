export function downloadableOutput(type,file,kind){
 if(kind!=='Output')return false;
 return (type===15&&/(?:^|\/)postprocess\.star$/i.test(file))||
  (type===20&&/(?:^|\/)opt_params_all_groups\.txt$/i.test(file))||
  (type===5&&/(?:^|\/)extractpick\.star$/i.test(file));
}
export async function downloadNode(job,file,token){
 const response=await fetch('/api/node-download?'+new URLSearchParams({job,file}),{headers:{'X-Relion-Token':token}});
 if(!response.ok)throw Error((await response.json()).error||'Download failed');
 const url=URL.createObjectURL(await response.blob()),link=document.createElement('a');
 link.href=url;link.download=file.split('/').pop();document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
