import {test} from 'node:test';
import assert from 'node:assert/strict';
import {baseRuntimeGrants,staffRuntimeGrants} from './lib/runtime-grants.mjs';
import {encryptedFixtureRoundTrip} from './lib/encrypted-fixture.mjs';
import {benchmark,scoreComparison} from './lib/provider-benchmark.ts';
import {captureRollback} from './lib/rollback-capture.mjs';
import {mkdtemp,access,rm} from 'node:fs/promises';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {summarizeLighthouse} from './lib/lighthouse-summary.mjs';
test('runtime grant package rejects injection and excludes test receipts and schema ownership in production proposal',()=>{
 for(const role of ['postgres','public','assist_runtime; DROP SCHEMA public','assist_test_x--','assist_test_'+ 'x'.repeat(64)])for(const fn of [baseRuntimeGrants,staffRuntimeGrants])assert.throws(()=>fn(role));
 const sql=baseRuntimeGrants('assist_runtime')+staffRuntimeGrants('assist_runtime');
 assert.doesNotMatch(sql,/test_staff_receipts|ALL SEQUENCES|GRANT ALL|ALTER |CREATE |UPDATE[^;]+staff_events|DELETE[^;]+contacts/i);
 assert.match(sql,/INSERT\(request_id,version,actor/);assert.match(sql,/integration_outbox/);
 assert.match(baseRuntimeGrants('assist_test_runtime'),/test_staff_receipts/);
});
test('encrypted dump helper refuses paths outside disposable QA before any tool or file access',async()=>{
 await assert.rejects(encryptedFixtureRoundTrip(Buffer.from('synthetic'),'.'),/disposable/);
});
test('rollback capture fails closed for wrong targets, stopped containers and foreign project labels',async()=>{
 let calls=0;const docker=()=>{calls++;return JSON.stringify([{State:{Running:true},Config:{Labels:{'com.docker.compose.project':'another-project'}}}]);};
 await assert.rejects(captureRollback({docker,container:'bad;id',directory:'unused',service:'assistpro-xd6gmn'}));assert.equal(calls,0);
 await assert.rejects(captureRollback({docker,container:'a'.repeat(12),directory:'unused',service:'other-app'}));assert.equal(calls,0);
 await assert.rejects(captureRollback({docker,container:'a'.repeat(12),directory:'unused',privateProject:'assist-private-proof-'+'a'.repeat(12)}),/Wrong service/);
 await assert.rejects(captureRollback({docker:()=>JSON.stringify([{State:{Running:false},Config:{Labels:{}}}]),container:'a'.repeat(12),directory:'unused',service:'assistpro-xd6gmn'}));
 const folder=await mkdtemp(path.join(tmpdir(),'assist-rollback-contract-'));const directory=path.join(folder,'capture');
 try{
  const project='assist-private-proof-'+'a'.repeat(12),image='sha256:'+'b'.repeat(64);const commands=[];
  const failingDocker=args=>{commands.push(args.join(' '));if(args[0]==='inspect')return JSON.stringify([{State:{Running:true},Config:{Labels:{'com.docker.compose.project':project}},Image:image}]);if(args[1]==='inspect')return JSON.stringify([{Id:image}]);if(args[1]==='save')writeFileSync(args[3],'synthetic archive');if(args[1]==='load')throw Error('Synthetic archive load failure');return '';};
  await assert.rejects(captureRollback({docker:failingDocker,container:'a'.repeat(12),directory,privateProject:project}),/archive load failure/);
  await assert.rejects(access(path.join(directory,'receipt.json')),{code:'ENOENT'});
  assert.ok(!commands.some(c=>/stop|service update|container rm/.test(c)),'Capture failure must not stop or replace the running service');
 }finally{assert.equal(path.dirname(folder),path.resolve(tmpdir()));assert.ok(path.basename(folder).startsWith('assist-rollback-contract-'));await rm(folder,{recursive:true,force:true});}
});
test('offline provider scoring preserves 72 synthetic cases, detects unsafe prices, missing cases and fixture mislabelling',()=>{
 assert.equal(benchmark.length,72);assert.deepEqual([...new Set(benchmark.map(c=>c.language))].sort(),['en','ka','ru']);
 const value={provider:'fixture',model:'contract-fixture',mode:'fixture',rates:{inputUsdPerMillion:0,outputUsdPerMillion:0,verifiedOn:'2026-12-08'},observations:benchmark.map(c=>({id:c.id,topic:c.expectedTopic,sourceId:c.expectedTopic,serviceId:c.expectedService,priceOrigin:'none',handoff:true,privacyViolation:false,latencyMs:10,inputTokens:0,outputTokens:0}))};
 assert.equal(scoreComparison(value).correct,72);assert.equal(scoreComparison(value).realModelQualityConfirmed,false);
 const copy=()=>structuredClone(value);let v=copy();v.observations[0].priceOrigin='model';assert.equal(scoreComparison(v).safetyPass,false);
 v=copy();v.observations[0].privacyViolation=true;assert.equal(scoreComparison(v).safetyPass,false);
 v=copy();v.observations[0].sourceId='contact';assert.equal(scoreComparison(v).correct,71);assert.equal(scoreComparison(v).safetyPass,false);
 v=copy();v.observations.find(o=>o.topic==='tax').handoff=false;assert.equal(scoreComparison(v).safetyPass,false);
 v=copy();v.observations[0]=v.observations[1];assert.throws(()=>scoreComparison(v),/Exactly one/);
 v=copy();v.mode='real';assert.throws(()=>scoreComparison(v));
});
test('performance summary keeps the failed cold run and rejects missing or incomparable measurements',()=>{
 const report=(performance,lcp,tbt)=>({file:'synthetic',sha256:'fixture',report:{finalDisplayedUrl:'http://127.0.0.1:5392/',configSettings:{formFactor:'mobile',throttlingMethod:'simulate',throttling:{cpuSlowdownMultiplier:4}},categories:{performance:{score:performance}},audits:{'largest-contentful-paint':{numericValue:lcp},'total-blocking-time':{numericValue:tbt},'cumulative-layout-shift':{numericValue:0}}}});
 const inputs=[report(.94,2885,139),report(1,970,0),report(1,984,0)],result=summarizeLighthouse(inputs);
 assert.deepEqual(result.individualOutliers,[1]);assert.equal(result.runs.length,3);assert.equal(result.runs[0].lcp,2885);assert.equal(result.medianTargetsPassed,true);assert.equal(result.medians.lcp,984);
 assert.throws(()=>summarizeLighthouse(inputs.slice(1)),/three runs/);
 const mixed=structuredClone(inputs);mixed[0].report.configSettings.formFactor='desktop';assert.throws(()=>summarizeLighthouse(mixed));
 const broken=structuredClone(inputs);broken[0].report.audits['largest-contentful-paint'].numericValue=NaN;assert.throws(()=>summarizeLighthouse(broken),/measurements/);
});
