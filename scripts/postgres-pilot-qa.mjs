// Creates ONE disposable LOCAL PostgreSQL fixture. Never connects to Dokploy.
import assert from 'node:assert/strict';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import path from 'node:path';
import {Pool} from 'pg';
import {migratePostgresTest} from './migrate-postgres-test.ts';
import {auditRelease} from './audit-release.mjs';
import {staffScenario} from './staff-pilot-scenario.mjs';
const apiOnly=process.argv.includes('--api-only');
const image='postgres:17-bookworm@sha256:1eff563f6c868b9b433566e9f3cf6e5c79fbd3b95bf70ec7277d376cdbfc50d7';
await mkdir('.artifacts/postgres-pilot',{recursive:true});
const dir=await mkdtemp(path.resolve('.artifacts/postgres-pilot/run-'));
const name='assist-qa-postgres-'+randomBytes(6).toString('hex');
// Capture and pin the local Docker context. Refuse SSH/TCP/remote engines.
const context=execFileSync('docker',['context','show'],{encoding:'utf8'}).trim();
const endpoint=JSON.parse(execFileSync('docker',['context','inspect',context,'--format','{{json .Endpoints.docker.Host}}'],{encoding:'utf8'}));
assert.match(endpoint,/^(?:npipe:\/\/|unix:\/\/)/,'Only a local Docker engine is permitted');
const docker=(args,options={})=>execFileSync('docker',['--context',context,...args],{...options,maxBuffer:16*1024*1024});
const result={checkedAt:new Date().toISOString(),sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),image,apiOnly,realModel:false,realEmployee:false,externalNotifications:0,externalBrowserRequests:0,productionTouched:false,checks:[]};
result.applicationRelease=JSON.parse(await readFile('dist/release.json','utf8'));
const adminPassword=randomBytes(24).toString('hex'),runtimePassword=randomBytes(24).toString('hex'),token=randomBytes(32).toString('hex'),other=randomBytes(32).toString('hex');
await writeFile(path.join(dir,'docker.env'),'POSTGRES_PASSWORD='+adminPassword+'\nPOSTGRES_DB=assist_test_pilot\n',{mode:0o600});
let admin,runtime,app,browser,logs='',created=false;
const runtimeRole='assist_test_runtime';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function readyDatabase(pool){for(let n=0;n<100;n++){try{await pool.query('SELECT 1');return;}catch{}await delay(100);}throw Error('Isolated PostgreSQL unavailable');}
async function grant(databasePool){
 await databasePool.query(`GRANT USAGE ON SCHEMA assist_intake TO ${runtimeRole};
 GRANT SELECT ON assist_intake.contacts,assist_intake.job_applications TO ${runtimeRole};
 GRANT INSERT(payload,idempotency_key,payload_fingerprint,assignee,demo_estimate) ON assist_intake.contacts TO ${runtimeRole};
 GRANT INSERT(payload) ON assist_intake.job_applications TO ${runtimeRole};
 GRANT UPDATE(notification,attempts) ON assist_intake.contacts TO ${runtimeRole};
 GRANT SELECT ON assist_intake.test_staff_receipts TO ${runtimeRole};
 GRANT INSERT(request_id,actor) ON assist_intake.test_staff_receipts TO ${runtimeRole};
 GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA assist_intake TO ${runtimeRole};`);
}
async function startApp(databaseUrl,disabled=false,staffOptions={}){
 const socket=createServer().listen(0,'127.0.0.1');await once(socket,'listening');const port=socket.address().port;await new Promise(r=>socket.close(r));
 const origin='http://127.0.0.1:'+port;
 const env={...process.env,NODE_ENV:'production',HOST:'127.0.0.1',PORT:String(port),CORS_ORIGIN:origin,INTAKE_MODE:disabled?'disabled':'local',SUBMISSION_STORAGE:disabled?'file':'postgres-test',POSTGRES_TEST_DATABASE_URL:databaseUrl,INDEXING_ENABLED:'false',CHAT_MODE:disabled?'disabled':'simulation',TEST_STAFF_MODE:disabled?'disabled':'local',TEST_STAFF_TOKEN:token,TEST_OTHER_STAFF_TOKEN:other,TEST_NOTIFICATION_RESULT:'fail',DATA_FILE:path.join(dir,'disabled-file.json'),LOG_TO_FILE:'false'};
 Object.assign(env,staffOptions,{STAFF_PILOT_MODE:disabled?'disabled':staffOptions.STAFF_PILOT_MODE??'disabled',AI_PILOT_MODE:disabled?'disabled':staffOptions.AI_PILOT_MODE??'disabled',INTEGRATION_MODE:disabled?'disabled':staffOptions.INTEGRATION_MODE??'disabled'});
 const child=spawn(process.execPath,['dist/index.js'],{env,stdio:['ignore','pipe','pipe']});child.stdout.on('data',b=>logs+=b);child.stderr.on('data',b=>logs+=b);
 const stop=async()=>{if(child.exitCode!==null)return;const closed=once(child,'close');child.kill();await closed;};
 try{for(let n=0;n<100;n++){try{if((await fetch(origin+'/health')).ok)return{origin,stop};}catch{}if(child.exitCode!==null)break;await delay(100);}throw Error('Local app failed to start');}catch(e){await stop();throw e;}
}
const post=(origin,payload,key)=>fetch(origin+'/api/contacts',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify(payload)});
const staff=(origin,id,credential=token)=>fetch(origin+'/api/test-staff/requests/'+id,{headers:credential?{Authorization:'Bearer '+credential}:{}});
try{
 const reservation=createServer().listen(0,'127.0.0.1');await once(reservation,'listening');const hostPort=reservation.address().port;await new Promise(r=>reservation.close(r));
 // Pin the randomly chosen port explicitly: Docker's port=0 allocation can
 // otherwise change across stop/start, invalidating the outage test's URL.
 docker(['run','--detach','--name',name,'--label','assist.qa=postgres-pilot','--env-file',path.join(dir,'docker.env'),'-p',`127.0.0.1:${hostPort}:5432`,image]);created=true;
 const published=docker(['port',name,'5432/tcp'],{encoding:'utf8'}).trim();assert.match(published,/^127\.0\.0\.1:\d+$/);
 const port=published.split(':')[1],adminUrl=`postgres://postgres:${adminPassword}@127.0.0.1:${port}/assist_test_pilot`,runtimeUrl=`postgres://${runtimeRole}:${runtimePassword}@127.0.0.1:${port}/assist_test_pilot`;
 admin=new Pool({connectionString:adminUrl,connectionTimeoutMillis:1000});admin.on('error',()=>{});await readyDatabase(admin);
 result.postgres=(await admin.query('SHOW server_version')).rows[0].server_version;
 await migratePostgresTest(adminUrl);await migratePostgresTest(adminUrl);
 const checksum=(await admin.query('SELECT checksum FROM assist_intake.migrations WHERE version=1')).rows[0].checksum;
 await admin.query('UPDATE assist_intake.migrations SET checksum=$1 WHERE version=1',['0'.repeat(64)]);
 await assert.rejects(migratePostgresTest(adminUrl),/checksum differs/);
 await admin.query('UPDATE assist_intake.migrations SET checksum=$1 WHERE version=1',[checksum]);
 result.checks.push('Versioned migration applies once; second invocation preserves schema; mismatched checksum is rejected');
 const ddl=(await admin.query("SELECT format('CREATE ROLE %I LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE', $1::text,$2::text) AS ddl",[runtimeRole,runtimePassword])).rows[0].ddl;await admin.query(ddl);await grant(admin);
 runtime=new Pool({connectionString:runtimeUrl});runtime.on('error',()=>{});
 if(process.argv.includes('--staff-only')){
  if(!apiOnly&&!process.argv.includes('--interactive-demo')){const require=createRequire(import.meta.url),{chromium}=require('playwright');browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});}
  result.staffPilot=await staffScenario({adminUrl,runtimeUrl,runtimeRole,grant,startApp,docker,name,dir,browser});result.passed=true;
 }else{
 assert.deepEqual((await runtime.query('SELECT rolsuper,rolcreatedb,rolcreaterole FROM pg_roles WHERE rolname=current_user')).rows[0],{rolsuper:false,rolcreatedb:false,rolcreaterole:false});
 const tests=spawnSync(process.execPath,['--import','tsx','--test','server/postgres-storage.test.ts'],{env:{...process.env,ASSIST_PG_TEST_URL:runtimeUrl,ASSIST_PG_ADMIN_URL:adminUrl},encoding:'utf8'});
 await writeFile(path.join(dir,'postgres-tests.txt'),tests.stdout+tests.stderr);assert.equal(tests.status,0,'PostgreSQL regression suite failed (see local log)');result.postgresTestsPassed=true;
 await admin.query('TRUNCATE assist_intake.integration_outbox,assist_intake.staff_events,assist_intake.staff_requests,assist_intake.test_staff_receipts,assist_intake.contacts,assist_intake.job_applications,assist_intake.file_imports RESTART IDENTITY');
 app=await startApp(runtimeUrl);
 let payload,key,id;
 if(!apiOnly){
  const require=createRequire(import.meta.url),{chromium}=require('playwright');browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});result.browser=await browser.version();
  const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});await ctx.route('**/*',async route=>{if(new URL(route.request().url()).origin!==app.origin){result.externalBrowserRequests++;await route.abort();}else await route.continue();});
  const page=await ctx.newPage(),posts=[],chatInputs=[],errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/api/contacts'))posts.push({payload:r.postDataJSON(),key:r.headers()['idempotency-key']});if(r.method()==='POST'&&r.url().endsWith('/api/chat'))chatInputs.push(r.postDataJSON());});
  await page.goto(app.origin);await page.waitForLoadState('networkidle');await page.getByRole('button',{name:'ჰკითხე ასისტს',exact:true}).click();const dialog=page.getByRole('dialog');
  await dialog.getByLabel('თქვენი კითხვა',{exact:true}).fill('მცირე ბიზნესი მაქვს და ბუღალტერიაში დახმარება მჭირდება');await dialog.getByRole('button',{name:'კითხვის დასმა',exact:true}).click();await dialog.getByRole('button',{name:'ვაჭრობა / მაღაზია',exact:true}).click();await dialog.getByRole('button',{name:'მიმდინარე აღრიცხვა',exact:true}).click();
  await dialog.getByRole('button',{name:'მონახაზის ნახვა და შესწორება',exact:true}).click();await dialog.getByLabel('შეასწორეთ მხოლოდ საჭირო დეტალები',{exact:true}).fill('გამოგონილი სატესტო მოთხოვნა: მაღაზიის მიმდინარე აღრიცხვა. შესწორება: აღდგენა არ მჭირდება. დემო შეფასება არ არის ფასი.');await dialog.getByRole('link',{name:'გადატანა სატესტო მოთხოვნაში',exact:true}).click();await page.waitForURL(/\/contact\?/);
  await page.locator('#name').fill('სატესტო ვიზიტორი');await page.locator('#contact').fill('postgres-browser@example.invalid');await page.getByRole('button',{name:'მოთხოვნის გაგზავნა',exact:true}).click();await page.locator('#privacy-error').waitFor();assert.equal(posts.length,0);
  let saved;await page.route('**/api/contacts',async route=>{const r=await route.fetch();assert.equal(r.status(),201);saved=await r.json();await route.abort('failed');},{times:1});
  await page.locator('#privacy').check();await page.getByRole('button',{name:'მოთხოვნის გაგზავნა',exact:true}).click();await page.locator('.form-status--error').waitFor();assert.equal((await admin.query('SELECT count(*)::int AS n FROM assist_intake.contacts')).rows[0].n,1);
  await page.getByRole('button',{name:'მოთხოვნის გაგზავნა',exact:true}).dblclick();await page.locator('.form-status--success').waitFor();assert.ok(posts.every(p=>p.key===posts[0].key));({payload,key}=posts[0]);id=saved.id;
  assert.ok(chatInputs.every(i=>!JSON.stringify(i).includes('postgres-browser@example.invalid')));assert.deepEqual(errors,[]);await page.locator('.form-status--success').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(dir,'ka-postgres-receipt-390.png')});
  // Responsive affected form, including enlarged text; no alternative UI added.
  for(const [lang,width]of[['ka',320],['en',390],['ru',390],['ka',1440]]){await page.setViewportSize({width,height:844});await page.goto(app.origin+(lang==='ka'?'':'/'+lang)+'/contact?sector=retail&services=bookkeeping');await page.waitForLoadState('networkidle');await page.locator('#name').waitFor();assert.equal(await page.locator('html').getAttribute('lang'),lang);if(width===320){await page.addStyleTag({content:'html{font-size:200% !important}'});await page.waitForFunction(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)>=32);assert.ok(await page.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)>=32));}assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.screenshot({path:path.join(dir,lang+'-contact-'+width+'.png'),fullPage:true});}
  result.checks.push('KA mobile simulation → reviewed summary → existing form → PostgreSQL; lost 201, retry/double-click; no POST before consent; no contact data to AI; KA/EN/RU form and 320px/200% reflow');
  await ctx.close();
 }else{
  payload={firstName:'სატესტო',lastName:'',email:'postgres-api@example.invalid',message:'მაღაზიის მიმდინარე აღრიცხვა; მხოლოდ დემო',industry:'retail',services:['bookkeeping','tax-advice'],privacy:true};key=randomUUID();
  assert.equal((await post(app.origin,{...payload,privacy:false},randomUUID())).status,400);
  const saved=await post(app.origin,payload,key);assert.equal(saved.status,201);id=(await saved.json()).id;
 }
 result.requestId=id;assert.equal((await post(app.origin,payload,key)).status,201);assert.equal((await admin.query('SELECT count(*)::int AS n FROM assist_intake.contacts')).rows[0].n,1);result.countAfterRetry=1;
 for(const [credential,status]of[[null,401],[other,403]])assert.equal((await staff(app.origin,id,credential)).status,status);
 let record=await(await staff(app.origin,id)).json();assert.equal(record.id,id);assert.equal(record.message,payload.message);assert.deepEqual(record.services,payload.services);assert.ok(record.createdAt);result.staffLookup={id:record.id,createdAt:record.createdAt,services:record.services,assignee:record.testHandoff.assignee,syntheticRoleOnly:true};
 const queue=await fetch(app.origin+'/api/test-staff/queue',{headers:{Authorization:'Bearer '+token}});assert.equal(queue.status,200);assert.equal((await queue.json()).items[0].id,id);
 assert.equal((await fetch(app.origin+'/api/test-staff/queue',{headers:{Authorization:'Bearer '+other}})).status,403);
 const accept=confirmed=>fetch(app.origin+'/api/test-staff/requests/'+id+'/accept',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({confirmed})});
 assert.equal((await accept(false)).status,400);const accepted=await accept(true);assert.equal(accepted.status,200);const receipt=await accepted.json();assert.equal(receipt.actualDelivery,false);assert.deepEqual(await(await accept(true)).json(),receipt);
 record=await(await staff(app.origin,id)).json();assert.equal(record.acceptance.requestId,id);result.testAcceptance={...record.acceptance,syntheticRoleOnly:true};
 assert.equal((await post(app.origin,{...payload,message:'შეცვლილი ტექსტი'},key)).status,409);
 await app.stop();app=await startApp(runtimeUrl);assert.equal((await(await post(app.origin,payload,key)).json()).id,id);assert.equal((await(await staff(app.origin,id)).json()).createdAt,record.createdAt);result.appRestartPreserved=true;
 // Real database outage: API must reject, then recover using the same key.
 const retryKey=randomUUID();docker(['stop','--time','2',name]);assert.equal((await post(app.origin,payload,retryKey)).status,500);docker(['start',name]);await readyDatabase(admin);
 const recovered=await post(app.origin,payload,retryKey);assert.equal(recovered.status,201);const secondId=(await recovered.json()).id;assert.notEqual(secondId,id);assert.equal((await(await post(app.origin,payload,retryKey)).json()).id,secondId);result.newIntentId=secondId;result.outageRecovered=true;
 assert.equal((await admin.query('SELECT count(*)::int AS n FROM assist_intake.contacts')).rows[0].n,2);
 result.countBeforeBackup=2;
 const career=await fetch(app.origin+'/api/job-applications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({firstName:'სატესტო',lastName:'ტესტი',email:'career-fixture@example.invalid',position:'სატესტო პოზიცია',coverLetter:'გამოგონილი ჩანაწერი',privacy:true})});assert.equal(career.status,201);result.careerId=(await career.json()).id;
 await app.stop();app=undefined;
 // Populated backup, restored into a different EMPTY database, never --clean.
 const dump=docker(['exec',name,'pg_dump','-U','postgres','-d','assist_test_pilot','-Fc']);await writeFile(path.join(dir,'synthetic.dump'),dump);result.backupSha256=createHash('sha256').update(dump).digest('hex');
 docker(['exec',name,'createdb','-U','postgres','assist_test_restore']);docker(['cp',path.join(dir,'synthetic.dump'),name+':/tmp/synthetic.dump']);docker(['exec',name,'pg_restore','-U','postgres','--exit-on-error','--no-owner','--no-acl','-d','assist_test_restore','/tmp/synthetic.dump']);
 const restoredUrl=runtimeUrl.replace('/assist_test_pilot','/assist_test_restore'),restoredAdmin=new Pool({connectionString:adminUrl.replace('/assist_test_pilot','/assist_test_restore')});
 try{await grant(restoredAdmin);for(const table of ['contacts','job_applications']){const sql=`SELECT * FROM assist_intake.${table} ORDER BY id`;assert.deepEqual((await restoredAdmin.query(sql)).rows,(await admin.query(sql)).rows);const sequence=`SELECT last_value,is_called FROM assist_intake.${table}_id_seq`;assert.deepEqual((await restoredAdmin.query(sequence)).rows,(await admin.query(sequence)).rows);}for(const [table,order] of [['migrations','version'],['file_imports','source_sha256'],['test_staff_receipts','request_id']]){const sql=`SELECT * FROM assist_intake.${table} ORDER BY ${order}`;assert.deepEqual((await restoredAdmin.query(sql)).rows,(await admin.query(sql)).rows);}}finally{await restoredAdmin.end();}
 app=await startApp(restoredUrl);assert.equal((await(await post(app.origin,payload,key)).json()).id,id);assert.deepEqual(await(await staff(app.origin,id)).json(),record);result.restoredDataMatches=true;result.restoredReplayId=id;
 await app.stop();app=await startApp(runtimeUrl,true);assert.equal((await post(app.origin,payload,randomUUID())).status,503);assert.equal((await staff(app.origin,id)).status,404);assert.equal((await admin.query('SELECT count(*)::int AS n FROM assist_intake.contacts')).rows[0].n,2);result.disabledWrites=0;
 if(browser){const page=await browser.newPage({viewport:{width:390,height:844}});await page.goto(app.origin+'/contact');await page.locator('fieldset[disabled]').waitFor();assert.ok(await page.locator('a[href="mailto:info@assist.ge"]').count());await page.screenshot({path:path.join(dir,'disabled-contact-390.png')});await page.close();}
 if(!apiOnly)result.releaseAudit=await auditRelease(app.origin,result.sourceCommit);
 for(const sensitive of[adminPassword,runtimePassword,token,payload.email,payload.message])assert.ok(!logs.includes(sensitive),'Sensitive content entered application logs');assert.equal(result.externalBrowserRequests,0);
 result.checks.push('Assigned synthetic staff API 401/403 isolation; 409 conflict; real app restart and DB stop/start; populated dump restored with exact row/migration/sequence match; same-key replay after restore; disabled intake writes nothing');
 if(process.argv.includes('--staff')){await app.stop();app=undefined;result.staffPilot=await staffScenario({adminUrl,runtimeUrl,runtimeRole,grant,startApp,docker,name,dir,browser,assertPrivateLogs:values=>{for(const value of values)assert.ok(!logs.includes(value),'Staff confidential data entered application logs');}});}
 result.passed=true;
 }
}catch(error){result.passed=false;result.error=String(error?.stack??error).replaceAll(adminPassword,'[redacted]').replaceAll(runtimePassword,'[redacted]').replaceAll(token,'[redacted]');process.exitCode=1;}
finally{
 await app?.stop();await browser?.close();await runtime?.end();await admin?.end();
 if(created){assert.match(name,/^assist-qa-postgres-[a-f0-9]{12}$/);docker(['rm','--force','--volumes',name]);}
 await writeFile(path.join(dir,'result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({...result,evidenceDirectory:dir},null,2));
}
