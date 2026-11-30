import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {calculatorHref} from '../src/shared/calculator-context.ts';
import {calculateDemoEstimate} from '../src/shared/pricing.ts';
import {pageSeo} from '../src/shared/seo.ts';
import {consultantCopy} from '../client/src/lib/consultant-copy.ts';
import {chatCopy} from '../client/src/lib/chat-copy.ts';
const {chromium}=createRequire(import.meta.url)('playwright');
const origin=process.argv[2]; assert.equal(new URL(origin).hostname,'127.0.0.1');
const folder='.artifacts/consultant-readiness'; await mkdir(folder,{recursive:true});
const result={sourceRelease:await(await fetch(origin+'/release.json')).json(),realModel:false,physicalDevice:false,externalRequests:0,intakePosts:0,mailActions:0,languages:[],passed:false};
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE});
try {
 for(const lang of ['ka','en','ru']) {
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await context.route('**/*',async route=>{
   const request=route.request();
   if(new URL(request.url()).origin!==origin){result.externalRequests++;return route.abort();}
   if(request.method()==='POST' && !request.url().endsWith('/api/chat')) result.intakePosts++;
   return route.continue();
  });
  const page=await context.newPage(),prefix=lang==='ka'?'':'/'+lang,c=chatCopy(lang),ui=consultantCopy[lang];
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+prefix+'/');
  await page.waitForFunction(()=>document.documentElement.dataset.appReady==='true');
  assert.equal(await page.evaluate(()=>document.activeElement.tagName),'BODY');
  await page.keyboard.press('Tab');assert.ok(await page.locator('.skip-link').evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>document.activeElement.id),'main-content');
  // Focus and native disclosure reveal deferred content, retaining keyboard use.
  await page.locator('.site-faq summary').first().focus();await page.keyboard.press('Enter');
  assert.ok(await page.locator('.site-faq details').first().evaluate(el=>el.open));
  await page.locator('#services-overview a').first().focus();await page.keyboard.press('Enter');
  await page.waitForURL(/services\/accounting$/);
  await page.waitForFunction(()=>document.activeElement.id==='main-content');
  assert.equal(await page.locator('h1').count(),1);
  await page.locator('#assist-chat-launcher').click();const d=page.getByRole('dialog');
  async function ask(text){await d.getByLabel(c.question,{exact:true}).fill(text);await d.getByRole('button',{name:c.send,exact:true}).click();await d.locator('[data-answer-complete="true"]').waitFor();}
  await ask({ka:'ბუღალტერია თუ იურიდიული მომსახურება?',en:'Accounting or legal services?',ru:'Бухгалтерия или юридические услуги?'}[lang]);
  assert.equal(await d.locator('.assist-chat-basis').innerText(),ui.basis.clarification);
  await d.getByRole('button',{name:pageSeo('/services/tax',lang).label,exact:true}).click();
  await d.locator('.assist-chat-specialist').waitFor();
  assert.equal(await d.locator('.assist-chat-basis').innerText(),ui.basis.source);
  await d.locator('.assist-chat-specialist').scrollIntoViewIfNeeded();
  await page.screenshot({path:folder+`/${lang}-tax-390.png`});
  await ask('???'); assert.equal(await d.locator('.assist-chat-basis').innerText(),ui.basis.unverified);
  await page.keyboard.press('Escape');
  const selection={industry:'retail',services:['bookkeeping','tax-advice']},input={industry:'trade',documents:100,employees:2,vat:false,type:'monthly'};
  await page.goto(origin+prefix+calculatorHref('/calculator',input,selection));
  await page.locator('#assist-chat-launcher').click();
  await d.getByRole('heading',{name:ui.lastEstimate,exact:true}).waitFor();
  const estimate=calculateDemoEstimate(input);assert.equal(estimate.kind,'range');
  assert.ok((await d.locator('.assist-chat-estimate').innerText()).includes(`${estimate.low.toLocaleString(lang)}–${estimate.high.toLocaleString(lang)} GEL`));
  await d.getByRole('button',{name:c.preview,exact:true}).click();
  const edit=d.getByLabel(c.edit,{exact:true});await edit.fill('Synthetic reviewed scope: retail bookkeeping and tax consultation.');
  const mail=d.getByRole('link',{name:c.openMail,exact:true}),href=await mail.getAttribute('href');
  assert.ok(href.startsWith('mailto:info@assist.ge?'));
  assert.equal(new URL(href).searchParams.get('body'),'Synthetic reviewed scope: retail bookkeeping and tax consultation.');
  for(const width of [320,390,768,1440]) {
   await page.setViewportSize({width,height:844});
   assert.equal(await d.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
   await edit.scrollIntoViewIfNeeded();await page.screenshot({path:folder+`/${lang}-draft-${width}.png`});
  }
  await page.setViewportSize({width:320,height:844});await page.addStyleTag({content:'html{font-size:200%!important}'});
  assert.equal(await d.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
  await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.id),'assist-chat-launcher');
  assert.deepEqual(errors,[]);result.languages.push(lang);await context.close();
 }
 assert.equal(result.externalRequests,0);assert.equal(result.intakePosts,0);result.passed=true;
}finally{await browser.close();await writeFile(folder+'/result.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));}
