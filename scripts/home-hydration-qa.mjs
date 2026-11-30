import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)('playwright'),axe=createRequire(import.meta.url)('axe-core');
const origin=process.argv[2];assert.equal(new URL(origin).hostname,'127.0.0.1');
const folder='.artifacts/home-hydration';await mkdir(folder,{recursive:true});
const result={release:await(await fetch(origin+'/release.json')).json(),cases:[],axeScans:0,axeViolations:0,externalRequests:0,physicalPhone:false,passed:false};
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE});
try{
 const context=await browser.newContext({reducedMotion:'reduce'});
 await context.route('**/*',r=>{if(new URL(r.request().url()).origin!==origin){result.externalRequests++;return r.abort();}return r.continue();});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 result.browser=await browser.version();
 for(const language of ['ka','en','ru'])for(const width of [1440,768,390,320]){
  await page.setViewportSize({width,height:900});await page.goto(origin+(language==='ka'?'':'/'+language)+'/');
  await page.waitForFunction(()=>document.documentElement.dataset.appReady==='true');await page.evaluate(()=>document.fonts.ready);
  const coldScripts=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname).filter(p=>p.endsWith('.js')));
  assert.ok(!coldScripts.some(p=>/\/(?:faq-copy|request-copy|calculator-copy|AssistChat|MotionPage)-/.test(p)),'Cold home loaded a lazy-only payload');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  // Native keyboard disclosure must work even before lower hydration settles.
  await page.locator('.site-faq summary').first().focus();await page.keyboard.press('Enter');assert.ok(await page.locator('.site-faq details').first().evaluate(e=>e.open));
  if(width===390){await page.evaluate(axe.source);const a=await page.evaluate(()=>window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));assert.deepEqual(a.violations.map(v=>v.id),[]);result.axeScans++;}
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await page.screenshot({path:`${folder}/${language}-home-${width}.png`});
  if(width===390){
   await page.locator('#services-overview a').first().focus();await page.keyboard.press('Enter');
   const route=(language==='ka'?'':'/'+language)+'/services/accounting';await page.waitForURL('**'+route);
   await page.waitForFunction(expected=>document.querySelector('link[rel="canonical"]')?.href===expected,origin+route);
   const html=await(await fetch(origin+route)).text(),title=html.match(/<title>(.*?)<\/title>/s)[1];
   await page.waitForFunction(expected=>document.title===expected,title);
  }
  result.cases.push({language,width,overflow:false,keyboardDisclosure:true});
 }
 assert.deepEqual(errors,[]);assert.equal(result.externalRequests,0);result.passed=true;
}finally{await browser.close();await writeFile(folder+'/result.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));}
