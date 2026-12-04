import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inquiryEvent,eventHash,savedInquiryEvent,integrationMode,fixtureReceipt} from './contracts';
import {runPublicAgentAction,publicAgentCapabilities} from './agent-capabilities';
import {FixtureOutbox} from './outbox';
import type {Pool} from 'pg';
import type {Contact} from '../../src/shared/types';
import {source} from '../chat/knowledge';
test('integration defaults off and rejects unapproved real/public modes',()=>{
 assert.equal(integrationMode({}),'disabled');for(const mode of ['real','webhook','fixture'])assert.throws(()=>integrationMode({INTEGRATION_MODE:mode}));
});
test('handoff event only carries saved ID and selected context, never contact or transcript',()=>{
 const e=savedInquiryEvent({id:1,createdAt:new Date(),industry:'retail',services:['bookkeeping','tax-advice'],email:'fake@example.invalid',message:'private synthetic text'} as Contact);
 assert.ok(!JSON.stringify(e).includes('@'));assert.ok(!JSON.stringify(e).includes('private synthetic text'));
 assert.deepEqual(Object.keys(e.data),['requestId','revision','industry','services']);
 assert.equal(inquiryEvent.safeParse({...e,subject:'inquiries/2'}).success,false);
 assert.equal(inquiryEvent.safeParse({...e,data:{...e.data,email:'x'}}).success,false);
 assert.equal(eventHash({...e}),eventHash(JSON.parse(JSON.stringify(e))));
 assert.notEqual(eventHash(e),eventHash({...e,data:{...e.data,industry:'other'}}));
});
test('public agent reuses pure tools; cannot read office data, submit or impersonate consent',async()=>{
 assert.equal(publicAgentCapabilities.length,4);
 for(const name of ['office-overview','send-email','submit-tax','execute-sql','approve-payment'])await assert.rejects(runPublicAgentAction({name}));
 const draft=await runPublicAgentAction({name:'consultation-draft',selection:{industry:'retail',services:['bookkeeping']},summary:'მიმდინარე აღრიცხვა მჭირდება'});
 assert.equal('sent' in draft&&draft.sent,false);assert.equal('requiresUserReview' in draft&&draft.requiresUserReview,true);
 await assert.rejects(runPublicAgentAction({name:'consultation-draft',selection:{industry:'retail',services:[]},summary:'x',consent:true}));
});
test('disabled dispatch never touches storage or adapter',async()=>{
 let calls=0;const worker=new FixtureOutbox({query(){calls++;throw Error('must not run');}} as unknown as Pool);
 assert.equal((await worker.once({id:'fixture-operations',async deliver(){calls++;}})).kind,'disabled');assert.equal(calls,0);
});
test('a real-system receipt cannot be mistaken for fixture acceptance',()=>{
 assert.equal(fixtureReceipt.safeParse({mode:'production',eventId:'x'}).success,false);
});
test('worker rejects remote or live pools before a query or delivery',async()=>{
 let touched=false;const pool={options:{connectionString:'postgres://fake:fake@remote.invalid/live'},query(){touched=true;}} as unknown as Pool;
 await assert.rejects(new FixtureOutbox(pool,()=>true).once({id:'fixture-operations',async deliver(){touched=true;}}));assert.equal(touched,false);
});
test('agent search cannot bypass source approval or publish expired/changed links',async()=>{
 const call={name:'search-services',query:'ბუღალტერია',language:'ka'};
 await assert.rejects(runPublicAgentAction(call),/CONTENT_APPROVAL_REQUIRED/);
 for(const resolve of [async()=>{throw Error('EXPIRED');},async id=>({...source(id,'ka'),href:'https://evil.invalid'})]){
  const result=await runPublicAgentAction(call,resolve);assert.ok('items' in result&&result.items.length===0);
 }
 const result=await runPublicAgentAction(call,async(id,language)=>source(id,language));assert.ok('items' in result&&result.items.length>0);
});
test('agent approved-source lookup also has a bounded deadline',async()=>{
 await assert.rejects(runPublicAgentAction({name:'search-services',query:'audit',language:'en'},()=>new Promise(()=>{}),10),/TOOL_TIMEOUT/);
});
