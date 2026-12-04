import {requestId} from './request-id.js';
import {toggleScreeningSelection,screeningCandidates,deselectScreeningOutliers} from './screening-selection.js';
import {previewPower,screeningPowerSummary,screeningPowerClass} from './screening-power.js';
const $=s=>document.querySelector(s),params=new URLSearchParams(location.hash.slice(1));
const job=params.get('screening'),token=params.get('token')||sessionStorage.getItem('relion-token')||'';
if(token)sessionStorage.setItem('relion-token',token);
params.delete('token');history.replaceState(null,'',location.pathname+'#'+params);
document.documentElement.dataset.theme=params.get('theme')||'light';
document.title='Screening · '+job;
document.body.classList.add('screening-gallery');
$('h1').textContent='RelionDeLuxe · Screening';
$('#file').textContent=job;
$('.note').textContent='Select good images by clicking their previews. Shift-click selects a range (including across pages). Preview power is the mean squared luminance of a 64 × 64 sample of each JPEG, not a measurement of the full-size movie. Red marks low power and magenta marks high power relative to this batch. Outlier borders are indicators only; adjust the factors to inspect them, or use the deselect buttons to remove marked images from your selection. Save starts copying the selected full-size files into Movies or Micrographs.';
$('#selection-controls p').textContent='Selections span all pages. Red borders mark selected images. Continue rescans the collection; previously copied files and same-size manual copies matching this collection are permanently deleted from the output folder when deselected and saved. Source files are never deleted. Closing this tab leaves the job available to resume.';
for(const id of ['image-source','label','contrast','brightness','palette','invert','orient'])$('#'+id).closest('label').hidden=true;
$('#native').hidden=true;$('#slice-direction').hidden=true;$('#selection-controls').hidden=false;
$('#save-selection').textContent='Save selection & sync files';
const controls=$('#selection-controls'),makeButton=(text,id)=>{const b=document.createElement('button');b.textContent=text;b.id=id;controls.insertBefore(b,$('#clear-selection'));return b;};
const all=makeButton('Select all','select-all'),invert=makeButton('Invert selection','invert-selection');
const download=makeButton('Download copy script','download-script');download.hidden=true;
// One compact, wrapping toolbar; longer guidance is available on demand.
const help=document.createElement('details'),summary=document.createElement('summary');
help.className='screening-help';summary.textContent='Help';
help.append(summary,$('.note'),$('#selection-controls p'));$('header').append(help);
const toolbar=$('.controls');toolbar.append(controls);
const excludedNotice=document.createElement('span');excludedNotice.id='screening-excluded';excludedNotice.hidden=true;controls.append(excludedNotice);
const sort=document.createElement('option');sort.value='relative';sort.textContent='Collection path';$('#sort').append(sort);
const powerSort=document.createElement('option');powerSort.value='power';powerSort.textContent='Preview power';powerSort.disabled=true;$('#sort').append(powerSort);
const powerControls=document.createElement('div');powerControls.className='screening-power-controls';
const analyze=document.createElement('button');analyze.type='button';analyze.textContent='Analyze preview powers';
const red=document.createElement('input');red.type='number';red.min='0';red.step='0.1';red.value='2';red.setAttribute('aria-label','Red lower power standard deviation factor');
const magenta=document.createElement('input');magenta.type='number';magenta.min='0';magenta.step='0.1';magenta.value='3';magenta.setAttribute('aria-label','Magenta upper power standard deviation factor');
const redLabel=document.createElement('label');redLabel.textContent='Red: average − ';redLabel.append(red,document.createTextNode(' × stddev'));
const magentaLabel=document.createElement('label');magentaLabel.textContent='Magenta: average + ';magentaLabel.append(magenta,document.createTextNode(' × stddev'));
const deselectRed=document.createElement('button'),deselectMagenta=document.createElement('button'),deselectBoth=document.createElement('button');
for(const [button,label] of [[deselectRed,'Deselect reds'],[deselectMagenta,'Deselect magentas'],[deselectBoth,'Deselect reds and magentas']]){button.type='button';button.textContent=label;button.hidden=true;}
const powerStatus=document.createElement('span');powerStatus.id='screening-power-status';powerStatus.setAttribute('role','status');
powerControls.append(analyze,redLabel,magentaLabel,deselectRed,deselectMagenta,deselectBoth,powerStatus);toolbar.append(powerControls);
redLabel.hidden=true;magentaLabel.hidden=true;
let info,chosen=new Set(),page=0,ordered=[],pageRows=[],anchor=null,saving=false,generation=0;
let powers=new Map(),powerStats=null,analyzing=false,powerAbort=null;
const factors=()=>[red,magenta].map(input=>input.value===''?NaN:Number(input.value));
function outlier(row){
 if(!powerStats)return null;
 const [low,high]=factors();return screeningPowerClass(powers.get(row.index),powerStats,low,high);
}
function applyPowerLimits(){
 if(!powerStats)return;
 const [low,high]=factors();
 if(![low,high].every(n=>Number.isFinite(n)&&n>=0)){
  for(const button of [deselectRed,deselectMagenta,deselectBoth]){button.dataset.empty='true';button.disabled=true;}
  powerStatus.textContent='Enter non-negative red and magenta factors.';render();return;
 }
 const redCount=info.rows.reduce((n,row)=>n+(outlier(row)==='low'),0);
 const magentaCount=info.rows.reduce((n,row)=>n+(outlier(row)==='high'),0);
 for(const [button,count] of [[deselectRed,redCount],[deselectMagenta,magentaCount],[deselectBoth,redCount+magentaCount]]){button.dataset.empty=String(!count);button.disabled=saving||!info.writable||!count;}
 powerStatus.textContent='Mean '+powerStats.average.toFixed(4)+' · stddev '+powerStats.stddev.toFixed(4)+' · '+powerStats.count.toLocaleString()+' measured · '+redCount.toLocaleString()+' red · '+magentaCount.toLocaleString()+' magenta';
 render();
}
red.oninput=applyPowerLimits;magenta.oninput=applyPowerLimits;
for(const [button,colors] of [[deselectRed,['low']],[deselectMagenta,['high']],[deselectBoth,['low','high']]])button.onclick=()=>{
 if(saving||!info?.writable||!powerStats)return;
 const before=chosen.size;chosen=deselectScreeningOutliers(chosen,info.rows,outlier,colors);anchor=null;updateSelection();
 status((before-chosen.size)+' selected image(s) deselected by power indicator.');
};
analyze.onclick=async()=>{
 if(analyzing){powerAbort?.abort();return;}
 if(!info?.rows.length)return;
 analyzing=true;powerAbort=new AbortController();analyze.textContent='Cancel analysis';
 const signal=powerAbort.signal,measured=new Map(),rows=info.rows;let cursor=0,done=0,failed=0,lastPaint=0;
 try{
  await Promise.all(Array.from({length:6},async()=>{
   const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const context=canvas.getContext('2d',{willReadFrequently:true});
   while(cursor<rows.length&&!signal.aborted){
    const row=rows[cursor++];let bitmap;
    try{
     const response=await fetch('/api/'+route('screening-image')+'&index='+row.index,{headers:{'X-Relion-Token':token},signal});
     if(!response.ok)throw Error('Preview unavailable');
     bitmap=await createImageBitmap(await response.blob());if(signal.aborted)break;
     context.drawImage(bitmap,0,0,64,64);
     measured.set(row.index,previewPower(context.getImageData(0,0,64,64).data));
    }catch(e){if(signal.aborted)break;failed++;}
    finally{bitmap?.close();done++;}
    if(done===rows.length||Date.now()-lastPaint>250){lastPaint=Date.now();powerStatus.textContent='Analyzing JPEG powers: '+done.toLocaleString()+' / '+rows.length.toLocaleString()+'…';}
   }
  }));
  if(signal.aborted){powerStatus.textContent='Power analysis cancelled. Previous results, if any, remain available.';return;}
  powers=measured;powerStats=screeningPowerSummary(measured.values());powerSort.disabled=!powerStats.count;
  redLabel.hidden=magentaLabel.hidden=deselectRed.hidden=deselectMagenta.hidden=deselectBoth.hidden=!powerStats.count;
  if(!powerStats.count){powerStatus.textContent='No preview powers could be measured.';return;}
  applyPowerLimits();
  if(failed)powerStatus.textContent+=' · '+failed.toLocaleString()+' previews unavailable';
 }catch(e){powerStatus.textContent='Power analysis failed: '+e.message;}
 finally{analyzing=false;powerAbort=null;analyze.textContent='Analyze preview powers';}
};
const status=text=>$('#status').textContent=text;
async function request(route,body){
 const response=await fetch('/api/'+route,{method:body?'POST':'GET',headers:{'X-Relion-Token':token,...(body?{'Content-Type':'application/json','X-Request-ID':requestId()}: {})},...(body?{body:JSON.stringify(body)}:{})});
 if(!response.ok)throw Error((await response.json()).error||'Request failed');return response;
}
const route=name=>name+'?job='+encodeURIComponent(job);
function updateSelection(){
 for(const figure of document.querySelectorAll('figure[data-index]')){const yes=chosen.has(Number(figure.dataset.index));figure.classList.toggle('selected',yes);figure.setAttribute('aria-pressed',String(yes));}
 $('#selection-count').textContent=chosen.size+' / '+(info?.rows.length||0)+' selected';
 for(const b of [all,invert,$('#select-page'),$('#clear-selection'),$('#save-selection')])b.disabled=saving||!info?.writable||(b.id==='save-selection'&&(!chosen.size&&!(info?.continuation&&info?.previousFolder)));
 for(const b of [deselectRed,deselectMagenta,deselectBoth])b.disabled=saving||!info?.writable||b.dataset.empty!=='false';
 if(info)try{localStorage.setItem('screening:'+info.revision,JSON.stringify([...chosen]));}catch{}
}
function toggle(index,event){
 if(saving||!info?.writable)return;
 ({chosen,anchor}=toggleScreeningSelection(chosen,ordered.map(r=>r.index),index,anchor,event.shiftKey));
 updateSelection();
}
async function render(){
 if(!info)return;
 const rev=++generation;$('#gallery').replaceChildren();
 const key=$('#sort').value;ordered=[...info.rows].sort((a,b)=>{if(key==='power'){const ap=powers.get(a.index),bp=powers.get(b.index);if(!Number.isFinite(ap))return Number.isFinite(bp)?1:a.index-b.index;if(!Number.isFinite(bp))return -1;const n=ap-bp||a.index-b.index;return $('#descending').checked?-n:n;}const n=key==='relative'?a.relative.localeCompare(b.relative):a.index-b.index;return $('#descending').checked?-n:n;});
 const pages=Math.max(1,Math.ceil(ordered.length/64));page=Math.max(0,Math.min(page,pages-1));pageRows=ordered.slice(page*64,page*64+64);
 $('#page').textContent=(page+1)+' / '+pages+' · '+ordered.length+' previews';$('#prev').disabled=!page;$('#next').disabled=page>=pages-1;
 const queue=pageRows.map(row=>{
  const figure=document.createElement('figure'),canvas=document.createElement('canvas');
  figure.className='selectable';const flag=outlier(row);if(flag)figure.classList.add('power-'+flag);figure.dataset.index=row.index;figure.tabIndex=0;figure.setAttribute('role','button');figure.setAttribute('aria-label',(flag?'Power outlier: ':'Select ')+row.relative);
  const power=powers.get(row.index);figure.title=row.relative+(row.error?'\n'+row.error:'\n'+row.source)+(Number.isFinite(power)?'\nJPEG power: '+power.toFixed(5)+(flag?' ('+(flag==='low'?'low / red':'high / magenta')+')':''):'');
  figure.append(canvas);if(Number.isFinite(power))figure.append(Object.assign(document.createElement('figcaption'),{textContent:'Power '+power.toFixed(4)}));figure.onclick=e=>toggle(row.index,e);figure.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();toggle(row.index,e);}};
  $('#gallery').append(figure);return {row,canvas,figure};
 });updateSelection();
 let cursor=0;
 await Promise.all(Array.from({length:4},async()=>{
  while(cursor<queue.length&&rev===generation){
   const {row,canvas,figure}=queue[cursor++];let bitmap;
   try{const response=await request(route('screening-image')+'&index='+row.index);bitmap=await createImageBitmap(await response.blob());if(rev!==generation)continue;
    const scale=Math.min(1,512/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
   }catch(e){if(rev===generation){figure.title=row.relative+' · Preview unavailable: '+e.message;figure.setAttribute('aria-label',figure.title);figure.classList.add('preview-unavailable');}}finally{bitmap?.close();}
  }
 }));
}
$('#size').oninput=()=>document.documentElement.style.setProperty('--tile',$('#size').value+'px');
$('#prev').onclick=()=>{page--;render();};$('#next').onclick=()=>{page++;render();};
for(const id of ['sort','descending'])$('#'+id).onchange=()=>{page=0;anchor=null;render();};
all.onclick=()=>{if(!info?.writable||saving)return;chosen=new Set(info.rows.map(r=>r.index));updateSelection();};
invert.onclick=()=>{if(!info?.writable||saving)return;chosen=new Set(info.rows.filter(r=>!chosen.has(r.index)).map(r=>r.index));anchor=null;updateSelection();};
$('#select-page').onclick=()=>{if(!info?.writable||saving)return;pageRows.forEach(r=>chosen.add(r.index));updateSelection();};
$('#clear-selection').onclick=()=>{if(!info?.writable||saving)return;chosen.clear();anchor=null;updateSelection();};
download.onclick=async()=>{try{const response=await request(route('screening-script')),url=URL.createObjectURL(await response.blob()),link=document.createElement('a');link.href=url;link.download='copy_selected.sh';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){status(e.message);}};
$('#save-selection').onclick=async()=>{
 if(saving||!info?.writable||(!chosen.size&&!(info?.continuation&&info?.previousFolder)))return;saving=true;updateSelection();
 try{const result=await (await request('screening-save',{job,revision:info.revision,indices:[...chosen]})).json();info.writable=false;download.hidden=true;
 status('Selection saved. Checking frames and copying '+result.count+' files…');setTimeout(pollCopy,1000);
 }catch(e){status('Selection not saved: '+e.message);}finally{saving=false;updateSelection();}
};
async function pollCopy(){
 try{const result=await (await request(route('screening'))).json();
 status(result.progress?.message||'Copying selected files…');
 if(result.copied){status('Finished: '+(result.copied.copied??result.copied.count)+' new files copied, '+(result.copied.reused||0)+' already present, '+(result.copied.deleted||0)+' deselected files deleted in '+result.copied.folder+'/. '+(result.copied.gains?.length||0)+' gain reference(s) prepared. Ready for Import.');return;}
 if(result.status==='Running')setTimeout(pollCopy,1500);
 else status((result.progress?.message||'Copy stopped')+' · '+result.status);
 }catch(e){status(e.message);}
}
async function load(){
 updateSelection();
 try{
  const result=await (await request(route('screening'))).json();
  if(result.pending){status(result.message);if(['Running','Scheduled'].includes(result.status))setTimeout(load,1500);else status(result.message+' · Job '+result.status);return;}
  let indices=result.saved?.indices||result.initialSelection||[];
  if(!result.saved)try{const saved=JSON.parse(localStorage.getItem('screening:'+result.revision));if(Array.isArray(saved))indices=saved;}catch{}
  const candidates=screeningCandidates(result.rows,indices);
  info={...result,rows:candidates.rows};chosen=candidates.chosen;
  excludedNotice.hidden=!candidates.excluded;
  excludedNotice.textContent=candidates.excluded+' without full-size files excluded';
  excludedNotice.title='Previews flagged “No matching full-size file” are omitted from screening and all selection operations.';

  download.hidden=!(result.saved&&result.version!==2);status(result.saved?(result.version===2?'Selection saved. Copying selected files…':'Selection saved. Download and review the copy script, then run it on the server.'):info.writable?'Ready. Select the good previews.':'This screening job is '+result.status+'.');
  if(!info.rows.length)status('No previews with matching full-size files are available. Check the suffix and extension, then start a new screening job.');
  await render();
  if(result.saved&&result.version===2)pollCopy();
 }catch(e){status(e.message);}
}
$('#prev').disabled=true;$('#next').disabled=true;
await load();
