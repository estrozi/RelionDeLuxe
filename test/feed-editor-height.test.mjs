import test from 'node:test';
import assert from 'node:assert/strict';
import {draftEditorShare} from '../public/workspace-feed.js';

test('new feed editor fits its fields and fixed controls within the available split',()=>{
 assert.equal(draftEditorShare(300,180,280,800),.51);
 assert.equal(draftEditorShare(300,180,600,800),.9);
 assert.equal(draftEditorShare(300,180,0,800),.16);
 assert.equal(draftEditorShare(300,180,280,0),null);
});
