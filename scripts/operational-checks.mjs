import assert from 'node:assert/strict';
import {StaffWork} from '../server/staff/service.ts';
import path from 'node:path';
import {industryIds} from '../src/shared/selection.ts';
import {requestCopy} from '../client/src/lib/request-copy.ts';
export async function operationalChecks({owner,runtime,users,call,session,primaryId,browser,origin,dir}){
 const work=new StaffWork(runtime),supervisor=users[2],operator=users[1],rows=(await owner.query('SELECT c.id,c.created_at::text,q.accepted_at::text,q.updated_at::text,q.priority,q.due_date::text FROM assist_intake.contacts c JOIN assist_intake.staff_requests q ON q.request_id=c.id ORDER BY c.id')).rows;
 assert.equal(rows.length,2);const second=rows.find(r=>r.id!==primaryId);
 const detail=await(await call(session,'/staff/requests/'+primaryId)).text();
 const stored=(await owner.query("SELECT payload->>'industry' industry FROM assist_intake.contacts WHERE id=$1",[primaryId])).rows[0].industry;
 const label=requestCopy('ka').industryLabels[industryIds.indexOf(stored)];assert.ok(label&&detail.includes('საქმიანობის სფერო')&&detail.includes(label),'Protected detail must show the actually stored industry, including a visitor correction');
 try{
  // Artificial times in this isolated fixture only; restore exact original values.
  await owner.query("UPDATE assist_intake.contacts SET created_at=CASE WHEN id=$1 THEN now()-interval '3 hours' ELSE now()-interval '48 hours' END",[primaryId]);
  await owner.query("UPDATE assist_intake.staff_requests SET accepted_at=CASE WHEN request_id=$1 THEN now()-interval '150 minutes' ELSE NULL END,updated_at=CASE WHEN request_id=$1 THEN now()-interval '1 hour' ELSE updated_at END,priority=CASE WHEN request_id=$1 THEN priority ELSE 'urgent' END,due_date=CASE WHEN request_id=$1 THEN due_date ELSE (now() AT TIME ZONE 'Asia/Tbilisi')::date-1 END",[primaryId]);
  const m=await work.analytics(supervisor);assert.equal(m.total,2);assert.equal(m.done,1);assert.equal(m.backlog,1);assert.equal(m.unaccepted24h,1);assert.equal(m.overdue,1);assert.ok(Math.abs(m.acceptance_minutes-30)<0.1);assert.ok(Math.abs(m.completion_minutes-120)<0.1);
  assert.equal((await work.analytics(operator)).total,1);
  for(const attention of ['overdue','unaccepted'])assert.deepEqual((await work.list(supervisor,{attention})).map(r=>r.id),[second.id]);
  assert.equal((await work.list(operator,{attention:'overdue'})).length,0);
  assert.equal((await work.list(operator,{assignee:users[0].id})).length,0);
  assert.equal((await work.overview(operator)).length,0);assert.equal((await work.overview(supervisor)).reduce((s,r)=>s+r.total,0),2);
  for(const query of ['attention=overdue','attention=unaccepted','assignee='+users[0].id]){const res=await call(session,'/staff/requests?'+query);assert.equal(res.status,200);const html=await res.text();assert.match(html,new RegExp('href="/staff/requests/'+second.id+'"'));assert.ok(!html.includes('href="/staff/requests/'+primaryId+'"'));}
  assert.equal((await call(session,'/staff/requests?assignee=bad')).status,400);
  if(browser){
   const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
   try{
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await context.addCookies([...session].map(([name,value])=>({name,value,url:origin+'/staff',httpOnly:true,sameSite:'Strict'})));
    const page=await context.newPage();await page.goto(origin+'/staff/requests');await page.evaluate(()=>document.fonts.ready);
    assert.match(await page.locator('main').innerText(),/30 წუთი/);assert.match(await page.locator('main').innerText(),/120 წუთი/);
    for(const width of [1440,390]){await page.setViewportSize({width,height:1000});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.screenshot({path:path.join(dir,'operations-manager-'+width+'.png'),fullPage:true});}
   }finally{await context.close();}
  }
  return {syntheticTimings:true,acceptanceMinutes:30,completionMinutes:120,backlog:1,unacceptedOver24h:1,roleIsolation:true,filters:true,meansAreNotCustomerReply:true};
 }finally{
  for(const row of rows){await owner.query('UPDATE assist_intake.contacts SET created_at=$2 WHERE id=$1',[row.id,row.created_at]);await owner.query('UPDATE assist_intake.staff_requests SET accepted_at=$2,updated_at=$3,priority=$4,due_date=$5 WHERE request_id=$1',[row.id,row.accepted_at,row.updated_at,row.priority,row.due_date]);}
 }
}
