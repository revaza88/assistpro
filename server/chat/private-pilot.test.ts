import {test} from 'node:test';
import assert from 'node:assert/strict';
import {privateConsultant} from './private-pilot';
import {contentCatalog} from './content-work';
import {answerChat} from './service';
import {source} from './knowledge';

test('persistent AI pilot defaults off and refuses unapproved mode, public bind, missing staff or pool',()=>{
 assert.equal(privateConsultant(undefined,{}),undefined);
 for(const env of [{AI_PILOT_MODE:'real'},{AI_PILOT_MODE:'local',HOST:'0.0.0.0'},{AI_PILOT_MODE:'local',STAFF_PILOT_MODE:'disabled'}])assert.throws(()=>privateConsultant(undefined,env));
});
test('source catalog covers services FAQ industries and knowledge in all three languages with immutable hashes',()=>{
 const entries=contentCatalog();assert.equal(new Set(entries.map(e=>e.key+'|'+e.language)).size,entries.length);
 assert.equal(entries.filter(e=>e.kind==='knowledge').length,27);
 for(const language of ['ka','en','ru'])for(const kind of ['knowledge','service','faq','industry'])assert.ok(entries.some(e=>e.language===language&&e.kind===kind));
 for(const e of entries){assert.match(e.hash,/^[a-f0-9]{64}$/);assert.ok(e.href.startsWith('/')&&!e.href.startsWith('/api'));assert.ok(e.text.length>0);}
});
test('source resolution is within the response deadline and cannot replace a reviewed fact or link',async()=>{
 const input={language:'en' as const,message:'I need an audit',context:{selection:{industry:'retail' as const,services:[]},industryKnown:true}};
 await assert.rejects(answerChat(input,undefined,25,undefined,()=>new Promise(()=>{})),/CHAT_TIMEOUT/);
 await assert.rejects(answerChat(input,undefined,1500,undefined,async()=>({...source('audit','en'),href:'https://evil.invalid'})),/Unapproved source/);
 await assert.rejects(answerChat(input,undefined,1500,undefined,async()=>({...source('audit','en'),text:'Guaranteed free service'})),/Unapproved source/);
});
