import assert from 'node:assert/strict';
export function assertNativeSchema(schema,fixture){
 assert.deepEqual(schema.map(s=>s.id),fixture.map(s=>s.id),'native job types match the supported mode');
 for(const job of schema){
  assert(job.options.length>0,'job has options');
  assert.equal(new Set(job.options.map(f=>f.key)).size,job.options.length,'option keys are unique');
  for(const field of job.options){assert.equal(typeof field.key,'string');assert(field.key);assert.equal(typeof field.default,'string');assert.equal(typeof field.label,'string');assert(Number.isInteger(field.type));}
 }
}
