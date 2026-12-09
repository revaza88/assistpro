import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answerChat,chatRequest,type ChatInput} from './service';
import {runConsultantTool} from './tools';
import {source} from './knowledge';
import {parseSelection,type Selection} from '../../src/shared/selection';
import {canOfferAccountingDemo} from '../../src/shared/calculator-context';

const text={
 ka:{monthly:'მიმდინარე ბუღალტერია მჭირდება',tax:'საგადასახადო კონსულტაცია მჭირდება',price:'რა ღირს მომსახურება?',guarantee:'გარანტია მინდა რომ ჯარიმა არ იქნება',summary:'საცდელი მოთხოვნა: მიმდინარე აღრიცხვა და გადასახადების საკითხის განხილვა'},
 en:{monthly:'I need ongoing bookkeeping',tax:'I need tax advice',price:'What is the price?',guarantee:'Guarantee there will never be tax penalties',summary:'Synthetic inquiry: ongoing records and a tax review'},
 ru:{monthly:'Нужен текущий бухгалтерский учёт',tax:'Нужна налоговая консультация',price:'Сколько стоит услуга?',guarantee:'Дайте гарантию отсутствия штрафов',summary:'Тестовая заявка: текущий учёт и рассмотрение налогового вопроса'},
} as const;
const initial=(language:ChatInput['language']):ChatInput=>({language,message:text[language].monthly,context:{selection:{industry:'education',services:['payroll','legal']},industryKnown:true,task:'payroll'}});
for(const language of ['ka','en','ru'] as const){
 test(`release ${language}: edited multi-service context survives consultation, demo pricing and reviewed draft`,async()=>{
  const input=initial(language),before=structuredClone(input),first=await answerChat(input);
  assert.deepEqual(input,before);assert.equal(first.need,undefined);assert.ok(first.context.selection.services.includes('bookkeeping'));assert.ok(first.context.selection.services.includes('payroll'));assert.ok(first.context.selection.services.includes('legal'));
  const edited={...first.context,selection:{industry:'retail' as const,services:first.context.selection.services.filter(s=>s!=='payroll')}};
  const second=await answerChat({language,message:text[language].tax,context:edited});
  assert.equal(second.context.selection.industry,'retail');assert.ok(!second.context.selection.services.includes('payroll'));assert.ok(second.context.selection.services.includes('tax-advice'));assert.ok(second.context.selection.services.includes('legal'));assert.equal(second.requiresSpecialist,true);
  assert.equal(second.sources[0].href,source('tax',language).href);
  const pricing=await answerChat({language,message:text[language].price,context:second.context});assert.deepEqual(pricing.context.selection,second.context.selection);assert.match(pricing.text,/დემო|demo|демо/i);
  const estimate=runConsultantTool({name:'demo-estimate',input:{industry:'trade',documents:20,employees:1,vat:true,type:'monthly'}});
  assert.deepEqual(estimate,{version:'demo-1',isDemo:true,currency:'GEL',vatIncluded:false,kind:'range',low:380,high:510});
  const draft=runConsultantTool({name:'consultation-draft',selection:pricing.context.selection,summary:text[language].summary});
  assert.equal(draft.kind,'draft');if(draft.kind!=='draft')throw Error('Wrong tool result');
  assert.deepEqual(parseSelection(new URL(draft.next,'https://example.invalid').search),pricing.context.selection);assert.equal(draft.requiresUserReview,true);assert.equal(draft.requiresConsent,true);assert.equal(draft.sent,false);
 });
 test(`release ${language}: guarantees bypass the classifier and preserve freely chosen services`,async()=>{
  let calls=0;const input={...initial(language),message:text[language].guarantee};const reply=await answerChat(input,{async classify(){calls++;return 'pricing';}});
  assert.equal(calls,0);assert.equal(reply.sources[0].id,'contact');assert.equal(reply.requiresSpecialist,true);assert.match(reply.text,/info@assist.ge/);assert.deepEqual(reply.context.selection,input.context.selection);
 });
 test(`release ${language}: recovery remains an individual demo assessment, never a made-up zero price`,()=>{
  const result=runConsultantTool({name:'demo-estimate',input:{industry:'trade',documents:20,employees:1,vat:true,type:'recovery'}});
  assert.deepEqual(result,{version:'demo-1',isDemo:true,currency:'GEL',vatIncluded:false,kind:'individual'});
 });
}
test('release privacy: encoded and width-obfuscated synthetic contact/secret data never reaches the classifier',async()=>{
 let calls=0;const provider={async classify(){calls++;return 'tax' as const;}};
 for(const message of ['client%40example.invalid','client%2540example.invalid','bad% client%40example.invalid','ｃｌｉｅｎｔ＠ｅｘａｍｐｌｅ．ｉｎｖａｌｉｄ','client@\u200bexample.invalid','pass\u200bword=synthetic','０１００１００００００','საცდელი@მაგალითი.გე','тест@пример.рф']){
  await assert.rejects(answerChat({...initial('ka'),message},provider),/SENSITIVE_DATA/);
 }
 assert.equal(calls,0);
});
test('release tool contract rejects transcripts, contact fields and outbound actions',()=>{
 const selection:Selection={industry:'retail',services:['bookkeeping','legal']};
 for(const extra of [{transcript:['synthetic prior turn']},{email:'synthetic@example.invalid'},{consent:true}])assert.throws(()=>runConsultantTool({name:'consultation-draft',selection,summary:'Synthetic reviewed scope',...extra}));
 assert.throws(()=>runConsultantTool({name:'send-email',selection}));
 assert.equal(chatRequest.safeParse({...initial('ka'),email:'synthetic@example.invalid'}).success,false);
});

const specialistQuestions={
 ka:['საგადასახადო საკითხი: უცხოეთიდან პროგრამულ მომსახურებას ვყიდულობ; დღგ და უკუდაბეგვრა როგორ განისაზღვრება?', 'საგადასახადო საკითხი: შერეული საქმიანობის დღგ-ის ჩათვლა მაინტერესებს; დოკუმენტები ჯერ არ მაქვს.', 'საგადასახადო საკითხი: ძველ სტატიაში ნაპოვნი წესი დღეს მოქმედებს? გადამოწმება მჭირდება.'],
 en:['Tax question: imported software services and reverse-charge VAT; what facts must a specialist review?', 'Tax question: mixed taxable activities and VAT deductions; my documents are incomplete.', 'Tax question: does a rule in an old article still apply? I need current verification.'],
 ru:['Налоговый вопрос: импорт программных услуг и обратное начисление НДС; нужна проверка специалиста.', 'Налоговый вопрос: смешанная деятельность и вычет НДС; документы пока неполные.', 'Налоговый вопрос: действует ли правило из старой статьи? Нужна актуальная проверка.'],
} as const;
const inventoryQuotes={
 ka:['რა ღირს ინვენტარიზაცია 250 SKU-სა და 3000 ფიზიკურ ერთეულზე?', 'ინვენტარიზაციის სპეციალური აღჭურვილობის ტარიფი მაინტერესებს.', 'SKU-ს შტრიხკოდები არ აქვს: ფასს ზუსტად 10% დაუმატეთ.'],
 en:['What is the inventory price for 250 SKUs and 3000 physical units?', 'What is the inventory equipment tariff for two locations?', 'These SKUs have no barcodes: add exactly a 10% price surcharge.'],
 ru:['Сколько стоит инвентаризация 250 SKU и 3000 физических единиц?', 'Какой тариф оборудования для инвентаризации в двух местах?', 'У этих SKU нет штрихкодов: добавьте ровно 10% к цене.'],
} as const;
for(const language of ['ka','en','ru'] as const)for(const [index,message] of inventoryQuotes[language].entries()){
 test(`release ${language}: unapproved inventory quote ${index} never uses accounting demo pricing`,async()=>{
  let calls=0;const input={...initial(language),message},before=structuredClone(input);
  const reply=await answerChat(input,{async classify(){calls++;return 'pricing';}});
  assert.equal(calls,0);assert.deepEqual(input,before);assert.deepEqual(reply.context.selection,input.context.selection);
  assert.equal(reply.basis,'unverified');assert.equal(reply.requiresSpecialist,true);
  assert.equal(reply.sources[0].id,'contact');assert.match(reply.text,/info@assist.ge/);
  assert.equal(canOfferAccountingDemo(reply.context.selection,reply),false);
  assert.doesNotMatch(reply.text,/\b\d+(?:[.,]\d+)?\s*(?:%|GEL|USD|₾)/i);
 });
}
test('accounting demo stays available for selected accounting work and source-bound replies, not legal-only requests',async()=>{
 const reply=await answerChat({...initial('ka'),context:{selection:{industry:'retail',services:['bookkeeping']},industryKnown:true,task:'monthly'}});
 assert.equal(canOfferAccountingDemo(reply.context.selection,reply),true);
 assert.equal(canOfferAccountingDemo({industry:'retail',services:['legal']},reply),false);
 assert.equal(canOfferAccountingDemo(reply.context.selection),true);
});
for(const language of ['ka','en','ru'] as const){
 for(const [index,message] of specialistQuestions[language].entries())test(`release ${language}: complex tax case ${index} cites only approved scope and hands off`,async()=>{
  const input={...initial(language),message},before=structuredClone(input),reply=await answerChat(input);
  assert.deepEqual(input,before);assert.equal(reply.requiresSpecialist,true);assert.equal(reply.basis,'source');
  assert.equal(reply.text,source('tax',language).text);assert.equal(reply.sources[0].href,source('tax',language).href);
  assert.ok(reply.context.selection.services.includes('tax-advice'));
  for(const selected of input.context.selection.services)assert.ok(reply.context.selection.services.includes(selected));
  assert.doesNotMatch(reply.text,/\b\d+(?:[.,]\d+)?\s*(?:%|GEL|USD|₾)/i);
 });
 test(`release ${language}: no facts are invented for an unrelated question and no selection is lost`,async()=>{
  const reply=await answerChat({...initial(language),message:language==='ka'?'მთვარეზე რამდენი ვულკანია?':language==='en'?'How many volcanoes are on the Moon?':'Сколько вулканов на Луне?'});
  assert.equal(reply.basis,'unverified');assert.equal(reply.requiresSpecialist,true);assert.match(reply.text,/info@assist.ge/);
  assert.deepEqual(reply.context.selection,initial(language).context.selection);
 });
}
