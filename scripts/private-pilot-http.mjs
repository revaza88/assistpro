import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {contentCatalog} from '../server/chat/content-work.ts';
import {createRequire} from 'node:module';
export async function privatePilotHttp({owner,app,call,js,jb,jr,reviewer,login,browser,dir,id}){
 const reviewJar=await login(reviewer),token=async jar=>(await(await call(jar,'/staff/content')).text()).match(/name="_csrf" value="([^"]+)"/)[1];
 assert.equal((await call(jb,'/staff/content')).status,403);assert.equal((await call(jb,'/staff/ai')).status,403);assert.equal((await call(jr,'/staff/content')).status,200);assert.equal((await call(jr,'/staff/ai')).status,403);
 const entry=contentCatalog().find(e=>e.key==='service.accounting'&&e.language==='ka'),uuid=randomUUID(),due=new Date(Date.now()+60*86400000).toISOString().slice(0,10);
 const form={_csrf:await token(js),action:'create',id:uuid,entry:entry.key+'|ka',text:entry.text,reviewDue:due};
 assert.equal((await call(js,'/staff/content',{...form,_csrf:'wrong'})).status,403);
 assert.equal((await call(js,'/staff/content',form)).status,303);assert.equal((await call(js,'/staff/content',form)).status,303);
 assert.equal((await call(js,'/staff/content',{_csrf:form._csrf,action:'approve',id:uuid})).status,403);
 const approval={_csrf:await token(reviewJar),action:'approve',id:uuid};assert.equal((await call(reviewJar,'/staff/content',approval)).status,303);assert.equal((await call(reviewJar,'/staff/content',approval)).status,303);
 assert.equal((await call(jr,'/staff/content',{...approval,_csrf:await token(jr)})).status,403);
 const policy={_csrf:form._csrf,action:'configure',model:'fixture-v2',dailyMicros:'10000000',monthlyMicros:'50000000',maxCalls:'100'};
 assert.equal((await call(js,'/staff/ai',policy)).status,303);
 assert.equal((await(await fetch(app.origin+'/api/chat/config')).json()).enabled,false);
 const query={language:'ka',message:'მაღაზიის მიმდინარე ბუღალტერია',context:{selection:{industry:'retail',services:['bookkeeping','tax-advice']},industryKnown:true}};
 const ask=()=>fetch(app.origin+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(query)});
 assert.equal((await ask()).status,503,'policy kill switch stops requests without resetting stored costs');
 assert.equal((await call(js,'/staff/ai',{...policy,enabled:'yes'})).status,303);
 assert.equal((await(await fetch(app.origin+'/api/chat/config')).json()).enabled,true);
 const reply=await ask();assert.equal(reply.status,200);const body=await reply.json();assert.ok(body.sources[0].version.includes('/'));assert.deepEqual(body.context.selection.services,['bookkeeping','tax-advice']);
 const revision=(await owner.query("SELECT id FROM assist_intake.content_revisions WHERE content_key='knowledge.accounting' AND language='ka' AND state='approved'")).rows[0].id;
 assert.equal((await call(js,'/staff/content',{_csrf:form._csrf,action:'revoke',id:revision})).status,303);
 assert.equal((await ask()).status,503,'revoked source must not fall back to the static registry');
 const kb=contentCatalog().find(e=>e.key==='knowledge.accounting'&&e.language==='ka'),replacement=randomUUID();
 assert.equal((await call(js,'/staff/content',{...form,id:replacement,entry:kb.key+'|ka',text:kb.text})).status,303);assert.equal((await call(reviewJar,'/staff/content',{...approval,id:replacement})).status,303);
 if(browser){
  const axe=createRequire(import.meta.url)('axe-core');let scans=0;
  const ctx=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});let external=0;
  await ctx.route('**/*',r=>{if(new URL(r.request().url()).origin!==app.origin){external++;return r.abort();}return r.continue();});
  const page=await ctx.newPage();
  // Use the same protected HTTP session cookie, never serialize it into evidence.
  await ctx.addCookies([...js].map(([name,value])=>({name,value,url:app.origin+'/staff',httpOnly:true,sameSite:'Strict'})));
  for(const route of ['content','ai','requests']){
   await page.goto(app.origin+'/staff/'+route);await page.evaluate(()=>document.fonts.ready);
   for(const width of [1440,768,390,320]){await page.setViewportSize({width,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,route+' '+width);if(width===390){await page.evaluate(axe.source);const result=await page.evaluate(()=>window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));assert.deepEqual(result.violations.map(v=>v.id),[],route+' axe');scans++;}await page.screenshot({path:path.join(dir,`private-${route}-${width}.png`),fullPage:false});}
  }
  await page.setViewportSize({width:390,height:900});await page.goto(app.origin+'/staff/content');
  await page.locator('#document-file').setInputFiles({name:'synthetic-public.md',mimeType:'text/markdown',buffer:Buffer.from('სატესტო დოკუმენტი: თანამშრომლობა იწყება საჭიროებების დაზუსტებით.')});
  await page.waitForFunction(()=>document.getElementById('document-text').value.includes('სატესტო დოკუმენტი'));
  await page.locator('#document-title').fill('Synthetic browser source');await page.locator('#document-source').fill('https://assist.ge/faq');
  await page.getByRole('button',{name:'დოკუმენტის განხილვაზე დამატება',exact:true}).click();await page.waitForLoadState('networkidle');
  const document=(await owner.query("SELECT id,state,text FROM assist_intake.content_documents WHERE title='Synthetic browser source'")).rows[0];assert.ok(document);assert.equal(document.state,'draft');
  assert.equal((await call(jb,'/staff/content/documents',{_csrf:form._csrf,action:'approve',id:document.id})).status,403);
  assert.equal((await call(reviewJar,'/staff/content/documents',{_csrf:await token(reviewJar),action:'approve',id:document.id})).status,303);
  await page.goto(app.origin+'/staff/content');await page.locator('#document-heading').evaluate(e=>e.scrollIntoView({block:'start'}));await page.screenshot({path:path.join(dir,'document-upload-390.png')});
  const stopDocument=page.locator('form[action="/staff/content/documents"]').filter({has:page.locator('input[name="id"][value="'+document.id+'"]')});
  await stopDocument.getByRole('button',{name:'დოკუმენტის გამოყენების შეჩერება',exact:true}).click();await page.waitForLoadState('networkidle');assert.equal((await owner.query('SELECT state FROM assist_intake.content_documents WHERE id=$1',[document.id])).rows[0].state,'revoked');
  const beforeDocs=(await owner.query('SELECT count(*)::int n FROM assist_intake.content_documents')).rows[0].n;
  assert.equal((await call(js,'/staff/content/documents',{_csrf:await token(js),action:'create',id:randomUUID(),title:'Synthetic private path',language:'ka',sourceUrl:'https://assist.ge/docs/private%40example.invalid',text:'Synthetic public description',reviewDue:due})).status,400);
  assert.equal((await owner.query('SELECT count(*)::int n FROM assist_intake.content_documents')).rows[0].n,beforeDocs);
  await page.setViewportSize({width:390,height:900});await page.goto(app.origin+'/staff/requests/'+id);await page.getByLabel('პრიორიტეტი',{exact:true}).selectOption('high');await page.getByLabel('ვადა — თბილისის კალენდარული თარიღი',{exact:true}).fill('2026-11-01');
  await page.getByRole('button',{name:'გეგმის შენახვა',exact:true}).click();await page.waitForURL('**/staff/requests/'+id);
  await page.screenshot({path:path.join(dir,'private-plan-390.png'),fullPage:true});
  await page.setViewportSize({width:320,height:900});await page.addStyleTag({content:'html{font-size:200%!important}'});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  assert.equal(external,0);await ctx.close();
  assert.equal(scans,3);
 }
 return {protectedContentAndPolicy:true,independentApproval:true,defaultOrKilled503:true,revokedSource503:true,models:['fixture-v1','fixture-v2'],externalRequests:0,humanReviewer:false,axeScans:browser?3:0,axeViolations:0,widths:browser?[1440,768,390,320]:[]};
}
