import assert from 'node:assert/strict';
const limits={performance:95,tbt:200,lcp:2500,cls:.1};
const median=values=>[...values].sort((a,b)=>a-b)[1];
const passes=r=>r.performance>=limits.performance&&r.tbt<=limits.tbt&&r.lcp<=limits.lcp&&r.cls<=limits.cls;
export function summarizeLighthouse(reports){
 assert.equal(reports.length,3,'Retain exactly the configured three runs; do not select the best results');
 const first=reports[0].report;const settings=r=>JSON.stringify({url:r.finalDisplayedUrl??r.finalUrl,formFactor:r.configSettings.formFactor,throttlingMethod:r.configSettings.throttlingMethod,throttling:r.configSettings.throttling});
 assert.equal(first.configSettings.formFactor,'mobile');
 const runs=reports.map(({file,sha256,report:r},index)=>{
  assert.equal(settings(r),settings(first),'Do not mix URLs/devices/throttling between runs');
  assert.equal(r.environment?.hostUserAgent??null,first.environment?.hostUserAgent??null,'Do not mix browser versions');
  assert.ok(!r.runtimeError,'A failed Lighthouse run must not be discarded');
  const metrics={performance:100*r.categories.performance.score,tbt:r.audits['total-blocking-time'].numericValue,lcp:r.audits['largest-contentful-paint'].numericValue,cls:r.audits['cumulative-layout-shift'].numericValue};
  for(const value of Object.values(metrics))assert.ok(Number.isFinite(value)&&value>=0,'Missing/invalid measurements');
  assert.ok(metrics.performance<=100);
  return {ordinal:index+1,file,sha256,...metrics,mainthreadMs:r.audits['mainthread-work-breakdown']?.numericValue??null,bootupMs:r.audits['bootup-time']?.numericValue??null,benchmarkIndex:r.environment?.benchmarkIndex??null,allTargetsPassed:passes(metrics)};
 });
 const medians=Object.fromEntries(Object.keys(limits).map(key=>[key,median(runs.map(r=>r[key]))]));
 return {schemaVersion:1,limits,aggregation:'median of all3; no warmup/discard',browser:first.environment?.hostUserAgent??null,runs,medians,medianTargetsPassed:passes(medians),individualOutliers:runs.filter(r=>!r.allTargetsPassed).map(r=>r.ordinal),windowsOrPhysicalDeviceConfirmed:false};
}
