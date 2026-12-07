import {test} from 'node:test';
import assert from 'node:assert/strict';
import {baseRuntimeGrants,staffRuntimeGrants} from './lib/runtime-grants.mjs';
import {encryptedFixtureRoundTrip} from './lib/encrypted-fixture.mjs';
import {benchmark,scoreComparison} from './lib/provider-benchmark.ts';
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
