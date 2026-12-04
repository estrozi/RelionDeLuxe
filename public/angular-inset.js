import {angularProjection} from './bild.js';

export function suggestedDotRadius(projection){
 const occupied=projection.counts.reduce((sum,count)=>sum+(count>0),0);
 return Math.min(24,Math.max(1,Math.round(Math.sqrt(projection.columns*projection.rows/Math.max(1,occupied))/2*2)/2));
}

// Occupied azimuth cells live on a circle. Remove the largest empty arc so a
// cluster spanning -π/+π is displayed together rather than across the plot.
export function angularPlotBounds({columns,rows,counts},radius=0){
 const occupiedColumns=[],occupiedRows=new Set();
 for(let i=0;i<counts.length;i++)if(counts[i]){occupiedColumns.push(i%columns);occupiedRows.add(Math.floor(i/columns));}
 if(!occupiedColumns.length)return {start:0,span:columns,top:0,height:rows};
 const cols=[...new Set(occupiedColumns)].sort((a,b)=>a-b),vertical=[...occupiedRows].sort((a,b)=>a-b);
 let gap=-1,start=0;
 for(let i=0;i<cols.length;i++){
  const next=cols[(i+1)%cols.length]+(i===cols.length-1?columns:0),empty=next-cols[i]-1;
  if(empty>gap){gap=empty;start=next%columns;}
 }
 const padding=Math.ceil(Math.max(0,Number(radius)||0))+1,span=Math.min(columns,columns-gap+2*padding);
 const top=Math.max(0,vertical[0]-padding),bottom=Math.min(rows,vertical.at(-1)+padding+1);
 return {start:span===columns?0:(start-padding+columns)%columns,span,top,height:bottom-top};
}

function piLabel(angle){
 const multiple=angle/Math.PI,quarter=Math.round(multiple*4),value=Math.abs(multiple-quarter/4)<.005?quarter/4:Number(multiple.toFixed(2));
 if(value===0)return '0';
 const sign=value<0?'−':'',magnitude=Math.abs(value);
 if(magnitude===1)return sign+'π';
 if(magnitude===.25)return sign+'π/4';
 if(magnitude===.5)return sign+'π/2';
 if(magnitude===.75)return sign+'3π/4';
 return sign+magnitude+'π';
}

export function drawAngularInset(canvas,projection,radius){
 const {columns,rows,pixels,counts}=projection;
 const bounds=angularPlotBounds(projection,radius);
 const source=document.createElement('canvas');source.width=columns;source.height=rows;
 const dots=source.getContext('2d');
 for(let i=0;i<counts.length;i++)if(counts[i]){
  const col=i%columns,row=Math.floor(i/columns),p=i*4;
  dots.fillStyle=`rgb(${pixels[p]} ${pixels[p+1]} ${pixels[p+2]})`;
  for(const shift of [0,-columns,columns]){
   if(shift&&!(shift<0?col+radius>=columns:col-radius<0))continue;
   dots.beginPath();dots.arc(col+0.5+shift,row+0.5,radius,0,2*Math.PI);dots.fill();
  }
 }
 canvas.width=840;canvas.height=510;
 const ctx=canvas.getContext('2d'),left=64,top=16,width=752,height=430;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='#e8edf0';ctx.fillRect(left,top,width,height);
 ctx.imageSmoothingEnabled=true;
 for(let offset=0;offset<bounds.span;){
  const sourceCol=(bounds.start+offset)%columns,chunk=Math.min(bounds.span-offset,columns-sourceCol);
  ctx.drawImage(source,sourceCol,bounds.top,chunk,bounds.height,left+offset/bounds.span*width,top,chunk/bounds.span*width,height);
  offset+=chunk;
 }
 ctx.strokeStyle='#27333d';ctx.lineWidth=2;ctx.strokeRect(left,top,width,height);
 ctx.fillStyle='#27333d';ctx.font='20px system-ui, sans-serif';ctx.textAlign='center';
 const steps=bounds.span===columns?8:4;
 for(let i=0;i<=steps;i++){const x=left+i*width/steps,angle=-Math.PI+2*Math.PI*(bounds.start+bounds.span*i/steps)/columns;ctx.beginPath();ctx.moveTo(x,top+height);ctx.lineTo(x,top+height+8);ctx.stroke();ctx.fillText(piLabel(angle),x,top+height+30);}
 ctx.textAlign='right';for(let i=0;i<=4;i++){const y=top+i*height/4,angle=Math.PI/2-Math.PI*(bounds.top+bounds.height*i/4)/rows;ctx.beginPath();ctx.moveTo(left-8,y);ctx.lineTo(left,y);ctx.stroke();ctx.fillText(piLabel(angle),left-13,y+7);}
 canvas.setAttribute('aria-label',`Angular distribution, azimuth ${piLabel(-Math.PI+2*Math.PI*bounds.start/columns)} to ${piLabel(-Math.PI+2*Math.PI*(bounds.start+bounds.span)/columns)}, elevation ${piLabel(Math.PI/2-Math.PI*bounds.top/rows)} to ${piLabel(Math.PI/2-Math.PI*(bounds.top+bounds.height)/rows)}`);
}

export function setupAngularInset(panel,canvas,cylinders){
 let projection=angularProjection(cylinders);
 const size=panel.querySelector('#angular-dot-size'),value=panel.querySelector('#angular-dot-value');
 size.value=String(suggestedDotRadius(projection));
 const redraw=()=>{value.textContent=size.value+'°';drawAngularInset(canvas,projection,Number(size.value));};
 for(const radio of panel.querySelectorAll('input[name="angular-pole"]'))radio.onchange=()=>{
  if(!radio.checked)return;
  projection=angularProjection(cylinders,360,180,radio.value);redraw();
 };
 size.oninput=redraw;redraw();panel.hidden=false;
 const bar=panel.querySelector('#angular-inset-bar'),toggle=panel.querySelector('#angular-inset-toggle');
 toggle.onclick=()=>{const collapsed=panel.classList.toggle('collapsed');toggle.textContent=collapsed?'+':'−';toggle.title=collapsed?'Expand projection':'Minimize projection';toggle.setAttribute('aria-expanded',String(!collapsed));};
 bar.addEventListener('pointerdown',event=>{
  if(event.target.closest('button'))return;
  const parent=panel.parentElement.getBoundingClientRect(),box=panel.getBoundingClientRect();
  const dx=event.clientX-box.left,dy=event.clientY-box.top;
  bar.setPointerCapture(event.pointerId);
  const move=e=>{panel.style.right='auto';panel.style.bottom='auto';panel.style.left=Math.max(0,Math.min(parent.width-panel.offsetWidth,e.clientX-parent.left-dx))+'px';panel.style.top=Math.max(0,Math.min(parent.height-panel.offsetHeight,e.clientY-parent.top-dy))+'px';};
  const end=()=>{bar.removeEventListener('pointermove',move);bar.removeEventListener('pointerup',end);bar.removeEventListener('pointercancel',end);};
  bar.addEventListener('pointermove',move);bar.addEventListener('pointerup',end);bar.addEventListener('pointercancel',end);
 });
}
