// Collapsed workspace regions remain accessible without moving the feed.
if(window.parent===window){
 const bar=document.createElement('nav');bar.className='compact-navigation';bar.setAttribute('aria-label','Workspace panels');
 const backdrop=document.createElement('button');backdrop.className='compact-backdrop';backdrop.setAttribute('aria-label','Close workspace panel');
 const buttons=[];
 function close(){document.body.removeAttribute('data-open-panel');for(const b of buttons)b.setAttribute('aria-expanded','false');}
 for(const [name,label]of [['types','Job types'],['header','Project controls'],['pipeline','Pipeline']]){
  const button=document.createElement('button');button.textContent=label;button.dataset.panel=name;button.setAttribute('aria-expanded','false');
  button.onclick=()=>{const open=document.body.dataset.openPanel===name;close();if(!open){document.body.dataset.openPanel=name;button.setAttribute('aria-expanded','true');}};
  buttons.push(button);bar.append(button);
 }
 backdrop.onclick=close;document.addEventListener('keydown',event=>{if(event.key==='Escape'){close();buttons.find(b=>b.offsetParent)?.focus();}});
 window.addEventListener('resize',close);document.body.append(backdrop,bar);
}
