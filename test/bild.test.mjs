import test from 'node:test';import assert from 'node:assert/strict';import {parseBild,angularDistributionFiles,addAngularDistribution,angularProjection} from '../public/bild.js';
import {suggestedDotRadius,angularPlotBounds} from '../public/angular-inset.js';
test('RELION BILD cylinders preserve coordinates, radii and per-cylinder RGB',()=>{const c=parseBild('.color 1 0 0\n.cylinder 1 2 3 4 5 6 0.2\n.color 0 0 1\n.cylinder 7 8 9 10 11 12 2\n');assert.deepEqual(c[0],{start:[1,2,3],end:[4,5,6],radius:0.2,color:[1,0,0]});assert.deepEqual(c[1].color,[0,0,1]);assert.throws(()=>parseBild('.cylinder 0 0 0 NaN 1 1 2'));assert.throws(()=>parseBild('.color 4 0 0'));assert.deepEqual(angularDistributionFiles('Refine3D/job019/run_it012_half1_class001.mrc'),['Refine3D/job019/run_it012_half1_class001_angdist.bild','Refine3D/job019/run_it012_class001_angdist.bild']);assert.deepEqual(angularDistributionFiles('Class3D/job020/run_class002.mrc'),['Class3D/job020/run_class002_angdist.bild']);assert.deepEqual(angularDistributionFiles('mask.mrc'),[]);});

test('large distributions are split into bounded draws without dropping cylinders',()=>{const batches=[],components=[];class Shape{constructor(){this.count=0;}addCylinder(){this.count++;}}const stage={addComponentFromObject(shape){batches.push(shape.count);const c={addRepresentation(){},setVisibility(v){this.visible=v;}};components.push(c);return c;}};const c={start:[0,0,0],end:[1,1,1],color:[1,0,0],radius:1};const object=addAngularDistribution(stage,{Shape},Array(2501).fill(c));assert.deepEqual(batches,[1000,1000,501]);object.setVisibility(false);assert(components.every(c=>c.visible===false));object.setVisibility(true);assert(components.every(c=>c.visible===true));});
test('2D projection maps cylinder directions to azimuth and elevation, averaging shared pixels',()=>{
 const cylinder=(end,color,start=[0,0,0])=>({start,end,color,radius:1});
 const {pixels,counts}=angularProjection([cylinder([1,0,0],[1,0,0]),cylinder([2,0,0],[0,0,1],[1,0,0]),cylinder([0,1,0],[0,1,0]),cylinder([0,0,1],[1,1,0]),cylinder([0,0,-1],[0,1,1]),cylinder([0,0,0],[1,1,1])],8,4);
 const pixel=(row,col)=>[...pixels.slice((row*8+col)*4,(row*8+col+1)*4)];
 assert.equal(counts[2*8+4],2);assert.deepEqual(pixel(2,4),[128,0,128,255]);
 assert.deepEqual(pixel(2,6),[0,255,0,255]);assert.deepEqual(pixel(0,4),[255,255,0,255]);
 assert.deepEqual(pixel(3,4),[0,255,255,255]);assert.deepEqual(pixel(1,1),[0,0,0,0]);
});
test('projection dot radius follows occupied angular sample spacing',()=>{
 const counts=new Uint32Array(360*180);
 for(let row=0;row<180;row+=10)for(let col=0;col<360;col+=10)counts[row*360+col]=1;
 assert.equal(suggestedDotRadius({columns:360,rows:180,counts}),5);
 counts.fill(1);assert.equal(suggestedDotRadius({columns:360,rows:180,counts}),1);
 counts.fill(0);assert.equal(suggestedDotRadius({columns:360,rows:180,counts}),24);
});
test('X, Y, Z pole views use cyclic right-handed axes while Z remains the default',()=>{
 const cylinder={start:[1,2,3],end:[2,2,3],radius:1,color:[1,0,0]};
 const cell=pole=>angularProjection([cylinder],8,4,pole).counts.findIndex(Boolean);
 assert.equal(cell(),2*8+4);assert.equal(cell('Z'),cell());
 assert.equal(cell('X'),0*8+4); // +X is the north pole.
 assert.equal(cell('Y'),2*8+6); // +X is 90° azimuth around Y.
 assert.throws(()=>angularProjection([cylinder],8,4,'Q'),/Unknown projection pole/);
});
test('2D plot fits sampled symmetry wedges with room for dots',()=>{
 const columns=360,rows=180,counts=new Uint32Array(columns*rows);
 for(let row=65;row<=85;row+=5)for(let col=90;col<=120;col+=5)counts[row*columns+col]=1;
 assert.deepEqual(angularPlotBounds({columns,rows,counts},2),{start:87,span:37,top:62,height:27});
 assert.deepEqual(angularPlotBounds({columns,rows,counts:new Uint32Array(columns*rows)},2),{start:0,span:360,top:0,height:180});
 counts.fill(1);assert.deepEqual(angularPlotBounds({columns,rows,counts},2),{start:0,span:360,top:0,height:180});
});
test('2D plot keeps samples near opposite azimuth edges together',()=>{
 const columns=360,rows=180,counts=new Uint32Array(columns*rows);
 for(const col of [355,0,5])counts[90*columns+col]=1;
 assert.deepEqual(angularPlotBounds({columns,rows,counts},2),{start:352,span:17,top:87,height:7});
});
