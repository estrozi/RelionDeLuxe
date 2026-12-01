export function boxSizeFromOptics(rows){
 const sizes=rows.map(row=>Number(row.boxSize));
 if(!sizes.length||sizes.some(size=>!Number.isSafeInteger(size)||size<=0))throw Error('Particle optics do not provide a valid image box size.');
 if(sizes.some(size=>size!==sizes[0]))throw Error('Particle optics groups have different box sizes.');
 return sizes[0];
}
export function offsetReachGeometry(boxSize,range){
 if(!Number.isSafeInteger(boxSize)||boxSize<=0||!Number.isFinite(range)||range<0)return null;
 const outer=88,side=outer*2*range/boxSize;
 return {outer,side:Math.min(side,108),x:56-Math.min(side,108)/2,y:56-Math.min(side,108)/2,exceedsBox:side>outer};
}
