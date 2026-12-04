import {Pool,type PoolClient} from 'pg';
import {readFile,realpath,stat} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import {savedDataSchema} from '../server/file-storage';
import {contactFieldsSchema,insertContactSchema,insertJobApplicationSchema,jobApplicationFieldsSchema} from '../src/shared/schemas';
import {isolatedDatabaseUrl} from '../server/postgres-test-config';

const contactMeta=['id','createdAt','idempotencyKey','payloadFingerprint','demoEstimate','testHandoff'];
function keysOnly(value:unknown,allowed:Set<string>) {
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!allowed.has(k)))throw new Error('Source has unknown fields; review it without importing');
}
function storedTimestamp(value:unknown){
  // FileStorage serializes Date.toISOString(). Never turn a missing/null date
  // into an invented epoch through z.coerce.date().
  if(typeof value!=='string'||!Number.isFinite(Date.parse(value))||new Date(value).toISOString()!==value)throw new Error('Historical timestamp requires review');
}
function payloadOnly(value:object,fields:string[]){return Object.fromEntries(Object.entries(value).filter(([key])=>fields.includes(key)));}
function assertSynthetic(payload:{email?:string;phone?:string|null}){
  if(!payload.email?.endsWith('.invalid')||payload.phone)throw new Error('This isolated importer accepts synthetic .invalid email records without phone numbers only');
}
async function advanceIdentity(client:PoolClient,table:'contacts'|'job_applications'){
  const sequence=(await client.query(`SELECT last_value,is_called FROM assist_intake.${table}_id_seq`)).rows[0];
  const max=(await client.query(`SELECT coalesce(max(id),0) AS id FROM assist_intake.${table}`)).rows[0].id;
  const next=Math.max(Number(sequence.last_value)+(sequence.is_called?1:0),Number(max)+1);
  if(!Number.isSafeInteger(next)||next>2147483647)throw new Error('Identity capacity exhausted; import cannot safely continue');
  // Unlike setval(), RESTART is transactional and blocks concurrent nextval().
  await client.query(`ALTER SEQUENCE assist_intake.${table}_id_seq RESTART WITH ${next}`);
}
export async function importPostgresTest(options:{connectionString:string;source:string;apply?:boolean}){
  const connectionString=isolatedDatabaseUrl(options.connectionString);
  const root=await realpath('.artifacts'),source=await realpath(options.source);
  const relative=path.relative(root,source);
  if(relative.startsWith('..')||path.isAbsolute(relative)||!relative.endsWith('.json'))throw new Error('Import source must be an isolated .artifacts JSON fixture');
  if((await stat(source)).size>5*1024*1024)throw new Error('Source exceeds the 5MB review limit');
  const bytes=await readFile(source),digest=createHash('sha256').update(bytes).digest('hex');
  let parsed;
  try{
    const raw=JSON.parse(bytes.toString('utf8'));
    keysOnly(raw,new Set(['version','contacts','jobApplications']));
    if(!Array.isArray(raw.contacts)||!Array.isArray(raw.jobApplications)||raw.contacts.length+raw.jobApplications.length>5000)throw Error();
    for(const row of raw.contacts){keysOnly(row,new Set([...Object.keys(contactFieldsSchema.shape),...contactMeta]));storedTimestamp(row.createdAt);}
    for(const row of raw.jobApplications){keysOnly(row,new Set([...Object.keys(jobApplicationFieldsSchema.shape),'id','createdAt']));storedTimestamp(row.createdAt);}
    parsed=savedDataSchema.parse(raw);
  }catch{throw new Error('Source validation failed; no data imported');}
  const ids=new Set<number>(),jobIds=new Set<number>(),keys=new Set<string>();
  const contacts=parsed.contacts.map(row=>{
    if(row.id>2147483646||ids.has(row.id)||row.idempotencyKey&&keys.has(row.idempotencyKey))throw new Error('Duplicate/out-of-range source identity');
    ids.add(row.id);if(row.idempotencyKey)keys.add(row.idempotencyKey);
    let payload;try{payload=insertContactSchema.parse(payloadOnly(row,Object.keys(contactFieldsSchema.shape)));}catch{throw new Error('Source contact requires consent/field review');}
    assertSynthetic(payload);
    if(!!payload.calculator!==!!row.demoEstimate)throw new Error('Missing/inconsistent historical demo snapshot; review before import');
    const json=JSON.stringify(payload),fingerprint=createHash('sha256').update(json).digest('hex');
    return {id:row.id,created_at:row.createdAt,payload:JSON.parse(json),payload_fingerprint:fingerprint,idempotency_key:row.idempotencyKey??null,demo_estimate:row.demoEstimate??null,assignee:row.testHandoff?.assignee??null,notification:row.testHandoff?.notification??'not_attempted',attempts:row.testHandoff?.attempts??0};
  });
  const jobs=parsed.jobApplications.map(row=>{
    if(row.id>2147483646||jobIds.has(row.id))throw new Error('Duplicate/out-of-range source identity');jobIds.add(row.id);
    let payload;try{payload=insertJobApplicationSchema.parse(payloadOnly(row,Object.keys(jobApplicationFieldsSchema.shape)));}catch{throw new Error('Source career record requires consent/field review');}
    assertSynthetic(payload);return {id:row.id,created_at:row.createdAt,payload:JSON.parse(JSON.stringify(payload))};
  });
  const pool=new Pool({connectionString,connectionTimeoutMillis:3000,statement_timeout:10000});
  let client:PoolClient|undefined;
  try{
    client=await pool.connect();
    await client.query('BEGIN');await client.query("SET LOCAL lock_timeout='3s'");
    await client.query('SELECT pg_advisory_xact_lock(71422002)');
    await client.query('LOCK TABLE assist_intake.contacts,assist_intake.job_applications IN SHARE ROW EXCLUSIVE MODE');
    let contactsInserted=0,jobsInserted=0;
    const prior=(await client.query('SELECT * FROM assist_intake.file_imports WHERE source_sha256=$1',[digest])).rows[0];
    for(const expected of contacts){
      const existing=(await client.query('SELECT * FROM assist_intake.contacts WHERE id=$1 OR ($2::uuid IS NOT NULL AND idempotency_key=$2)',[expected.id,expected.idempotency_key])).rows;
      if(existing.length){
        if(existing.length!==1||!isDeepStrictEqual(existing[0],expected))throw new Error('Contact identity/content conflict; entire import rolled back');
      }else if(prior){throw new Error('Previously imported row is missing; restore/reconcile before importing');}
      else{
        contactsInserted++;
        if(options.apply)await client.query(`INSERT INTO assist_intake.contacts(id,created_at,payload,idempotency_key,payload_fingerprint,demo_estimate,assignee,notification,attempts) OVERRIDING SYSTEM VALUE VALUES($1,$2,$3::jsonb,$4::uuid,$5,$6::jsonb,$7,$8,$9)`,[expected.id,expected.created_at,JSON.stringify(expected.payload),expected.idempotency_key,expected.payload_fingerprint,expected.demo_estimate?JSON.stringify(expected.demo_estimate):null,expected.assignee,expected.notification,expected.attempts]);
      }
    }
    for(const expected of jobs){
      const existing=(await client.query('SELECT * FROM assist_intake.job_applications WHERE id=$1',[expected.id])).rows[0];
      if(existing){if(!isDeepStrictEqual(existing,expected))throw new Error('Career identity/content conflict; entire import rolled back');}
      else if(prior)throw new Error('Previously imported career row is missing; restore/reconcile before importing');
      else{jobsInserted++;if(options.apply)await client.query('INSERT INTO assist_intake.job_applications(id,created_at,payload) OVERRIDING SYSTEM VALUE VALUES($1,$2,$3::jsonb)',[expected.id,expected.created_at,JSON.stringify(expected.payload)]);}
    }
    if(options.apply&&!prior){
      await client.query('INSERT INTO assist_intake.file_imports(source_sha256,contact_count,job_count) VALUES($1,$2,$3)',[digest,contacts.length,jobs.length]);
      await advanceIdentity(client,'contacts');await advanceIdentity(client,'job_applications');
    }
    await client.query('COMMIT');
    return {sourceSha256:digest,applied:options.apply===true,replayed:!!prior,contactsVerified:contacts.length,jobsVerified:jobs.length,contactsInserted:options.apply?contactsInserted:0,jobsInserted:options.apply?jobsInserted:0,wouldInsertContacts:contactsInserted,wouldInsertJobs:jobsInserted};
  }catch(error){if(client)await client.query('ROLLBACK');throw error;}
  finally{client?.release();await pool.end();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);const index=args.indexOf('--source');
  if(index<0||!args[index+1]||args.some((a,i)=>i!==index&&i!==index+1&&a!=='--apply'))throw new Error('Use --source .artifacts/fixture.json [--apply]; dry-run is default');
  try{console.log(JSON.stringify(await importPostgresTest({connectionString:process.env.POSTGRES_TEST_ADMIN_URL??'',source:args[index+1],apply:args.includes('--apply')}),null,2));}
  catch{console.error('Import refused or failed; original file preserved. Review the source and isolated target without publishing contact data.');process.exitCode=1;}
}
