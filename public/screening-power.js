// Mean squared JPEG luminance, sampled at the same 64 × 64 display resolution
// for every preview. This is a screening aid, not a measurement of raw movies.
export function previewPower(rgba){
 if(!rgba.length||rgba.length%4)throw Error('Invalid preview pixels');
 let sum=0;
 for(let i=0;i<rgba.length;i+=4){
  const luminance=(.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2])/255;
  sum+=luminance*luminance;
 }
 return sum/(rgba.length/4);
}

export function screeningPowerSummary(values){
 let count=0,average=0,m2=0;
 for(const power of values)if(Number.isFinite(power)){
  count++;const delta=power-average;average+=delta/count;m2+=delta*(power-average);
 }
 return {count,average:count?average:null,stddev:count?Math.sqrt(Math.max(0,m2/count)):null};
}

export function screeningPowerClass(power,summary,redFactor,magentaFactor){
 if(!Number.isFinite(power)||!summary.count||!Number.isFinite(redFactor)||redFactor<0||!Number.isFinite(magentaFactor)||magentaFactor<0)return null;
 if(power<summary.average-redFactor*summary.stddev)return 'low';
 if(power>summary.average+magentaFactor*summary.stddev)return 'high';
 return null;
}
