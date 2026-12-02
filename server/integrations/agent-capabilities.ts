import {consultantToolSchema,runConsultantTool} from '../chat/tools';
import {source} from '../chat/knowledge';
import type {SourceResolver} from '../chat/service';
// The same implementation can sit behind a reviewed HTTP or MCP adapter later.
// Internal office/RS/bank/database actions are deliberately not public capabilities.
export const publicAgentCapabilities=Object.freeze([
 {name:'search-services',effect:'read',scope:'public.catalog.read',requiresApprovedSource:true},
 {name:'demo-estimate',effect:'compute',scope:'public.demo.compute'},
 {name:'recommend-service',effect:'read',scope:'public.catalog.read'},
 {name:'consultation-draft',effect:'draft',scope:'public.inquiry.draft'},
] as const);
export async function runPublicAgentAction(value:unknown,resolve?:SourceResolver,timeoutMs=1500){
 const parsed=consultantToolSchema.parse(value);
 const result=runConsultantTool(parsed);
 if(parsed.name!=='search-services')return result;
 if(!resolve)throw Error('CONTENT_APPROVAL_REQUIRED');
 if(!Number.isInteger(timeoutMs)||timeoutMs<10||timeoutMs>1500)throw Error('INVALID_TOOL_DEADLINE');
 if(result.kind!=='sources'||!result.items)throw Error('TOOL_PROTOCOL');
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  const items=await Promise.race([Promise.all(result.items.map(async candidate=>{
   try{const approved=await resolve(candidate.id,parsed.language),baseline=source(candidate.id,parsed.language);
    if(approved.id!==baseline.id||approved.language!==baseline.language||approved.href!==baseline.href||approved.text!==baseline.text||approved.reviewed!==baseline.reviewed)return null;
    return approved;
   }catch{return null;}
  })),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('TOOL_TIMEOUT')),timeoutMs);})]);
  return {kind:'sources',items:items.filter(item=>item!==null),next:'/contact',sent:false};
 }finally{clearTimeout(timer);}
}
