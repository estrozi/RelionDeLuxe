import {angularProjection} from './bild.js';

export function drawAngularInset(canvas,cylinders){
 const {columns,rows,pixels}=angularProjection(cylinders);
 const source=document.createElement('canvas');source.width=columns;source.height=rows;
 source.getContext('2d').putImageData(new ImageData(pixels,columns,rows),0,0);
 canvas.width=840;canvas.height=510;
 const ctx=canvas.getContext('2d'),left=64,top=16,width=752,height=430;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='#e8edf0';ctx.fillRect(left,top,width,height);
 ctx.imageSmoothingEnabled=true;ctx.drawImage(source,left,top,width,height);
 ctx.strokeStyle='#27333d';ctx.lineWidth=2;ctx.strokeRect(left,top,width,height);
 ctx.fillStyle='#27333d';ctx.font='20px system-ui, sans-serif';ctx.textAlign='center';
 const ticks=['−π','−3π/4','−π/2','−π/4','0','π/4','π/2','3π/4','π'];
 ticks.forEach((label,i)=>{const x=left+i*width/8;ctx.beginPath();ctx.moveTo(x,top+height);ctx.lineTo(x,top+height+8);ctx.stroke();ctx.fillText(label,x,top+height+30);});
 ctx.textAlign='right';['π/2','π/4','0','−π/4','−π/2'].forEach((label,i)=>{const y=top+i*height/4;ctx.beginPath();ctx.moveTo(left-8,y);ctx.lineTo(left,y);ctx.stroke();ctx.fillText(label,left-13,y+7);});
}

export function setupAngularInset(panel,canvas,cylinders){
 drawAngularInset(canvas,cylinders);panel.hidden=false;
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
