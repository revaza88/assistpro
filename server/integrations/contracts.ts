import {z} from '../../src/shared/validation';
import {industryIds,serviceIds} from '../../src/shared/selection';
import {createHash,randomUUID} from 'node:crypto';
import type {Contact} from '../../src/shared/types';
import {postgresTestConfig} from '../postgres-test-config';
import {staffPilotConfig} from '../staff/config';

export function integrationMode(env=process.env){
 if(!env.INTEGRATION_MODE||env.INTEGRATION_MODE==='disabled')return 'disabled' as const;
 if(env.INTEGRATION_MODE!=='fixture'||!postgresTestConfig(env)||!staffPilotConfig(env))throw Error('INTEGRATION_REQUIRES_ISOLATED_STAFF_FIXTURE');
 return 'fixture' as const;
}
// CloudEvents1.0 JSON envelope; pointer/context only, no contact or conversation.
export const inquiryEvent=z.object({
 specversion:z.literal('1.0'),id:z.string().uuid(),source:z.literal('urn:assist:website:private-pilot'),
 type:z.literal('ge.assist.inquiry.saved.v1'),subject:z.string().regex(/^inquiries\/[1-9][0-9]*$/),
 time:z.string().datetime(),datacontenttype:z.literal('application/json'),
 data:z.object({requestId:z.number().int().positive().max(2147483647),revision:z.literal(1),industry:z.enum(industryIds),services:z.array(z.enum(serviceIds)).max(serviceIds.length).refine(v=>new Set(v).size===v.length)}).strict(),
}).strict().refine(e=>e.subject==='inquiries/'+e.data.requestId);
export type InquiryEvent=z.infer<typeof inquiryEvent>;
export function eventHash(event:unknown){return createHash('sha256').update(JSON.stringify(inquiryEvent.parse(event))).digest('hex');}
export function savedInquiryEvent(contact:Contact):InquiryEvent{
 return inquiryEvent.parse({specversion:'1.0',id:randomUUID(),source:'urn:assist:website:private-pilot',type:'ge.assist.inquiry.saved.v1',subject:'inquiries/'+contact.id,time:contact.createdAt.toISOString(),datacontenttype:'application/json',data:{requestId:contact.id,revision:1,industry:contact.industry??'other',services:contact.services??[]}});
}
export const fixtureReceipt=z.object({mode:z.literal('fixture'),eventId:z.string().uuid(),eventHash:z.string().regex(/^[a-f0-9]{64}$/),externalId:z.string().regex(/^fixture:[a-f0-9-]{36}$/),acceptedAt:z.string().datetime()}).strict();
