import {createHash} from 'node:crypto';
import {z} from '../../src/shared/validation';
import {serviceIds} from '../../src/shared/selection';
import {localizedPath,siteLanguages} from '../../src/shared/localization';
import {publicPaths} from '../../src/shared/seo-meta';
import {inquiryEvent,type InquiryEvent} from './contracts';

// Offline contract only: no router, tracker, cookie, storage, network or SDK.
// The fixture discriminator prevents this proposal being called a live adapter.
const campaignId=z.string().regex(/^[a-z][a-z0-9-]{0,47}$/);
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value=>{
 const date=new Date(value+'T00:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
});
const campaign=z.object({
 mode:z.literal('fixture'),id:campaignId,source:z.literal('assist-marketing-studio'),
 medium:z.enum(['email','social','search','partner','ai-referral']),
 destination:z.string().refine(value=>publicPaths.includes(value)),language:z.enum(siteLanguages),
 owner:campaignId,approval:campaignId,approvedOn:day,expiresOn:day,
}).strict().refine(value=>value.approvedOn<=value.expiresOn);
const registry=z.array(campaign).max(100).refine(value=>new Set(value.map(c=>c.id)).size===value.length);
export type Campaign=z.infer<typeof campaign>;
function approvedCampaigns(value:unknown,onDate:string){
 day.parse(onDate);return registry.parse(value).filter(c=>c.approvedOn<=onDate&&onDate<=c.expiresOn);
}
function findCampaign(value:unknown,id:string,onDate:string){
 const selected=approvedCampaigns(value,onDate).find(c=>c.id===id);
 if(!selected)throw Error('CAMPAIGN_NOT_APPROVED');return selected;
}
export function buildCampaignLink(campaigns:unknown,id:string,onDate:string){
 const c=findCampaign(campaigns,id,onDate);
 const query=new URLSearchParams({utm_source:c.source,utm_medium:c.medium,utm_campaign:c.id});
 return localizedPath(c.destination,c.language)+'?'+query;
}
// Return only an allowlisted registry ID, never raw UTM/referrer/query content.
export function readCampaignAttribution(search:string,campaigns:unknown,onDate:string):string|null{
 if(search.length>2048)return null;
 const query=new URLSearchParams(search),keys=['utm_source','utm_medium','utm_campaign'];
 if(Array.from(query.keys()).some(key=>key.startsWith('utm_')&&!keys.includes(key))||keys.some(key=>query.getAll(key).length!==1))return null;
 const c=approvedCampaigns(campaigns,onDate).find(c=>c.id===query.get('utm_campaign'));
 return c&&c.source===query.get('utm_source')&&c.medium===query.get('utm_medium')?c.id:null;
}

const event=z.object({
 id:z.string().uuid(),time:z.string().datetime(),
 name:z.enum(['service_selected','calculator_used','consultation_started','draft_opened','contact_selected','inquiry_saved']),
 language:z.enum(siteLanguages),campaignId:campaignId.nullable(),
 services:z.array(z.enum(serviceIds)).max(serviceIds.length).refine(v=>new Set(v).size===v.length).optional(),
 contactMethod:z.enum(['email','form']).optional(),saved:inquiryEvent.optional(),
}).strict().superRefine((value,ctx)=>{
 if(value.name==='inquiry_saved'){
  if(!value.saved||value.id!==value.saved.id||value.time!==value.saved.time||
    (value.services&&JSON.stringify(value.services)!==JSON.stringify(value.saved.data.services)))ctx.addIssue({code:'custom',message:'SAVED_OUTBOX_PROOF_REQUIRED'});
 }else if(value.saved)ctx.addIssue({code:'custom',message:'UNEXPECTED_SAVED_PROOF'});
 if((value.name==='contact_selected')!==Boolean(value.contactMethod))ctx.addIssue({code:'custom',message:'CONTACT_METHOD_REQUIRED_ONLY_FOR_CONTACT_EVENT'});
});
const policy=z.discriminatedUnion('mode',[
 z.object({mode:z.literal('disabled')}).strict(),
 z.object({mode:z.literal('fixture'),analyticsConsent:z.boolean(),intakeEnabled:z.boolean(),onDate:day}).strict(),
]);
export type MarketingEvent=z.infer<typeof event>;
export type MarketingPolicy=z.infer<typeof policy>;
type Aggregate={day:string;name:MarketingEvent['name'];language:MarketingEvent['language'];campaignId:string|null;count:number};

// Call only after reading the EXISTING committed outbox, not after draft/POST start.
// A schema-valid object alone is not database proof: there is no public endpoint
// accepting this object and it must never be supplied by browser analytics.
export function savedMarketingEvent(saved:InquiryEvent,language:MarketingEvent['language'],campaignId:string|null):MarketingEvent{
 const proof=inquiryEvent.parse(saved);
 return event.parse({id:proof.id,time:proof.time,name:'inquiry_saved',language,campaignId,services:proof.data.services,saved:proof});
}
export function summarizeMarketingEvents(value:unknown,campaigns:unknown,options:MarketingPolicy={mode:'disabled'}){
 const config=policy.parse(options);
 if(config.mode==='disabled'||!config.analyticsConsent)return {version:'assist-marketing-1',mode:'disabled' as const,rows:[] as Aggregate[]};
 // Expiry stops new links/attribution, but does not erase valid historical counts.
 const approved=registry.parse(campaigns),events=z.array(event).max(1000).parse(value);
 const seen=new Map<string,string>(),savedRequests=new Map<number,string>(),groups=new Map<string,Aggregate>();
 for(const e of events){
  const eventDay=e.time.slice(0,10);
  if(eventDay>config.onDate)throw Error('FUTURE_MARKETING_EVENT');
  if(e.campaignId){
   const c=approved.find(c=>c.id===e.campaignId&&c.approvedOn<=eventDay&&eventDay<=c.expiresOn);
   if(!c)throw Error('CAMPAIGN_NOT_APPROVED');
  }
  if(e.saved&&!config.intakeEnabled)throw Error('INTAKE_NOT_ACCEPTED');
  const fingerprint=createHash('sha256').update(JSON.stringify(e)).digest('hex'),previous=seen.get(e.id);
  if(previous){if(previous!==fingerprint)throw Error('MARKETING_EVENT_CONFLICT');continue;}
  seen.set(e.id,fingerprint);
  if(e.saved){
   const existing=savedRequests.get(e.saved.data.requestId);
   if(existing&&existing!==e.id)throw Error('DUPLICATE_SAVED_REQUEST_EVENT');
   savedRequests.set(e.saved.data.requestId,e.id);
  }
  const key=JSON.stringify([eventDay,e.name,e.language,e.campaignId]),row=groups.get(key);
  if(row)row.count++;else groups.set(key,{day:eventDay,name:e.name,language:e.language,campaignId:e.campaignId,count:1});
 }
 // Export daily aggregate counts only. Internal replay IDs/proofs never leave.
 return {version:'assist-marketing-1',mode:'fixture' as const,rows:Array.from(groups.entries()).sort(([a],[b])=>a.localeCompare(b)).map(([,row])=>row)};
}
