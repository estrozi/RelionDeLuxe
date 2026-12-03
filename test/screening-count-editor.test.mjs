import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';

const source=await fs.readFile(new URL('../public/app.js',import.meta.url),'utf8');
const block=source.slice(source.indexOf('let screeningCountSerial=0'),source.indexOf('\nfunction newDefaults('));
test('existing Screening job reads saved count without scanning its collection path',async()=>{
 const calls=[],row={hidden:false},note={textContent:''},input={value:'/unavailable/old-collection',closest:()=>({append(){}})};
 const select={value:'all',options:[],closest:()=>row,replaceChildren(){this.options=[];},append(option){this.options.push(option);}};
 const job={name:'External/job001/'},fields={'#f-collection_path':input,'#f-screening_batch':select,'#screening-count':note};
 const context={$:name=>fields[name],current:()=>job,currentLayout:()=>({name:'Screening'}),values:{screening_batch:'all'},el:(_tag,label)=>({textContent:label,value:''}),clearTimeout(){},setTimeout(fn){void fn();},api:async route=>{calls.push(route);return {count:42,screenedCount:42};},URLSearchParams,type:1002,drafts:new Map()};
 vm.runInNewContext(block+'\nrefreshScreeningCount();',context);
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(calls,['screening-count?job=External%2Fjob001%2F']);
 assert.match(note.textContent,/42 screening images recorded/);
 assert.equal(row.hidden,true);
});
