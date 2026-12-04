import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {localizedPublicPaths} from '../src/shared/seo.ts';
import {splitLocalePath} from '../src/shared/localization.ts';
const {chromium}=createRequire(import.meta.url)('playwright'),axe=createRequire(import.meta.url)('axe-core');
const origin=process.argv[2],folder='.artifacts/public-route-audit';
assert.equal(new URL(origin).hostname,'127.0.0.1');await mkdir(folder,{recursive:true});
const result={checkedAt:new Date().toISOString(),release:await(await fetch(origin+'/release.json')).json(),realModel:false,productionTouched:false,externalRequests:0,pages:[],errors:[],passed:false};
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE});result.browser=await browser.version();
try{
 const context=await browser.newContext({viewport:{width:320,height:900},reducedMotion:'reduce'});
 await context.route('**/*',r=>{if(new URL(r.request().url()).origin!==origin){result.externalRequests++;return r.abort();}return r.continue();});
 const page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text());});
 const cdp=await context.newCDPSession(page);await cdp.send('DOM.enable');await cdp.send('CSS.enable');
 for(const route of localizedPublicPaths){
  const response=await page.goto(origin+route,{waitUntil:'domcontentloaded'});assert.equal(response.status(),200,route);
  await page.waitForFunction(()=>document.documentElement.dataset.appReady==='true');await page.evaluate(()=>document.fonts.ready);
  const language=splitLocalePath(route).language;assert.equal(await page.locator('html').getAttribute('lang'),language);assert.equal(await page.locator('h1').count(),1);assert.equal(await page.locator('main#main-content').count(),1);
  const root=(await cdp.send('DOM.getDocument')).root.nodeId,h1=(await cdp.send('DOM.querySelector',{nodeId:root,selector:'h1'})).nodeId;
  const fonts=(await cdp.send('CSS.getPlatformFontsForNode',{nodeId:h1})).fonts;assert.ok(fonts.some(f=>f.isCustomFont&&f.familyName.startsWith('Noto')),route+' actual headline font');
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:900});await page.evaluate(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame);});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,route+' overflow '+width);
   result.pages.push({path:route,language,width,h1:await page.locator('h1').innerText(),fonts:fonts.map(f=>({family:f.familyName,custom:f.isCustomFont})),overflow:false});
   if(width===390){await page.evaluate(axe.source);const violations=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}));});assert.deepEqual(violations,[],route+' axe');}
   if([390,1440].includes(width)&&['/','/contact','/calculator'].includes(route))await page.screenshot({path:path.join(folder,route==='/'?'home-'+width+'.png':route.slice(1)+'-'+width+'.png'),fullPage:true});
  }
 }
 assert.equal(result.pages.length,180);assert.deepEqual(result.errors,[]);assert.equal(result.externalRequests,0);result.passed=true;await context.close();
}finally{await browser.close();await writeFile(path.join(folder,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({passed:result.passed,pages:result.pages.length,externalRequests:result.externalRequests,errors:result.errors}));}
