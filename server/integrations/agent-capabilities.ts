import {consultantToolSchema,runConsultantTool} from '../chat/tools';
// The same implementation can sit behind a reviewed HTTP or MCP adapter later.
// Internal office/RS/bank/database actions are deliberately not public capabilities.
export const publicAgentCapabilities=Object.freeze([
 {name:'search-services',effect:'read',scope:'public.catalog.read'},
 {name:'demo-estimate',effect:'compute',scope:'public.demo.compute'},
 {name:'recommend-service',effect:'read',scope:'public.catalog.read'},
 {name:'consultation-draft',effect:'draft',scope:'public.inquiry.draft'},
] as const);
export function runPublicAgentAction(value:unknown){
 const parsed=consultantToolSchema.parse(value);
 return runConsultantTool(parsed);
}
