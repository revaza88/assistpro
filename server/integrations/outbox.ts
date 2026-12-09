import type {Pool,PoolClient} from 'pg';
import {randomUUID} from 'node:crypto';
import {savedInquiryEvent,eventHash,inquiryEvent,fixtureReceipt,type InquiryEvent} from './contracts';
import type {Contact} from '../../src/shared/types';
import {isolatedDatabaseUrl} from '../postgres-test-config';

// The caller's contact transaction owns this insertion. Never commit separately.
export async function enqueueInquiry(client:PoolClient,contact:Contact){
 const event=savedInquiryEvent(contact);
 await client.query(`INSERT INTO assist_intake.integration_outbox(id,request_id,event_type,target,event,fingerprint) VALUES($1,$2,$3,'fixture-operations',$4,$5)`,[event.id,contact.id,event.type,JSON.stringify(event),eventHash(event)]);
}
export interface OperationsAdapter {
 readonly id:'fixture-operations';
 deliver(event:InquiryEvent,signal:AbortSignal):Promise<unknown>;
}
// No network/URL/SDK or background registration. Only a trusted fixture adapter.
export class FixtureOutbox {
 constructor(private pool:Pool,private enabled:()=>boolean=()=>false){}
 async once(adapter:OperationsAdapter,timeoutMs=500){
  if(!this.enabled())return {kind:'disabled'} as const;
  isolatedDatabaseUrl(this.pool.options.connectionString);
  if(adapter.id!=='fixture-operations'||!Number.isInteger(timeoutMs)||timeoutMs<10||timeoutMs>1500)throw Error('UNAPPROVED_INTEGRATION');
  await this.pool.query(`UPDATE assist_intake.integration_outbox SET state='dead_letter',lease=NULL,lease_until=NULL,failure='timeout' WHERE state='processing' AND lease_until<=now() AND attempts>=5`);
  const lease=randomUUID();
  const row=(await this.pool.query(`WITH picked AS(SELECT id FROM assist_intake.integration_outbox WHERE attempts<5 AND next_attempt<=now() AND (state IN('pending','retry') OR(state='processing' AND lease_until<=now())) ORDER BY created_at,id FOR UPDATE SKIP LOCKED LIMIT 1) UPDATE assist_intake.integration_outbox o SET state='processing',attempts=attempts+1,lease=$1,lease_until=now()+interval '30 seconds' FROM picked WHERE o.id=picked.id RETURNING o.*`,[lease])).rows[0];
  if(!row)return {kind:'empty'} as const;
  const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
  try{
   const event=inquiryEvent.parse(row.event);if(event.id!==row.id||event.data.requestId!==row.request_id||event.type!==row.event_type||eventHash(event)!==row.fingerprint)throw Error('INVALID_RECEIPT');
   const result=await Promise.race([adapter.deliver(event,controller.signal),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('TIMEOUT'));},timeoutMs);})]);
   const parsed=fixtureReceipt.safeParse(result);if(!parsed.success||parsed.data.eventId!==row.id||parsed.data.eventHash!==row.fingerprint||parsed.data.externalId!=='fixture:'+row.id)throw Error('INVALID_RECEIPT');
   const settled=await this.pool.query(`UPDATE assist_intake.integration_outbox SET state='delivered_fixture',receipt=$3,lease=NULL,lease_until=NULL,failure=NULL WHERE id=$1 AND lease=$2 AND state='processing'`,[row.id,lease,JSON.stringify(parsed.data)]);
   return {kind:settled.rowCount?'delivered_fixture':'stale',eventId:row.id} as const;
  }catch(error){
   const failure=controller.signal.aborted?'timeout':error instanceof Error&&error.message==='INVALID_RECEIPT'?'invalid_receipt':'unavailable';
   await this.pool.query(`UPDATE assist_intake.integration_outbox SET state=CASE WHEN attempts>=5 THEN 'dead_letter' ELSE 'retry' END,next_attempt=now()+make_interval(secs=>power(2,attempts)::int),lease=NULL,lease_until=NULL,failure=$3 WHERE id=$1 AND lease=$2 AND state='processing'`,[row.id,lease,failure]);
   return {kind:'retry_or_dead_letter',eventId:row.id,failure} as const;
  }finally{clearTimeout(timer);}
 }
}
