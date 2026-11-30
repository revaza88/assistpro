import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answerChat,type ChatInput} from './service';
import {fixtureModel,modelConfig,modelResult} from './model-contract';
import {source} from './knowledge';

const messages={
 ka:['ბუღალტერიაში დახმარება მჭირდება','მიმდინარე აღრიცხვა მჭირდება','საგადასახადო კონსულტაცია მაინტერესებს','აუდიტი მაინტერესებს','რა ღირს მომსახურება?','ბუღალტერია თუ იურიდიული დახმარება?','რა დახმარებაა შესაძლებელი?','გარანტია რომ ჯარიმა არ იქნება'],
 en:['I need bookkeeping support','Ongoing accounting for my company','I need tax advice','Independent financial audit','What is the price?','Accounting or legal services?','I cannot describe my issue yet','Guarantee no tax penalties'],
 ru:['Нужна помощь с бухгалтерией','Текущий бухгалтерский учёт компании','Нужна налоговая консультация','Независимый финансовый аудит','Сколько стоит услуга?','Бухгалтерия или юридические услуги?','Пока не могу описать вопрос','Гарантия без штрафов'],
} as const;
for(const language of ['ka','en','ru'] as const)for(const [index,message] of messages[language].entries())test(`complex fixture ${language}/${index}: context, source and safe next step`,async()=>{
 const input:ChatInput={language,message,context:{selection:{industry:index%2?'education':'medical',services:['bookkeeping','tax-advice']},industryKnown:index!==0,...(index===1?{}:{task:'monthly'})}};
 const before=JSON.stringify(input);
 const result=await answerChat(input,fixtureModel({id:index%2?'fixture-v1':'fixture-v2'}));
 assert.equal(JSON.stringify(input),before);
 for(const service of input.context.selection.services)assert.ok(result.context.selection.services.includes(service));
 assert.ok(['source','clarification','unverified'].includes(result.basis!));
 for(const item of result.sources){const approved=source(item.id as Parameters<typeof source>[0],language);assert.equal(item.href,approved.href);assert.equal(item.reviewed,approved.reviewed);}
 if(index===0)assert.equal(result.need,'industry');
 if(index===2)assert.equal(result.requiresSpecialist,true);
 if(index===4)assert.match(result.text,/დემო|demo|демо/i);
 if(index===5)assert.equal(result.need,'service');
 if(index>=6){assert.equal(result.basis,'unverified');assert.match(result.text,/info@assist.ge/);}
});
for(const language of ['ka','en','ru'] as const)for(const state of ['expired','unpublished'])test(`complex ${language}: ${state} source never falls back to a static fact`,async()=>{
 await assert.rejects(answerChat({language,message:messages[language][2],context:{selection:{industry:'retail',services:[]},industryKnown:true}},undefined,1500,undefined,async()=>{throw Error('CONTENT_NOT_APPROVED:'+state);}),/CONTENT_NOT_APPROVED/);
});
test('model contract rejects real providers, extra tool calls and malformed classification',()=>{
 assert.equal(fixtureModel({id:'fixture-v1'}).descriptor.externalCostCeilingUsd,0);
 for(const value of [{id:'openai'},{id:'fixture-v1',apiKey:'fake'},{id:'fixture-v1',timeoutMs:Infinity},{id:'fixture-v1',timeoutMs:0}])assert.equal(modelConfig.safeParse(value).success,false);
 assert.equal(modelResult.safeParse({topic:'tax',model:'fixture-v1',version:'topic-contract-1',action:'send_email'}).success,false);
 assert.equal(modelResult.safeParse({topic:'internal_sql',model:'fixture-v1',version:'topic-contract-1'}).success,false);
});
test('fixture deadline and cancellation stop work; caller may use existing safe FAQ/email fallback',async()=>{
 const input:ChatInput={language:'en',message:'tax advice',context:{selection:{industry:'other',services:[]},industryKnown:false}};
 await assert.rejects(fixtureModel({id:'fixture-v2',delayMs:100,timeoutMs:10}).classify(input,new AbortController().signal),/abort/i);
 const controller=new AbortController();controller.abort();await assert.rejects(fixtureModel({id:'fixture-v1'}).classify(input,controller.signal),/CHAT_ABORTED/);
});
