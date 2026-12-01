import test from 'node:test';
import assert from 'node:assert/strict';
import {allowedRequestHost,sameRequestOrigin} from '../lib/http-host.mjs';

test('SSH forwarded localhost hosts accept the browser port with exact hostnames',()=>{
 for(const host of ['localhost:4310','127.0.0.1:4310','localhost:3000','127.0.0.1:65535']){
  assert.equal(allowedRequestHost(host,'127.0.0.1','127.0.0.1',3000),true);
  assert.equal(sameRequestOrigin('http://'+host,host),true);
  assert.equal(sameRequestOrigin('http://attacker.example',host),false);
  assert.equal(allowedRequestHost(host,'127.0.0.1','192.168.1.8',3000),true);
  assert.equal(allowedRequestHost(host,'192.168.1.7','192.168.1.8',3000),false);
 }
 assert.equal(allowedRequestHost('192.168.1.7:3000','192.168.1.7','192.168.1.8',3000),true);
 for(const host of ['localhost:0','localhost:65536','localhost:4310.evil.test','127.0.0.1.evil.test:4310','evil.test:4310','localhost:4310@evil.test']){
  assert.equal(allowedRequestHost(host,'127.0.0.1','127.0.0.1',3000),false);
 }
 assert.equal(sameRequestOrigin('http://localhost:9999','localhost:4310'),false);
 assert.equal(sameRequestOrigin('https://localhost:4310','localhost:4310'),false);
 assert.equal(sameRequestOrigin(undefined,'localhost:4310'),true);
});
