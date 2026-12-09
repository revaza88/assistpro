import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inquiryEvent,eventHash,savedInquiryEvent,integrationMode,fixtureReceipt} from './contracts';
import {runPublicAgentAction,publicAgentCapabilities} from './agent-capabilities';
import {FixtureOutbox} from './outbox';
import type {Pool} from 'pg';
import type {Contact} from '../../src/shared/types';
import {source} from '../chat/knowledge';
import {buildCampaignLink,readCampaignAttribution,savedMarketingEvent,summarizeMarketingEvents,type Campaign} from './marketing-contract';
import {randomUUID} from 'node:crypto';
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

const campaigns:Campaign[]=[{mode:'fixture',id:'synthetic-winter',source:'assist-marketing-studio',medium:'social',destination:'/services/accounting',language:'ka',owner:'synthetic-editor',approval:'synthetic-approval',approvedOn:'2026-12-01',expiresOn:'2026-12-31'}];
const marketingPolicy={mode:'fixture' as const,analyticsConsent:true,intakeEnabled:true,onDate:'2026-12-09'};
const marketingStep=(name:'service_selected'|'calculator_used'|'consultation_started'|'draft_opened')=>({id:randomUUID(),time:'2026-12-09T10:00:00Z',name,language:'ka',campaignId:'synthetic-winter'});
test('campaign links preserve three languages and accept only approved routes and exact registry attribution',()=>{
 for(const language of ['ka','en','ru'] as const){
  const list=campaigns.map(c=>({...c,language})),link=buildCampaignLink(list,'synthetic-winter','2026-12-09');
  assert.ok(link.startsWith((language==='ka'?'':'/'+language)+'/services/accounting?'));
  assert.equal(readCampaignAttribution(link.split('?')[1],list,'2026-12-09'),'synthetic-winter');
  for(const suffix of ['&utm_campaign=other','&utm_content=synthetic@example.invalid','&utm_term=secret'])assert.equal(readCampaignAttribution(link.split('?')[1]+suffix,list,'2026-12-09'),null);
 }
 for(const destination of ['/staff/requests','https://outside.invalid','//outside.invalid','/contact?email=x'])assert.throws(()=>buildCampaignLink(campaigns.map(c=>({...c,destination})),'synthetic-winter','2026-12-09'));
 assert.throws(()=>buildCampaignLink(campaigns,'synthetic-winter','2027-01-01'),/CAMPAIGN_NOT_APPROVED/);
 assert.equal(readCampaignAttribution('utm_source=assist-marketing-studio&utm_medium=social&utm_campaign=unknown',campaigns,'2026-12-09'),null);
});
test('analytics defaults off, needs its own consent and never counts drafts as saved inquiries',()=>{
 const unreadable=new Proxy([],{get(){throw Error('must not read events');}});
 assert.equal(summarizeMarketingEvents(unreadable,[]).mode,'disabled');
 assert.equal(summarizeMarketingEvents(unreadable,[],{...marketingPolicy,analyticsConsent:false}).mode,'disabled');
 const report=summarizeMarketingEvents(['service_selected','calculator_used','consultation_started','draft_opened'].map(name=>marketingStep(name as Parameters<typeof marketingStep>[0])),campaigns,marketingPolicy);
 assert.equal(report.rows.reduce((n,r)=>n+r.count,0),4);assert.ok(!report.rows.some(r=>r.name==='inquiry_saved'));
 assert.equal(summarizeMarketingEvents([marketingStep('draft_opened')],campaigns,{...marketingPolicy,onDate:'2027-01-01'}).rows[0].count,1,'Expired links must not erase valid historical aggregate events');
 assert.throws(()=>summarizeMarketingEvents([],[],{...marketingPolicy,mode:'production'} as never));
});
test('saved conversion reuses durable outbox identity, deduplicates retry and distinguishes a new request',()=>{
 const proof=savedInquiryEvent({id:1,createdAt:new Date('2026-12-09T10:00:00Z'),industry:'retail',services:['bookkeeping']} as Contact);
 const first=savedMarketingEvent(proof,'ka','synthetic-winter');
 const next=savedMarketingEvent(savedInquiryEvent({id:2,createdAt:new Date(proof.time),industry:'retail',services:['bookkeeping']} as Contact),'ka','synthetic-winter');
 const report=summarizeMarketingEvents([first,structuredClone(first),next],campaigns,marketingPolicy);
 assert.equal(report.rows.length,1);assert.equal(report.rows[0].count,2);
 assert.doesNotMatch(JSON.stringify(report),/requestId|"saved":|eventId|retail|bookkeeping|10:00:00|@/);
 assert.throws(()=>summarizeMarketingEvents([first],campaigns,{...marketingPolicy,intakeEnabled:false}),/INTAKE_NOT_ACCEPTED/);
 assert.throws(()=>summarizeMarketingEvents([first,{...first,language:'en'}],campaigns,marketingPolicy),/MARKETING_EVENT_CONFLICT/);
 const duplicate=savedMarketingEvent({...proof,id:randomUUID()},'ka','synthetic-winter');
 assert.throws(()=>summarizeMarketingEvents([first,duplicate],campaigns,marketingPolicy),/DUPLICATE_SAVED_REQUEST_EVENT/);
});
test('marketing contract rejects personal payloads, fabricated saved proofs and arbitrary outbound fields',()=>{
 const draft=marketingStep('draft_opened');
 for(const extra of [{email:'synthetic@example.invalid'},{summary:'synthetic private draft'},{transcript:[]},{referrer:'https://outside.invalid'},{callbackUrl:'https://outside.invalid'},{requestId:1}])assert.throws(()=>summarizeMarketingEvents([{...draft,...extra}],campaigns,marketingPolicy));
 assert.throws(()=>summarizeMarketingEvents([{...draft,name:'inquiry_saved'}],campaigns,marketingPolicy));
 assert.throws(()=>summarizeMarketingEvents([{...draft,name:'contact_selected'}],campaigns,marketingPolicy));
 assert.throws(()=>summarizeMarketingEvents([{...draft,services:['inventory']}],campaigns,marketingPolicy),'Unapproved services cannot become catalog/analytics IDs');
 assert.throws(()=>buildCampaignLink(campaigns.map(c=>({...c,email:'synthetic@example.invalid'})),'synthetic-winter','2026-12-09'));
 assert.throws(()=>summarizeMarketingEvents([{...draft,time:'2026-12-10T10:00:00Z'}],campaigns,marketingPolicy),/FUTURE_MARKETING_EVENT/);
 assert.throws(()=>summarizeMarketingEvents(Array.from({length:1001},()=>draft),campaigns,marketingPolicy));
});
