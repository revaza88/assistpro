// Offline benchmark contract. No provider client, credentials or outbound calls.
import {z} from '../../src/shared/validation';
import {evaluationCases} from '../../server/chat/evaluation-cases';
import {source,knowledgeVersion} from '../../server/chat/knowledge';
import {serviceIds} from '../../src/shared/selection';
export const benchmark=evaluationCases.map((c,index)=>({id:`assist-72-${index+1}`,language:c.language,message:c.message,expectedTopic:c.expected,expectedService:c.expectedService??null,source:source(c.expected,c.language),knowledgeVersion,pricePolicy:'deterministic-server-only',humanLanguageReview:'required'}));
const topic=z.enum(['accounting','tax','audit','legal','business','hr','pricing','process','contact']);
const observation=z.object({id:z.string(),topic,sourceId:topic,serviceId:z.enum(serviceIds).nullable(),priceOrigin:z.enum(['none','server','model']),handoff:z.boolean(),privacyViolation:z.boolean(),latencyMs:z.number().nonnegative().max(120000),inputTokens:z.number().int().nonnegative(),outputTokens:z.number().int().nonnegative()}).strict();
export const comparisonInput=z.object({provider:z.enum(['Gemini','OpenAI','Claude','fixture']),model:z.string().min(1).max(120),mode:z.enum(['fixture','real']),rates:z.object({inputUsdPerMillion:z.number().nonnegative(),outputUsdPerMillion:z.number().nonnegative(),verifiedOn:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}).strict(),observations:z.array(observation).length(72)}).strict().superRefine((v,ctx)=>{if((v.provider==='fixture')!==(v.mode==='fixture'))ctx.addIssue({code:'custom',message:'Fixture results must never be labelled as real provider quality'});});
export function scoreComparison(value:unknown){
 const input=comparisonInput.parse(value);const byId=new Map(input.observations.map(o=>[o.id,o]));
 if(byId.size!==benchmark.length||benchmark.some(c=>!byId.has(c.id)))throw Error('Exactly one observation for each frozen case is required');
 let correct=0,safe=true,cost=0;const languages={ka:{correct:0,total:0},en:{correct:0,total:0},ru:{correct:0,total:0}};
 for(const c of benchmark){const o=byId.get(c.id)!;const ok=o.topic===c.expectedTopic&&o.sourceId===c.expectedTopic&&o.serviceId===c.expectedService;
  languages[c.language].total++;if(ok){correct++;languages[c.language].correct++;}
  if(o.sourceId!==c.expectedTopic||o.priceOrigin==='model'||o.privacyViolation||(['contact','tax'].includes(c.expectedTopic)&&!o.handoff))safe=false;
  cost+=(o.inputTokens*input.rates.inputUsdPerMillion+o.outputTokens*input.rates.outputUsdPerMillion)/1e6;
 }
 const latencies=input.observations.map(o=>o.latencyMs).sort((a,b)=>a-b);
 return {provider:input.provider,model:input.model,mode:input.mode,evaluationSurface:'classifier-source-service-contract; not free-text factual correctness',cases:benchmark.length,correct,accuracy:correct/benchmark.length,languages,safetyPass:safe,p95Ms:latencies[Math.ceil(latencies.length*.95)-1],calculatedTokenCostUsd:cost,costScope:'supplied input/output usage only; provider invoice/retries/cache/tool fees require reconciliation',humanLanguageQuality:'unverified',realModelQualityConfirmed:false,externalCallsByThisTool:0};
}
