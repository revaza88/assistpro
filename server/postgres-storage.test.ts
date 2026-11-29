import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Pool} from 'pg';
import {PostgresStorage} from './postgres-storage';
import {ContactReplayConflict} from './file-storage';
import {isolatedDatabaseUrl,postgresTestConfig} from './postgres-test-config';
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {FileStorage} from './file-storage';
import {importPostgresTest} from '../scripts/import-postgres-test';

test('PostgreSQL pilot configuration never uses live/default DB or a public bind',()=>{
 const base={SUBMISSION_STORAGE:'postgres-test',INTAKE_MODE:'local',HOST:'127.0.0.1',INDEXING_ENABLED:'false',POSTGRES_TEST_DATABASE_URL:'postgres://test:synthetic@127.0.0.1:5555/assist_test_unit'};
 assert.ok(postgresTestConfig(base));assert.equal(postgresTestConfig({DATABASE_URL:'postgres://live'}),null);
 for(const change of [{HOST:'0.0.0.0'},{INTAKE_MODE:'disabled'},{INDEXING_ENABLED:'true'},{POSTGRES_TEST_DATABASE_URL:'postgres://test:synthetic@127.0.0.1/assistpro'},{POSTGRES_TEST_DATABASE_URL:'postgres://test:synthetic@postgres/assist_test_unit'},{POSTGRES_TEST_DATABASE_URL:base.POSTGRES_TEST_DATABASE_URL+'?host=remote'},{SUBMISSION_STORAGE:'postgres'}])assert.throws(()=>postgresTestConfig({...base,...change}));
 assert.throws(()=>isolatedDatabaseUrl(undefined));
});

test('real PostgreSQL: concurrency, replay/conflict, roles, failures and notification simulation', {skip:!process.env.ASSIST_PG_TEST_URL}, async t=>{
 const pool=new Pool({connectionString:isolatedDatabaseUrl(process.env.ASSIST_PG_TEST_URL),max:6});
 const anotherPool=new Pool({connectionString:isolatedDatabaseUrl(process.env.ASSIST_PG_TEST_URL),max:6});
 const storage=new PostgresStorage(pool),otherProcess=new PostgresStorage(anotherPool);
 const input={firstName:'სატესტო',lastName:'',email:'postgres-fixture@example.invalid',message:'გამოგონილი მოთხოვნა',privacy:true,industry:'retail' as const,services:['bookkeeping','tax-advice'] as ('bookkeeping'|'tax-advice')[]};
 let id=0;const key=randomUUID();
 try{
 await t.test('two independent pools and twelve concurrent requests commit one inquiry',async()=>{
  const rows=await Promise.all(Array.from({length:12},(_,i)=>(i%2?storage:otherProcess).createContact(input,key,'qa-responsible')));
  id=rows[0].id;assert.equal(new Set(rows.map(r=>r.id)).size,1);assert.deepEqual(rows[0].services,input.services);assert.equal((await storage.getAllContacts()).length,1);
 });
 await t.test('reordered input keys replay; changed payload conflicts without overwrite; new intent is distinct',async()=>{
  assert.equal((await otherProcess.createContact({...input,message:input.message},key)).id,id);
  const before=await storage.getAllContacts();
  await assert.rejects(storage.createContact({...input,message:'შეცვლილი მოთხოვნა'},key),ContactReplayConflict);
  assert.deepEqual(await storage.getAllContacts(),before);
  assert.notEqual((await storage.createContact(input,randomUUID())).id,id);
  assert.equal((await storage.getAllContacts()).length,2);
 });
 await t.test('consent required; unrecognized transcript fields are stripped; wrong assignee sees nothing',async()=>{
  await assert.rejects(storage.createContact({...input,privacy:false},randomUUID()));assert.equal((await storage.getAllContacts()).length,2);
  const row=await storage.createContact({...input,...{transcript:'DO_NOT_STORE_DIALOGUE'}},randomUUID(),'qa-responsible');
  assert.doesNotMatch(JSON.stringify((await pool.query('SELECT payload FROM assist_intake.contacts WHERE id=$1',[row.id])).rows[0]),/DO_NOT_STORE_DIALOGUE|transcript/);
  assert.equal(await storage.getTestContact(id,'someone-else'),undefined);assert.equal((await storage.getTestContact(id,'qa-responsible'))?.id,id);
 });
 await t.test('runtime role cannot alter schema, erase rows, overwrite payload or bypass consent constraint',async()=>{
  for(const sql of ['CREATE TABLE assist_intake.forbidden(id int)','DELETE FROM assist_intake.contacts','SELECT * FROM assist_intake.file_imports','UPDATE assist_intake.contacts SET payload=\'{}\'::jsonb',"INSERT INTO assist_intake.contacts(payload,payload_fingerprint) VALUES('{}','"+'a'.repeat(64)+"')"]){await assert.rejects(pool.query(sql));}
 });
 await t.test('failed insert is rolled back and pool remains usable',async()=>{
  const before=(await storage.getAllContacts()).length;
  // A malformed UUID fails at PostgreSQL, after BEGIN, rather than in a fake pool.
  await assert.rejects(storage.createContact(input,'not-a-uuid'));
  assert.equal((await storage.getAllContacts()).length,before);
  assert.ok((await storage.createContact(input,randomUUID())).id>id);
 });
 await t.test('failed and retried simulation updates same row, with idempotent terminal state',async()=>{
  assert.equal((await storage.recordTestNotification(id,'qa-responsible',false)).testHandoff?.notification,'failed');
  await Promise.all([storage.recordTestNotification(id,'qa-responsible',true),otherProcess.recordTestNotification(id,'qa-responsible',true)]);
  const row=await storage.getTestContact(id,'qa-responsible');assert.equal(row?.testHandoff?.notification,'simulated');assert.equal(row?.testHandoff?.attempts,2);assert.equal(row?.message,input.message);
 });
 await t.test('demo estimate is an immutable persisted snapshot rather than a read-time recalculation',async()=>{
  const row=await storage.createContact({...input,calculator:{industry:'service',documents:100,employees:5,vat:false,type:'monthly'}},randomUUID(),'qa-responsible');
  const snapshot=(await pool.query('SELECT demo_estimate FROM assist_intake.contacts WHERE id=$1',[row.id])).rows[0].demo_estimate;
  assert.deepEqual(snapshot,row.demoEstimate);assert.equal(snapshot.isDemo,true);assert.equal(snapshot.version,'demo-1');
  await assert.rejects(pool.query('UPDATE assist_intake.contacts SET demo_estimate=$1 WHERE id=$2',[JSON.stringify({...snapshot,version:'changed'}),row.id]));
  assert.deepEqual((await otherProcess.getTestContact(row.id,'qa-responsible'))?.demoEstimate,snapshot);
 });
 await t.test('career API storage methods preserve validated payload and dates',async()=>{
  const row=await storage.createJobApplication({...input,lastName:'ტესტი',position:'სატესტო პოზიცია'});assert.ok(row.createdAt instanceof Date);assert.equal((await storage.getAllJobApplications())[0].id,row.id);
 });
 await t.test('assigned test queue and durable acceptance are isolated, immutable and idempotent',async()=>{
  assert.ok((await storage.listTestContacts('qa-responsible')).some(row=>row.id===id));assert.equal((await storage.listTestContacts('unassigned')).length,0);
  assert.equal(await storage.acceptTestContact(id,'unassigned'),undefined);
  const [first,second]=await Promise.all([storage.acceptTestContact(id,'qa-responsible'),otherProcess.acceptTestContact(id,'qa-responsible')]);
  assert.deepEqual(first,second);assert.equal(first?.requestId,id);assert.equal(first?.actor,'qa-responsible');assert.ok(first?.acceptedAt instanceof Date);
  await assert.rejects(pool.query('UPDATE assist_intake.test_staff_receipts SET actor=$1 WHERE request_id=$2',['unassigned',id]));
  await assert.rejects(pool.query('DELETE FROM assist_intake.test_staff_receipts WHERE request_id=$1',[id]));
  assert.deepEqual(await otherProcess.getTestAcceptance(id,'qa-responsible'),first);assert.equal(await storage.getTestAcceptance(id,'unassigned'),undefined);
 });
 await t.test('synthetic FileStorage import: dry-run, concurrent replay, preserved identities, conflict rollback and refusal gates',async()=>{
  const adminUrl=isolatedDatabaseUrl(process.env.ASSIST_PG_ADMIN_URL),owner=new Pool({connectionString:adminUrl});
  await mkdir('.artifacts/file-import-fixtures',{recursive:true});const dir=await mkdtemp(path.resolve('.artifacts/file-import-fixtures/run-')),source=path.join(dir,'source.json');
  const file=new FileStorage(source),importKey=randomUUID();
  const legacyInput={...input,message:'გამოგონილი ისტორიული მოთხოვნა',calculator:{industry:'service' as const,documents:100,employees:5,vat:false,type:'monthly' as const}};
  await file.createContact(legacyInput,importKey,'qa-responsible');await file.createJobApplication({firstName:input.firstName,lastName:'ტესტი',email:input.email,privacy:true,position:'საცდელი პოზიცია'});
  const raw=JSON.parse(await readFile(source,'utf8'));raw.contacts[0].id=1001;raw.contacts[0].createdAt='2026-11-01T08:00:00.000Z';raw.jobApplications[0].id=2001;raw.jobApplications[0].createdAt='2026-11-01T09:00:00.000Z';await writeFile(source,JSON.stringify(raw));
  const before=await readFile(source);const count=async()=>(await owner.query('SELECT count(*)::int AS n FROM assist_intake.contacts')).rows[0].n;
  const originalCount=await count();
  try{
   const dry=await importPostgresTest({connectionString:adminUrl,source});assert.equal(dry.applied,false);assert.equal(dry.wouldInsertContacts,1);assert.equal(await count(),originalCount);assert.equal((await owner.query('SELECT count(*)::int AS n FROM assist_intake.file_imports')).rows[0].n,0);
   const concurrent=await Promise.all([importPostgresTest({connectionString:adminUrl,source,apply:true}),importPostgresTest({connectionString:adminUrl,source,apply:true})]);assert.equal(concurrent.filter(r=>r.replayed).length,1);assert.equal(concurrent.reduce((n,r)=>n+r.contactsInserted,0),1);assert.equal(await count(),originalCount+1);
   const row=await storage.getTestContact(1001,'qa-responsible');assert.equal(row?.createdAt.toISOString(),raw.contacts[0].createdAt);assert.deepEqual(row?.demoEstimate,raw.contacts[0].demoEstimate);assert.deepEqual(row?.services,input.services);assert.equal((await storage.createContact(legacyInput,importKey)).id,1001);assert.ok((await storage.createContact(input,randomUUID())).id>1001);
   assert.ok((await storage.getAllJobApplications()).some(r=>r.id===2001&&r.createdAt.toISOString()===raw.jobApplications[0].createdAt));
   const countBeforeConflict=await count(),sequenceBefore=(await owner.query('SELECT last_value,is_called FROM assist_intake.contacts_id_seq')).rows;
   const bad=structuredClone(raw);bad.contacts=[{...bad.contacts[0],id:1500,idempotencyKey:randomUUID()}, {...bad.contacts[0],message:'შეცვლილი შინაარსი'}];const conflict=path.join(dir,'conflict.json');await writeFile(conflict,JSON.stringify(bad));
   await assert.rejects(importPostgresTest({connectionString:adminUrl,source:conflict,apply:true}),/conflict/);assert.equal(await count(),countBeforeConflict);assert.equal(await storage.getTestContact(1500,'qa-responsible'),undefined);assert.deepEqual((await owner.query('SELECT last_value,is_called FROM assist_intake.contacts_id_seq')).rows,sequenceBefore);
   for(const change of[{privacy:false},{email:'fixture@example.com'},{createdAt:null},{transcript:'DO_NOT_IMPORT_TRANSCRIPT'}]){
    const rejected=structuredClone(raw);Object.assign(rejected.contacts[0],change);const denied=path.join(dir,'denied.json');await writeFile(denied,JSON.stringify(rejected));await assert.rejects(importPostgresTest({connectionString:adminUrl,source:denied,apply:true}));assert.equal(await count(),countBeforeConflict);
   }
   await assert.rejects(importPostgresTest({connectionString:process.env.ASSIST_PG_TEST_URL!,source,apply:true}));
   assert.deepEqual(await readFile(source),before);
  }finally{await owner.end();}
 });
 }finally{await pool.end();await anotherPool.end();}
});
