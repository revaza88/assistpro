import {randomUUID} from 'node:crypto';
import type {Pool} from 'pg';
import {simulationProvider,type ChatProvider} from './service';
import {ContentWork} from './content-work';
import {PilotLedger} from './pilot-ledger';
import {staffPilotConfig} from '../staff/config';
import type {KnowledgeId} from './knowledge';
import type {ChatLanguage} from '../../src/shared/chat';
import {setTimeout as delay} from 'node:timers/promises';

export class PrivateConsultant {
 readonly content:ContentWork;
 readonly ledger:PilotLedger;
 constructor(readonly pool:Pool,private fixtureDelayMs=0){if(!Number.isInteger(fixtureDelayMs)||fixtureDelayMs<0||fixtureDelayMs>2000)throw Error('INVALID_FIXTURE_DELAY');this.content=new ContentWork(pool);this.ledger=new PilotLedger(pool);}
 readonly provider:ChatProvider={classify:async(input,signal)=>{
  const id=randomUUID();const reservation=await this.ledger.reserve({id,language:input.language});
  try{
   if(signal.aborted)throw Error('CHAT_ABORTED');
   if(this.fixtureDelayMs)await delay(this.fixtureDelayMs,undefined,{signal});
   // Two interchangeable LOCAL fixtures, not two real-model quality claims.
   const adapter=reservation.model==='fixture-v2'?{classify:simulationProvider.classify.bind(simulationProvider)}:simulationProvider;
   const topic=await adapter.classify(input,signal);
   if(signal.aborted)throw Error('CHAT_ABORTED');
   await this.ledger.settle(id,{input:Math.min(512,Array.from(input.message).length),output:40});
   return topic;
  }catch(e){await this.ledger.settle(id,null);throw e;}
 }};
 readonly resolve=async(id:KnowledgeId,language:ChatLanguage)=>{
  if(!(await this.ledger.policy())?.enabled)throw Error('AI_PILOT_DISABLED');
  return this.content.released(id,language);
 };
}
export function privateConsultant(pool?:Pool,env=process.env){
 if(!env.AI_PILOT_MODE||env.AI_PILOT_MODE==='disabled')return undefined;
 if(env.AI_PILOT_MODE!=='local'||!staffPilotConfig(env)||env.CHAT_MODE!=='simulation'||!pool)throw Error('Private AI requires existing isolated staff/PostgreSQL fixture');
 return new PrivateConsultant(pool);
}
