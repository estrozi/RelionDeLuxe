import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {galleryManifest} from '../lib/gallery.mjs';

test('large particle STAR loads bounded chunks with optics and stable original row indices',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'gallery-chunks-'));let count;
 try{
  const file=path.join(root,'particles.star'),handle=await fs.open(file,'w');
  try{
   await handle.writeFile('data_optics\nloop_\n_rlnOpticsGroup\n_rlnImagePixelSize\n1 1.25\ndata_particles\nloop_\n_rlnImageName\n_rlnOpticsGroup\n');
   const row='1@'+('stack'.repeat(20))+'.mrcs 1\n',batch=row.repeat(1000);
   count=Math.ceil(33*1024*1024/Buffer.byteLength(batch));
   for(let i=0;i<count;i++)await handle.writeFile(batch);
  }finally{await handle.close();}
  const first=await galleryManifest(root,[],'particles.star');
  assert.equal(first.rows.length,4096);assert.equal(first.rows[0].pixelSize,1.25);
  assert.equal(first.chunk.index,0);assert.equal(first.chunk.hasNext,true);
  const second=await galleryManifest(root,[],'particles.star',null,1);
  assert.equal(second.rows.length,4096);assert.equal(second.rows[0].index,4096);
  assert.equal(second.rows[0].rlnImageName,first.rows[0].rlnImageName);
  const lastIndex=Math.floor((count*1000-1)/4096),last=await galleryManifest(root,[],'particles.star',null,lastIndex);
  assert.equal(last.chunk.hasNext,false);assert.equal(last.chunk.total,count*1000);
  assert.equal(last.rows.at(-1).index,count*1000-1);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
