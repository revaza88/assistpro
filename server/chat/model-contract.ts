import { z } from '../../src/shared/validation';
import { simulationProvider, type ChatInput, type ChatProvider } from './service';
import { setTimeout as delay } from 'node:timers/promises';

// Classifiers suggest topics only. They never author facts, links or actions.
const topic = z.enum(['accounting','tax','audit','legal','business','hr','pricing','process','contact']);
export const modelResult = z.object({topic:topic.nullable(),model:z.enum(['fixture-v1','fixture-v2']),version:z.literal('topic-contract-1')}).strict();
export const modelConfig = z.object({id:z.enum(['fixture-v1','fixture-v2']),timeoutMs:z.number().int().min(10).max(1500).default(1500),delayMs:z.number().int().min(0).max(2000).default(0)}).strict();
export function fixtureModel(value:unknown):ChatProvider & {readonly descriptor:{id:string;version:string;transport:'local';externalCostCeilingUsd:0}} {
 const config=modelConfig.parse(value);
 return {
  descriptor:{id:config.id,version:'topic-contract-1',transport:'local',externalCostCeilingUsd:0},
  async classify(input:ChatInput,outer:AbortSignal){
   const abort=new AbortController();
   const cancel=()=>abort.abort(); outer.addEventListener('abort',cancel,{once:true});
   const timer=setTimeout(()=>abort.abort(),config.timeoutMs);
   try{
    if(outer.aborted)throw Error('CHAT_ABORTED');
    if(config.delayMs)await delay(config.delayMs,undefined,{signal:abort.signal});
    if(abort.signal.aborted)throw Error('CHAT_ABORTED');
    const answer=modelResult.parse({topic:await simulationProvider.classify(input,abort.signal),model:config.id,version:'topic-contract-1'});
    return answer.topic;
   }finally{clearTimeout(timer);outer.removeEventListener('abort',cancel);}
  }
 };
}
