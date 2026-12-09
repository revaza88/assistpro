import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canQualify,clientStages} from './service';
test('intake qualification cannot skip, reopen or reverse client decisions',()=>{
 const allowed=new Set(['new:review','review:consultation','review:lost','consultation:proposal','consultation:lost','proposal:won','proposal:lost']);
 for(const from of Object.keys(clientStages) as (keyof typeof clientStages)[])
  for(const to of Object.keys(clientStages) as (keyof typeof clientStages)[])
   assert.equal(canQualify(from,to),allowed.has(from+':'+to),from+':'+to);
});
