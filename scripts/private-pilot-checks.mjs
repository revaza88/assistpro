import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Pool} from 'pg';
import {StaffAuth,hashPassword} from '../server/staff/auth.ts';
import {ContentDocuments} from '../server/chat/content-documents.ts';
import {ContentWork,contentCatalog} from '../server/chat/content-work.ts';
import {PilotLedger,fixtureReservation} from '../server/chat/pilot-ledger.ts';
import {PrivateConsultant} from '../server/chat/private-pilot.ts';
import {answerChat} from '../server/chat/service.ts';

export async function preparePrivatePilot({owner,runtime,url,users}) {
 const editor=users[2],reviewer=users[4],operator=users[0],content=new ContentWork(runtime),ledger=new PilotLedger(runtime),checks=[];
 const due=new Date(Date.now()+90*86400000).toISOString().slice(0,10),base=contentCatalog().find(e=>e.key==='knowledge.accounting'&&e.language==='ka');
 const draft=(entry=base)=>({id:randomUUID(),key:entry.key,language:entry.language,text:entry.text,reviewDue:due});
 const check=async(name,fn)=>{await fn();checks.push(name);};
 await check('Default-off; operator/caller role spoof denied; unpublished source cannot reach AI',async()=>{
  assert.equal((await ledger.policy()).enabled,false);
  await assert.rejects(ledger.reserve({id:randomUUID(),language:'ka'}),/AI_PILOT_DISABLED/);
  await assert.rejects(content.create(operator,draft()),e=>e.status===403);
  await assert.rejects(content.create({...operator,role:'supervisor'},draft()),e=>e.status===403);
  await assert.rejects(content.released('accounting','ka'),/CONTENT_NOT_APPROVED/);
 });
 await check('Immutable revisions, idempotent draft/approval, independent reviewer, no changed facts/expired approval',async()=>{
  const d=draft();await content.create(editor,d);await content.create(editor,d);
  assert.ok((await content.list('draft')).some(r=>r.id===d.id));
  await assert.rejects(content.create(editor,{...d,text:d.text+' X'}),e=>e.status===409);
  await assert.rejects(content.act(editor,d.id,'approve'),e=>e.status===403);
  const edited={...draft(),parent:d.id,text:d.text+' Unverified change'};await content.create(editor,edited);await assert.rejects(content.act(reviewer,edited.id,'approve'),e=>e.status===409);
  const expired={...draft(),reviewDue:'2020-01-01'};await content.create(editor,expired);await assert.rejects(content.act(reviewer,expired.id,'approve'),e=>e.status===409);
  await content.act(reviewer,d.id,'approve');await content.act(reviewer,d.id,'approve');
  assert.equal((await runtime.query("SELECT count(*)::int n FROM assist_intake.content_events WHERE revision=$1 AND action='approve'",[d.id])).rows[0].n,1);
  const result=await content.released('accounting','ka');assert.equal(result.text,base.text);assert.ok(result.version.includes(d.id));
 });
 // Explicit synthetic approval of unchanged existing public excerpts, never a
 // claimed human review or arbitrary text publication. All27 knowledge records.
 for(const entry of contentCatalog().filter(e=>e.kind==='knowledge'&&e!==base)){
  if(entry.key===base.key&&entry.language===base.language)continue;
  const d=draft(entry);await content.create(editor,d);await content.act(reviewer,d.id,'approve');
 }
 for(const entry of contentCatalog().filter(e=>e.kind!=='knowledge')){const d=draft(entry);await content.create(editor,d);await content.act(reviewer,d.id,'approve');}
 await check('Expired/revoked/disabled-reviewer content denied; replacement leaves immutable history',async()=>{
  const active=(await runtime.query("SELECT id FROM assist_intake.content_revisions WHERE content_key=$1 AND language='ka' AND state='approved'",[base.key])).rows[0];
  await owner.query("UPDATE assist_intake.content_revisions SET review_due='2020-01-01' WHERE id=$1",[active.id]);await assert.rejects(content.released('accounting','ka'),/CONTENT_NOT_APPROVED/);
  assert.ok((await content.list('renewal')).some(r=>r.id===active.id));
  const d=draft();await content.create(editor,d);await content.act(reviewer,d.id,'approve');
  await owner.query('UPDATE assist_intake.staff_users SET active=false WHERE id=$1',[reviewer.id]);await assert.rejects(content.released('accounting','ka'),/CONTENT_NOT_APPROVED/);await owner.query('UPDATE assist_intake.staff_users SET active=true WHERE id=$1',[reviewer.id]);
  await content.act(editor,d.id,'revoke');await assert.rejects(content.released('accounting','ka'),/CONTENT_NOT_APPROVED/);
  const replacement=draft();await content.create(editor,replacement);await content.act(reviewer,replacement.id,'approve');
 });
 await check('Document evidence is immutable, separately reviewed, idempotent and never implicitly published to AI',async()=>{
  const docs=new ContentDocuments(runtime),d={id:randomUUID(),language:'ka',title:'Synthetic public evidence',text:'სატესტო დოკუმენტი. მომსახურების ფარგლები თანხმდება ინდივიდუალურად.',sourceUrl:'https://assist.ge/services/accounting',reviewDue:due};
  await assert.rejects(docs.create(operator,d),e=>e.status===403);await assert.rejects(docs.create({...operator,role:'supervisor'},d),e=>e.status===403);
  const before=await content.released('accounting','ka');await docs.create(editor,d);await docs.create(editor,d);await assert.rejects(docs.create(editor,{...d,text:'Changed'}),e=>e.status===409);
  await assert.rejects(docs.act(editor,d.id,'approve'),e=>e.status===403);await docs.act(reviewer,d.id,'approve');await docs.act(reviewer,d.id,'approve');assert.deepEqual(await content.released('accounting','ka'),before);
  assert.equal((await runtime.query("SELECT count(*)::int n FROM assist_intake.content_document_events WHERE document=$1",[d.id])).rows[0].n,2);
  await owner.query("UPDATE assist_intake.content_documents SET review_due='2020-01-01' WHERE id=$1",[d.id]);await assert.rejects(docs.act(reviewer,d.id,'approve'),e=>e.status===409);await owner.query('UPDATE assist_intake.content_documents SET review_due=$2 WHERE id=$1',[d.id,due]);
  await docs.act(editor,d.id,'revoke');await docs.act(editor,d.id,'revoke');assert.equal((await runtime.query('SELECT reviewer FROM assist_intake.content_documents WHERE id=$1',[d.id])).rows[0].reviewer,reviewer.id);assert.equal((await runtime.query("SELECT count(*)::int n FROM assist_intake.content_document_events WHERE document=$1 AND action='revoke'",[d.id])).rows[0].n,1);await assert.rejects(docs.act(reviewer,d.id,'approve'),e=>e.status===409);
  const expired={...d,id:randomUUID(),reviewDue:'2020-01-01',parent:d.id};await docs.create(editor,expired);await assert.rejects(docs.act(reviewer,expired.id,'approve'),e=>e.status===409);
  for(const sql of ["UPDATE assist_intake.content_documents SET text='changed'","DELETE FROM assist_intake.content_documents","DELETE FROM assist_intake.content_document_events"])await assert.rejects(runtime.query(sql));
 });
 await check('A password replaced during verification cannot mint a session from the old credentials',async()=>{
  const previous=(await owner.query('SELECT password_hash FROM assist_intake.staff_users WHERE id=$1',[operator.id])).rows[0].password_hash;
  const next=await hashPassword(randomUUID()+randomUUID()),before=(await owner.query('SELECT count(*)::int n FROM assist_intake.staff_sessions')).rows[0].n;let replaced=false;
  const race=new Proxy(runtime,{get(target,key){if(key==='query')return async(...args)=>{const result=await target.query(...args);if(!replaced&&typeof args[0]==='string'&&args[0].startsWith('SELECT * FROM assist_intake.staff_users WHERE email=')){await owner.query('UPDATE assist_intake.staff_users SET password_hash=$2 WHERE id=$1',[operator.id,next]);replaced=true;}return result;};const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;}});
  try{assert.equal(await new StaffAuth(race).login(operator.email,operator.password),null);assert.equal(replaced,true);assert.equal((await owner.query('SELECT count(*)::int n FROM assist_intake.staff_sessions')).rows[0].n,before);}finally{await owner.query('UPDATE assist_intake.staff_users SET password_hash=$2 WHERE id=$1',[operator.id,previous]);}
 });
 const policy={enabled:true,model:'fixture-v1',dailyMicros:fixtureReservation,monthlyMicros:100000,maxCalls:100};
 await ledger.configure(editor,policy);
 const separate=new Pool({connectionString:url,connectionTimeoutMillis:1500}),other=new PilotLedger(separate);
 try{
  await check('Two independent DB clients race: one reservation fits; identical ID/settlement is once; changed usage conflicts',async()=>{
   const ids=[randomUUID(),randomUUID()],rs=await Promise.allSettled([ledger.reserve({id:ids[0],language:'ka'}),other.reserve({id:ids[1],language:'ka'})]);assert.equal(rs.filter(r=>r.status==='fulfilled').length,1);
   assert.ok(rs.some(r=>r.status==='rejected'&&/AI_BUDGET_LIMIT/.test(String(r.reason))));const winner=rs.find(r=>r.status==='fulfilled').value;
   assert.equal((await other.reserve({id:winner.id,language:'ka'})).replayed,true);
   await Promise.all([ledger.settle(winner.id,{input:10,output:20}),other.settle(winner.id,{input:10,output:20})]);
   await assert.rejects(other.settle(winner.id,{input:11,output:20}),/AI_USAGE_CONFLICT/);
   const day=(await ledger.summary()).periods.find(p=>p.kind==='day');assert.equal(Number(day.spent_micros),50);assert.equal(Number(day.reserved_micros),0);assert.equal(day.attempts,1);
   const reopened=new PilotLedger(separate);assert.equal(Number((await reopened.summary()).periods.find(p=>p.kind==='day').spent_micros),50);
  });
  await check('Independent daily/monthly cap, kill switch and conservative failure settlement survive reopen',async()=>{
   await assert.rejects(other.reserve({id:randomUUID(),language:'en'}),/AI_BUDGET_LIMIT/);
   await ledger.configure(editor,{...policy,dailyMicros:100000,monthlyMicros:fixtureReservation});await assert.rejects(other.reserve({id:randomUUID(),language:'en'}),/AI_BUDGET_LIMIT/);
   await ledger.configure(editor,{...policy,dailyMicros:100000,monthlyMicros:100000});
   const pending=await ledger.reserve({id:randomUUID(),language:'en'});await assert.rejects(ledger.settle(pending.id,{input:513,output:0}),/AI_USAGE_INVALID/);
   await ledger.configure(editor,{...policy,enabled:false,dailyMicros:100000,monthlyMicros:100000});await assert.rejects(other.reserve({id:randomUUID(),language:'en'}),/AI_PILOT_DISABLED/);
   await other.settle(pending.id,null);assert.equal((await runtime.query('SELECT actual_micros,status FROM assist_intake.ai_runs WHERE id=$1',[pending.id])).rows[0].actual_micros,fixtureReservation);
  });
  await check('Crash reservation remains held, older-than5min recovery consumes same reservation without new call',async()=>{
   await ledger.configure(editor,{...policy,dailyMicros:1000000,monthlyMicros:1000000});const run=await ledger.reserve({id:randomUUID(),language:'ru'});
   const before=(await runtime.query('SELECT count(*)::int n FROM assist_intake.ai_runs')).rows[0].n;
   assert.ok((await new PilotLedger(separate).summary()).periods.some(p=>Number(p.reserved_micros)===fixtureReservation));
   await owner.query("UPDATE assist_intake.ai_runs SET created_at=now()-interval '6 minutes' WHERE id=$1",[run.id]);
   assert.equal(await other.reconcile(editor),1);assert.equal(await other.reconcile(editor),0);
   assert.equal((await runtime.query('SELECT count(*)::int n FROM assist_intake.ai_runs')).rows[0].n,before);
  });
  await check('Abort/deadline with local delayed adapter retains charged reservation; two approved adapters source-bound',async()=>{
   const input={language:'ka',message:'მაღაზიის მიმდინარე ბუღალტერია',context:{selection:{industry:'retail',services:[]},industryKnown:true}};
   const slow=new PrivateConsultant(runtime,150);await assert.rejects(answerChat(input,slow.provider,30,undefined,slow.resolve),/CHAT_TIMEOUT/);
   for(let i=0;i<40;i++){if(!(await runtime.query("SELECT 1 FROM assist_intake.ai_runs WHERE status='reserved'")).rowCount)break;await new Promise(r=>setTimeout(r,25));}
   assert.equal((await runtime.query("SELECT count(*)::int n FROM assist_intake.ai_runs WHERE status='reserved'")).rows[0].n,0);
   const pilot=new PrivateConsultant(runtime);for(const model of ['fixture-v1','fixture-v2']){await ledger.configure(editor,{...policy,model,dailyMicros:1000000,monthlyMicros:1000000});const reply=await answerChat(input,pilot.provider,1500,undefined,pilot.resolve);assert.equal(reply.text,base.text);assert.ok(reply.sources[0].version.includes('/'));}
   await assert.rejects(ledger.configure(editor,{...policy,model:'real-model'}));
  });
  await check('Runtime cannot rewrite content/history/identity or run attribution; ledger contains no transcript/contact',async()=>{
   for(const sql of ["UPDATE assist_intake.content_revisions SET text='changed'","DELETE FROM assist_intake.content_events","UPDATE assist_intake.ai_runs SET model='fixture-v1'","DELETE FROM assist_intake.ai_runs"])await assert.rejects(runtime.query(sql));
   const raw=JSON.stringify((await runtime.query('SELECT * FROM assist_intake.ai_runs')).rows);assert.ok(!raw.includes(base.text));assert.ok(!raw.includes('მაღაზიის'));assert.ok(!raw.includes('@'));
  });
 }finally{await separate.end();}
 await ledger.configure(editor,{...policy,model:'fixture-v1',dailyMicros:10_000_000,monthlyMicros:50_000_000});
 return {checks,sourceRecords:27,catalogRecords:contentCatalog().length,sourceCategories:['knowledge','service','faq','industry'],languages:['ka','en','ru'],ledger:await ledger.summary(),actualExternalCostUsd:0,costUnit:'synthetic micro-USD',realModel:false,humanApproval:false};
}
