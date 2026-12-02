import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Pool} from 'pg';
import {migratePostgresTest} from './migrate-postgres-test.ts';
import {isolatedDatabaseUrl} from '../server/postgres-test-config.ts';
import {PostgresStorage} from '../server/postgres-storage.ts';
import {FixtureOutbox} from '../server/integrations/outbox.ts';
import {eventHash,inquiryEvent} from '../server/integrations/contracts.ts';
import {runPublicAgentAction} from '../server/integrations/agent-capabilities.ts';
import {PrivateConsultant} from '../server/chat/private-pilot.ts';

export async function integrationChecks({owner,runtime,ownerUrl,runtimeUrl,runtimeRole}){
 assert.match(runtimeRole,/^assist_test_[a-z0-9_]+$/);
 const url=(original,name)=>{const u=new URL(isolatedDatabaseUrl(original));u.pathname='/'+name;return isolatedDatabaseUrl(u.href);};
 const opsUrl=url(ownerUrl,'assist_test_operations'),srcUrl=url(ownerUrl,'assist_test_integration_source'),runUrl=url(runtimeUrl,'assist_test_integration_source');
 await owner.query('CREATE DATABASE assist_test_operations');await owner.query('CREATE DATABASE assist_test_integration_source');await migratePostgresTest(srcUrl);
 const receiver=new Pool({connectionString:opsUrl}),source=new Pool({connectionString:srcUrl}),client=new Pool({connectionString:runUrl});
 let externalCalls=0;
 try{
  const grounded=await runPublicAgentAction({name:'search-services',query:'ბუღალტერია',language:'ka'},new PrivateConsultant(runtime).resolve);assert.ok(grounded.items?.length);assert.ok(grounded.items.every(s=>s.version.includes('/')));
  await receiver.query('CREATE TABLE fixture_receipts(id uuid PRIMARY KEY,fingerprint text NOT NULL,accepted_at timestamptz NOT NULL DEFAULT clock_timestamp())');
  const adapter={id:'fixture-operations',async deliver(value,signal){assert.equal(signal.aborted,false);const e=inquiryEvent.parse(value),hash=eventHash(e);await receiver.query('INSERT INTO fixture_receipts(id,fingerprint) VALUES($1,$2) ON CONFLICT DO NOTHING',[e.id,hash]);const r=(await receiver.query('SELECT fingerprint,accepted_at FROM fixture_receipts WHERE id=$1',[e.id])).rows[0];if(r.fingerprint!==hash)throw Error('CONFLICT');return{mode:'fixture',eventId:e.id,eventHash:hash,externalId:'fixture:'+e.id,acceptedAt:r.accepted_at.toISOString()};}};
  // The actual website API already enqueued its saved requests in the same tx.
  const pending=(await owner.query('SELECT * FROM assist_intake.integration_outbox ORDER BY created_at')).rows;assert.equal(pending.length,2);
  const mainWorker=new FixtureOutbox(runtime,()=>true);assert.equal((await mainWorker.once(adapter)).kind,'delivered_fixture');assert.equal((await mainWorker.once(adapter)).kind,'delivered_fixture');assert.equal((await mainWorker.once(adapter)).kind,'empty');
  const primary=pending[0];assert.equal(primary.request_id,1);assert.equal((await receiver.query('SELECT count(*)::int n FROM fixture_receipts')).rows[0].n,2);
  await source.query(`GRANT USAGE ON SCHEMA assist_intake TO ${runtimeRole};GRANT SELECT ON assist_intake.contacts,assist_intake.integration_outbox TO ${runtimeRole};GRANT INSERT(payload,idempotency_key,payload_fingerprint,assignee,demo_estimate) ON assist_intake.contacts TO ${runtimeRole};GRANT INSERT(id,request_id,event_type,target,event,fingerprint) ON assist_intake.integration_outbox TO ${runtimeRole};GRANT UPDATE(state,attempts,next_attempt,lease,lease_until,receipt,failure) ON assist_intake.integration_outbox TO ${runtimeRole};GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA assist_intake TO ${runtimeRole};`);
  const data={firstName:'გამოგონილი',lastName:'პილოტი',email:'integration@example.invalid',message:'მიმდინარე აღრიცხვა',privacy:true,industry:'retail',services:['bookkeeping','tax-advice']};
  const store=new PostgresStorage(client,undefined,true),key=randomUUID();
  await source.query(`REVOKE INSERT(id,request_id,event_type,target,event,fingerprint) ON assist_intake.integration_outbox FROM ${runtimeRole}`);
  await assert.rejects(store.createContact(data,key),e=>e.code==='42501');assert.equal((await source.query('SELECT count(*)::int n FROM assist_intake.contacts')).rows[0].n,0,'failed enqueue rolls back inquiry');
  await source.query(`GRANT INSERT(id,request_id,event_type,target,event,fingerprint) ON assist_intake.integration_outbox TO ${runtimeRole}`);
  const saved=await store.createContact(data,key);assert.equal((await store.createContact(data,key)).id,saved.id);await assert.rejects(store.createContact({...data,message:'different'},key));
  assert.equal((await source.query('SELECT count(*)::int n FROM assist_intake.integration_outbox')).rows[0].n,1);
  const worker=new FixtureOutbox(client,()=>true),due=()=>source.query("UPDATE assist_intake.integration_outbox SET next_attempt=now()-interval '1 second' WHERE state='retry'");
  // Downstream commit succeeded, but its acknowledgement was lost.
  const lost={id:'fixture-operations',async deliver(e,s){await adapter.deliver(e,s);throw Error('lost ACK');}};
  assert.equal((await worker.once(lost)).kind,'retry_or_dead_letter');await due();
  const reopened=new Pool({connectionString:runUrl});try{assert.equal((await new FixtureOutbox(reopened,()=>true).once(adapter)).kind,'delivered_fixture');}finally{await reopened.end();}
  const event=(await source.query('SELECT * FROM assist_intake.integration_outbox')).rows[0];assert.equal((await receiver.query('SELECT count(*)::int n FROM fixture_receipts WHERE id=$1',[event.id])).rows[0].n,1);
  await assert.rejects(adapter.deliver({...event.event,data:{...event.event.data,industry:'other'}},new AbortController().signal));
  await store.createContact(data,randomUUID());const never={id:'fixture-operations',async deliver(){return new Promise(()=>{});}};
  assert.equal((await worker.once(never,10)).failure,'timeout');
  for(let n=0;n<4;n++){await due();await worker.once({id:'fixture-operations',async deliver(){throw Error('PRIVATE MESSAGE MUST NOT BE LOGGED');}});}
  assert.equal((await source.query("SELECT count(*)::int n FROM assist_intake.integration_outbox WHERE state='dead_letter' AND attempts=5")).rows[0].n,1);
  assert.equal((await worker.once(adapter)).kind,'empty');
  await store.createContact(data,randomUUID());assert.equal((await new FixtureOutbox(client).once(adapter)).kind,'disabled');
  const batch=await Promise.all([worker.once(adapter),new FixtureOutbox(client,()=>true).once(adapter)]);assert.equal(batch.filter(r=>r.kind==='delivered_fixture').length,1);assert.equal(batch.filter(r=>r.kind==='empty').length,1);
  await store.createContact(data,randomUUID());assert.equal((await worker.once({id:'fixture-operations',async deliver(){return {mode:'production'};}})).failure,'invalid_receipt');await due();
  assert.equal((await worker.once({id:'fixture-operations',async deliver(e,s){await source.query("UPDATE assist_intake.integration_outbox SET lease=$2 WHERE id=$1",[e.id,randomUUID()]);return adapter.deliver(e,s);}})).kind,'stale');
  await source.query("UPDATE assist_intake.integration_outbox SET lease_until=now()-interval '1 second' WHERE state='processing'");assert.equal((await worker.once(adapter)).kind,'delivered_fixture');
  for(const sql of ["UPDATE assist_intake.integration_outbox SET event='{}'","DELETE FROM assist_intake.integration_outbox"])await assert.rejects(client.query(sql));
  const raw=JSON.stringify((await source.query('SELECT * FROM assist_intake.integration_outbox')).rows);assert.ok(!raw.includes(data.email));assert.ok(!raw.includes(data.message));assert.ok(!raw.includes('PRIVATE MESSAGE'));
  const disabled=new PostgresStorage(client);const before=(await source.query('SELECT count(*)::int n FROM assist_intake.integration_outbox')).rows[0].n;await disabled.createContact(data,randomUUID());assert.equal((await source.query('SELECT count(*)::int n FROM assist_intake.integration_outbox')).rows[0].n,before);
  return{primaryRequestId:1,primaryEventId:primary.id,mainEvents:2,receiverDatabase:'assist_test_operations',receiverIsFixture:true,humanAcceptance:false,realOperationsConnection:false,externalCalls,atomicRollback:true,lostAcknowledgementReplayOnce:true,reopenedPool:true,consumerConflictRejected:true,concurrentWorkers:true,staleLeaseFenced:true,expiredLeaseRecovery:true,invalidReceiptRejected:true,deadLetterAfter5:true,killSwitch:true,noContactOrTranscriptInEvent:true};
 }finally{await Promise.all([receiver.end(),source.end(),client.end()]);}
}
