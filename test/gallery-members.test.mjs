import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {galleryManifest,classSourcesSnapshot} from '../lib/gallery.mjs';
test('class members follow optimiser data, filter class and retain optics and orientation',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'members-'));
 try{
  await fs.writeFile(path.join(root,'run_optimiser.star'),'data_optimiser_general\n_rlnModelStarFile model.star\n_rlnExperimentalDataStarFile data.star\n');
  await fs.writeFile(path.join(root,'model.star'),'data_model_classes\nloop_\n_rlnReferenceImage\n_rlnClassDistribution\n1@classes.mrcs 0.25\n2@classes.mrcs 0.75\n');
  await fs.writeFile(path.join(root,'data.star'),'data_optics\nloop_\n_rlnOpticsGroup\n_rlnImagePixelSize\n1 1.25\ndata_particles\nloop_\n_rlnImageName\n_rlnClassNumber\n_rlnOpticsGroup\n_rlnAnglePsi\n1@particles.mrcs 2 1 30\n2@particles.mrcs 1 1 10\n3@particles.mrcs 2 1 20\n');
  const classes=await galleryManifest(root,[],'run_optimiser.star');assert.equal(classes.memberSource,'run_optimiser.star');assert.equal(classes.rows.length,2);
  const members=await galleryManifest(root,[],'run_optimiser.star',2);
  assert.deepEqual(members.rows.map(r=>r.rlnImageName),['1@particles.mrcs','3@particles.mrcs']);
  assert.equal(members.rows[0].pixelSize,1.25);assert.equal(members.rows[0].rlnAnglePsi,'30');assert.equal(members.memberSource,null);
  assert.equal((await galleryManifest(root,[],'run_optimiser.star',3)).rows.length,0);
  await assert.rejects(galleryManifest(root,[],'run_optimiser.star',0),/Invalid class/);
  assert.equal((await galleryManifest(root,[],'model.star')).memberSource,null);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});

test('class sources group particle coordinates by micrograph',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'sources-'));
 try{
  await fs.writeFile(path.join(root,'run_optimiser.star'),'data_optimiser_general\n_rlnModelStarFile model.star\n_rlnExperimentalDataStarFile data.star\n');
  await fs.writeFile(path.join(root,'model.star'),'data_model_general\n_rlnParticleDiameter 180\ndata_model_classes\nloop_\n_rlnReferenceImage\n1@classes.mrcs\n');
  await fs.writeFile(path.join(root,'data.star'),'data_optics\nloop_\n_rlnOpticsGroup\n_rlnMicrographOriginalPixelSize\n1 1.4\ndata_particles\nloop_\n_rlnImageName\n_rlnClassNumber\n_rlnOpticsGroup\n_rlnMicrographName\n_rlnCoordinateX\n_rlnCoordinateY\n1@particles.mrcs 1 1 m1.mrc 12 23\n2@particles.mrcs 1 1 m1.mrc 34 45\n3@particles.mrcs 2 1 m2.mrc 56 67\n');
  const snapshot=await classSourcesSnapshot(root,[],'run_optimiser.star',1);
  assert.equal(snapshot.writable,false);assert.equal(snapshot.values.diameter,'180');
  assert.deepEqual(snapshot.mics.map(m=>[m.file,m.pixel,m.points]),[['m1.mrc',1.4,[{x:12,y:23},{x:34,y:45}]]]);
  await fs.writeFile(path.join(root,'run_optimiser.star'),'data_optimiser_general\n_rlnModelStarFile model.star\n_rlnExperimentalDataStarFile data.star\n_rlnParticleDiameter 222\n');
  assert.equal((await classSourcesSnapshot(root,[],'run_optimiser.star',1)).values.diameter,'222');
  const original=await fs.readFile(path.join(root,'data.star'),'utf8');
  await fs.writeFile(path.join(root,'data.star'),original.replace('_rlnMicrographOriginalPixelSize','_rlnImagePixelSize').replace('1 1.4','1 0.8'));
  const header=Buffer.alloc(1024);header.writeInt32LE(100,28);header.writeFloatLE(250,40);
  await fs.writeFile(path.join(root,'m1.mrc'),header);
  const fromHeader=await classSourcesSnapshot(root,[],'run_optimiser.star',1);
  assert.equal(fromHeader.mics[0].pixel,2.5);
  assert.equal(fromHeader.mics[0].pixelApproximate,false);
  await fs.rm(path.join(root,'m1.mrc'));
  const estimated=await classSourcesSnapshot(root,[],'run_optimiser.star',1);
  assert.equal(estimated.mics[0].pixel,0.8);
  assert.equal(estimated.mics[0].pixelApproximate,true);
  await assert.rejects(classSourcesSnapshot(root,[],'run_optimiser.star',0),/Invalid class/);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
