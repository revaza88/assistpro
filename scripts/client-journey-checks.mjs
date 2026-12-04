import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import {Pool} from 'pg';
import {journeyCases} from './client-journey-cases.mjs';
import {migratePostgresTest} from './migrate-postgres-test.ts';
import {grantStaffTest,seedSyntheticStaff} from './seed-staff-test.ts';
import {preparePrivatePilot} from './private-pilot-checks.mjs';
import {StaffWork} from '../server/staff/service.ts';
import {runPublicAgentAction} from '../server/integrations/agent-capabilities.ts';
import {PrivateConsultant} from '../server/chat/private-pilot.ts';
import {calculateDemoEstimate,calculatorHref} from '../src/shared/pricing.ts';
import {parseSelection} from '../src/shared/selection.ts';
import {FixtureOutbox} from '../server/integrations/outbox.ts';
import {inquiryEvent,eventHash} from '../server/integrations/contracts.ts';
import {isolatedDatabaseUrl} from '../server/postgres-test-config.ts';

// Extends the existing isolated harness. No real CRM URL or connector credential.
export async function clientJourneyChecks({adminUrl,runtimeUrl,runtimeRole,grant,startApp,docker,name,dir,browser,users}){
 const db=(url,db)=>{const u=new URL(isolatedDatabaseUrl(url));u.pathname='/'+db;return isolatedDatabaseUrl(u.href);};
 docker(['exec',name,'createdb','-U','postgres','assist_test_journeys']);
 const ownerUrl=db(adminUrl,'assist_test_journeys'),url=db(runtimeUrl,'assist_test_journeys');
 const owner=new Pool({connectionString:ownerUrl}),runtime=new Pool({connectionString:url}),receiver=new Pool({connectionString:db(adminUrl,'assist_test_operations')});
 const [a,b,supervisor,auditor]=users,work=new StaffWork(runtime),results=[];
 const settings={STAFF_PILOT_MODE:'local',STAFF_SESSION_SECRET:randomUUID().replaceAll('-','').repeat(2),STAFF_DEFAULT_ASSIGNEE:a.id,AI_PILOT_MODE:'local',INTEGRATION_MODE:'fixture'};
 let sessions;
 let app,ctx,externalRequests=0,restarts=0,axeScans=0;
 const errors=[];
 const adapter={id:'fixture-operations',async deliver(raw,signal){assert.equal(signal.aborted,false);const e=inquiryEvent.parse(raw),hash=eventHash(e);await receiver.query('INSERT INTO fixture_receipts(id,fingerprint) VALUES($1,$2) ON CONFLICT DO NOTHING',[e.id,hash]);const r=(await receiver.query('SELECT * FROM fixture_receipts WHERE id=$1',[e.id])).rows[0];assert.equal(r.fingerprint,hash);return{mode:'fixture',eventId:e.id,eventHash:hash,externalId:'fixture:'+e.id,acceptedAt:r.accepted_at.toISOString()};}};
 const worker=new FixtureOutbox(runtime,()=>true);
 const post=(route,data,key)=>fetch(app.origin+route,{method:'POST',headers:{'Content-Type':'application/json',...(key?{'Idempotency-Key':key}:{})},body:JSON.stringify(data)});
 async function login(user){
  const jar=new Map();
  const call=async(route,form)=>{const r=await fetch(app.origin+route,{redirect:'manual',method:form?'POST':'GET',headers:{Cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),...(form?{Origin:app.origin,'Content-Type':'application/x-www-form-urlencoded'}:{})},...(form?{body:new URLSearchParams(form)}:{})});for(const raw of r.headers.getSetCookie()){const [k,...v]=raw.split(';')[0].split('=');jar.set(k,v.join('='));}return r;};
  const html=await(await call('/staff/login')).text();assert.equal((await call('/staff/login',{email:user.email,password:user.password,_csrf:token(html)})).status,303);
  return{jar,call};
 }
 const token=html=>{const t=html.match(/name="_csrf" value="([^"]+)"/);assert.ok(t,'state token');return t[1];};
 async function action(session,id,action,extra={},expected=303){
  const r=await session.call('/staff/requests/'+id);assert.equal(r.status,200);const h=await r.text();
  const form={_csrf:token(h),version:h.match(/name="version" value="(\d+)"/)?.[1]??String((await work.detail(supervisor,id)).version),action,...extra};
  assert.equal((await session.call('/staff/requests/'+id+'/action',form)).status,expected);return form;
 }
 try{
  await migratePostgresTest(ownerUrl);await grant(owner);await grantStaffTest(ownerUrl,runtimeRole);await seedSyntheticStaff(ownerUrl,users);
  await preparePrivatePilot({owner,runtime,url,users});
  const source=new PrivateConsultant(runtime);
  for(let n=0;n<journeyCases.length;n++){
   const c=journeyCases[n];
   // Retain production rate limits: restart after ten independent synthetic
   // visitors rather than raising 12/min or trusting a forged proxy/IP header.
   if(n%10===0){await ctx?.close();ctx=undefined;await app?.stop();app=await startApp(url,false,settings);restarts++;}
   const selection={industry:c.industry,services:c.services};
   const reply=await post('/api/chat',{language:c.language,message:c.question,context:{selection,industryKnown:true,task:'monthly'}});
   assert.equal(reply.status,200,c.key+' chat');const answer=await reply.json();assert.equal(answer.mode,'simulation');assert.equal(answer.basis,'source');assert.equal(answer.need,undefined);assert.deepEqual(answer.context.selection,selection);assert.ok(answer.sources.some(s=>s.id==='accounting'&&s.version.includes('/')));
   const estimate=await runPublicAgentAction({name:'demo-estimate',input:c.calculator},source.resolve);assert.deepEqual(estimate,calculateDemoEstimate(c.calculator));assert.equal(estimate.isDemo,true);
   const draft=await runPublicAgentAction({name:'consultation-draft',selection,summary:c.summary},source.resolve);assert.equal(draft.sent,false);assert.equal(draft.requiresConsent,true);assert.deepEqual(parseSelection(draft.next.split('?')[1]),selection);
   const corrected=c.summary+' '+c.key;let saved,key,payload;
   if(browser){
    ctx=await browser.newContext({viewport:{width:n%2?1440:390,height:900},reducedMotion:'reduce'});
    await ctx.route('**/*',r=>{if(new URL(r.request().url()).origin!==app.origin){externalRequests++;return r.abort();}return r.continue();});
    const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
    const prefix=c.language==='ka'?'':'/'+c.language;
    if(n<2){await page.goto(app.origin+prefix);await page.waitForLoadState('networkidle');await page.screenshot({path:path.join(dir,'unified-home-'+(n%2?1440:390)+'.png'),fullPage:true});if(n===0){await page.getByRole('button',{name:'ჰკითხე ასისტს',exact:true}).click();await page.getByRole('dialog').waitFor();await page.screenshot({path:path.join(dir,'unified-chat-390.png')});await page.keyboard.press('Escape');}}
    await page.goto(app.origin+prefix+'/services/accounting');await page.waitForLoadState('networkidle');
    const href=calculatorHref('/calculator',c.calculator,selection);await page.goto(app.origin+prefix+href);await page.waitForLoadState('networkidle');assert.equal(await page.locator('html').getAttribute('lang'),c.language);
    await page.goto(app.origin+prefix+calculatorHref('/contact',c.calculator,selection));await page.locator('#name').fill('Synthetic '+c.key);await page.locator('#contact').fill(c.key+'@example.invalid');await page.locator('#message').fill(corrected);
    if(n===0){await page.locator('button[type=submit]').click();await page.locator('#privacy-error').waitFor();assert.equal((await owner.query('SELECT count(*)::int n FROM assist_intake.contacts')).rows[0].n,0);}
    await page.locator('#privacy').check();
    const outgoing=page.waitForRequest(r=>r.method()==='POST'&&r.url().endsWith('/api/contacts'));
    const incoming=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/contacts'));
    await page.locator('button[type=submit]').click();const req=await outgoing,r=await incoming;assert.equal(r.status(),201);saved=await r.json();key=req.headers()['idempotency-key'];payload=req.postDataJSON();await page.locator('.form-status--success').waitFor();
    if(n%10===0){await page.screenshot({path:path.join(dir,c.key+'-receipt.png'),fullPage:true});}
    await ctx.close();ctx=undefined;
   }else{
    key=randomUUID();payload={firstName:'Synthetic '+c.key,email:c.key+'@example.invalid',message:corrected,privacy:true,...selection,calculator:c.calculator};const r=await post('/api/contacts',payload,key);assert.equal(r.status,201);saved=await r.json();
   }
   const id=saved.id;assert.equal(saved.delivery,'isolated_staff_queue');
   if(n===0){await app.stop();app=await startApp(url,false,settings);restarts++;}
   // Lost successful response: same stable ID after restart; changed body409.
   assert.equal((await(await post('/api/contacts',payload,key)).json()).id,id);assert.equal((await post('/api/contacts',{...payload,message:corrected+' changed'},key)).status,409);
   if(n%10===0)sessions=await Promise.all([supervisor,a,b,auditor].map(login));
   const [sup,sa,sb,reader]=sessions,operator=n%2?sb:sa,other=n%2?sa:sb;
   if(n%2)await action(sup,id,'assign',{assignee:b.id});
   const assigned=n%2?b:a;
   assert.equal((await other.call('/staff/requests/'+id)).status,404);
   const detail=await work.detail(assigned,id);assert.deepEqual(detail.payload.services,c.services);assert.equal(detail.payload.industry,c.industry);assert.equal(detail.payload.message,corrected);assert.deepEqual(detail.demo_estimate,estimate);assert.ok(detail.created_at);assert.equal(detail.assignee,assigned.id);
   await action(operator,id,'qualify',{stage:'won'},409); // no skipped stages
   await action(operator,id,'accept');await action(operator,id,'process');
   const form=await action(operator,id,'qualify',{stage:'review'});
   const count=(await owner.query('SELECT count(*)::int n FROM assist_intake.staff_events WHERE request_id=$1',[id])).rows[0].n;
   for(const replay of await Promise.all([operator.call('/staff/requests/'+id+'/action',form),operator.call('/staff/requests/'+id+'/action',form)]))assert.equal(replay.status,303);assert.equal((await owner.query('SELECT count(*)::int n FROM assist_intake.staff_events WHERE request_id=$1',[id])).rows[0].n,count);
   await action(reader,id,'qualify',{stage:'consultation'},403);
   if(browser&&n%10===0){
    ctx=await browser.newContext({viewport:{width:320,height:900},reducedMotion:'reduce'});await ctx.route('**/*',r=>new URL(r.request().url()).origin===app.origin?r.continue():r.abort());
    await ctx.addCookies([...operator.jar].map(([name,value])=>({name,value,url:app.origin+'/staff',httpOnly:true,sameSite:'Strict'})));const page=await ctx.newPage();await page.goto(app.origin+'/staff/requests/'+id);await page.evaluate(()=>document.fonts.ready);
    await page.addStyleTag({content:'html{font-size:200%!important}'});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    const select=page.getByLabel('შემდეგი ეტაპი',{exact:true});await select.focus();await page.keyboard.press('ArrowDown');await page.keyboard.press('ArrowUp');assert.equal(await select.inputValue(),'consultation');
    await page.keyboard.press('Tab');const button=page.getByRole('button',{name:'ეტაპის დაფიქსირება',exact:true});assert.equal(await button.evaluate(e=>e===document.activeElement),true);assert.equal(await button.evaluate(e=>parseFloat(getComputedStyle(e).outlineWidth)>0),true);
    await page.screenshot({path:path.join(dir,c.key+'-stage-keyboard-320.png'),fullPage:true});const response=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/action'));await page.keyboard.press('Enter');assert.equal((await response).status(),303);await page.waitForLoadState('networkidle');assert.equal((await work.detail(assigned,id)).client_stage,'consultation');await ctx.close();ctx=undefined;
   }else await action(operator,id,'qualify',{stage:'consultation'});
   await action(operator,id,'qualify',{stage:'proposal'});await action(operator,id,'qualify',{stage:c.outcome});
   await action(operator,id,'qualify',{stage:'review'},409);
   if(browser&&n%10===0){
    const axe=createRequire(import.meta.url)('axe-core');ctx=await browser.newContext({viewport:{width:390,height:900},reducedMotion:'reduce'});await ctx.route('**/*',r=>new URL(r.request().url()).origin===app.origin?r.continue():r.abort());
    await ctx.addCookies([...operator.jar].map(([name,value])=>({name,value,url:app.origin+'/staff',httpOnly:true,sameSite:'Strict'})));const page=await ctx.newPage();await page.goto(app.origin+'/staff/requests/'+id);await page.evaluate(()=>document.fonts.ready);
    for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:1000});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.screenshot({path:path.join(dir,c.key+'-staff-'+width+'.png'),fullPage:true});}
    await page.setViewportSize({width:320,height:900});await page.addStyleTag({content:'html{font-size:200%!important}'});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.addScriptTag({content:axe.source});const audit=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}});return r.violations.map(v=>v.id);});assert.deepEqual(audit,[]);axeScans++;await ctx.close();ctx=undefined;
   }
   await action(operator,id,'complete',{reason:c.outcome==='won'?'resolved':'out_of_scope'});
   const delivery=await worker.once(adapter);assert.equal(delivery.kind,'delivered_fixture');
   const event=(await owner.query('SELECT * FROM assist_intake.integration_outbox WHERE request_id=$1',[id])).rows[0];assert.equal(event.id,delivery.eventId);assert.equal((await receiver.query('SELECT count(*)::int n FROM fixture_receipts WHERE id=$1',[event.id])).rows[0].n,1);
   const final=await work.detail(assigned,id);assert.equal(final.status,'done');assert.equal(final.client_stage,c.outcome);assert.ok(final.accepted_at);assert.equal(final.history.filter(e=>e.action==='accept').length,1);
   results.push({case:c.key,language:c.language,industry:c.industry,services:c.services,requestId:id,eventId:event.id,createdAt:detail.created_at,assignee:assigned.displayName,outcome:c.outcome,source:answer.sources[0].version,isDemo:true,storedRecords:1,fixtureReceipt:true,syntheticEmployeeAccepted:true,realEmployeeAccepted:false});
  }
  const stats=await work.analytics(supervisor);assert.equal(stats.total,30);assert.equal(stats.done,30);assert.equal(stats.won,18);assert.equal(stats.lost,12);assert.equal(stats.decision_conversion,60);assert.equal((await work.analytics(a)).total,15);
  assert.equal((await owner.query('SELECT count(*)::int n FROM assist_intake.contacts')).rows[0].n,30);assert.equal((await owner.query('SELECT count(*)::int n FROM assist_intake.integration_outbox')).rows[0].n,30);assert.equal((await worker.once(adapter)).kind,'empty');assert.deepEqual(errors,[]);assert.equal(externalRequests,0);
  // Same contact details with a deliberately NEW key creates a new intent.
  const extra={firstName:'Synthetic new intent',email:'journey-ka-1@example.invalid',message:'Independent synthetic intent',privacy:true,industry:'retail',services:['bookkeeping']};assert.equal((await post('/api/contacts',{...extra,privacy:false},randomUUID())).status,400);assert.equal((await owner.query('SELECT count(*)::int n FROM assist_intake.contacts')).rows[0].n,30);
  assert.equal((await post('/api/contacts',extra,randomUUID())).status,201);assert.equal((await owner.query('SELECT count(*)::int n FROM assist_intake.contacts')).rows[0].n,31);
  await app.stop();app=await startApp(url,true,settings);assert.equal((await post('/api/contacts',extra,randomUUID())).status,503);assert.match(await(await fetch(app.origin+'/contact')).text(),/info@assist.ge/);assert.equal((await owner.query('SELECT count(*)::int n FROM assist_intake.contacts')).rows[0].n,31);
  await app.stop();app=undefined;
  const dump=docker(['exec',name,'pg_dump','-U','postgres','-d','assist_test_journeys','-Fc']);
  const backup=path.join(dir,'synthetic-journeys.dump');await writeFile(backup,dump);
  docker(['exec',name,'createdb','-U','postgres','assist_test_journeys_restore']);docker(['cp',backup,name+':/tmp/journeys.dump']);docker(['exec',name,'pg_restore','-U','postgres','--exit-on-error','--no-owner','--no-acl','-d','assist_test_journeys_restore','/tmp/journeys.dump']);
  const restored=new Pool({connectionString:db(adminUrl,'assist_test_journeys_restore')});
  try{for(const [table,order]of [['contacts','id'],['staff_requests','request_id'],['staff_events','id'],['integration_outbox','id']]){const sql='SELECT to_jsonb(t) row FROM(SELECT * FROM assist_intake.'+table+' ORDER BY '+order+') t';assert.deepEqual((await restored.query(sql)).rows,(await owner.query(sql)).rows);}}finally{await restored.end();}
  const report={passed:true,populatedJourneyRestore:true,mode:'fixture',realModel:false,realCRM:false,realEmployee:false,externalNotifications:0,externalRequests,cases:results,completedJourneys:30,additionalIntent:1,restarts,axeScans,viewportWidths:[320,390,768,1440],browser:browser?await browser.version():null,uiJourneys:browser?30:0,keyboardStageForms:browser?3:0,decisionAnalytics:{won:stats.won,lost:stats.lost,percent:stats.decision_conversion},existingOutboxFailureSuite:'integrationChecks runs separately in the same harness; not repeated or relabelled as CRM delivery'};
  await writeFile(path.join(dir,'client-journeys.json'),JSON.stringify(report,null,2)+'\n');return report;
 }finally{await ctx?.close();await app?.stop();await Promise.all([owner.end(),runtime.end(),receiver.end()]);}
}
