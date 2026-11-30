import {createHash} from 'node:crypto';
import type {Pool,PoolClient} from 'pg';
import {z} from '../../src/shared/validation';
import {knowledge,source,type KnowledgeId} from './knowledge';
import {pageSeo} from '../../src/shared/seo';
import {faqItems} from '../../client/src/lib/faq-copy';
import {requestCopy} from '../../client/src/lib/request-copy';
import {industryIds} from '../../src/shared/selection';
import type {ChatLanguage} from '../../src/shared/chat';
import type {StaffUser} from '../staff/auth';
import {StaffFault} from '../staff/service';
import {hasSensitiveData} from './service';

export function contentCatalog() {
 const rows:{key:string;language:ChatLanguage;kind:string;title:string;text:string;href:string;hash:string}[]=[];
 const add=(key:string,language:ChatLanguage,kind:string,title:string,text:string,href:string)=>rows.push({key,language,kind,title,text,href,hash:createHash('sha256').update(JSON.stringify([key,language,text,href])).digest('hex')});
 for(const language of ['ka','en','ru'] as const){
  for(const item of knowledge.filter(k=>k.language===language))add('knowledge.'+item.id,language,'knowledge',pageSeo(item.href,language).label,item.text,item.href);
  for(const slug of ['accounting','tax','audit','legal','business','hr']){const href='/services/'+slug,m=pageSeo(href,language);add('service.'+slug,language,'service',m.label,m.description,href);}
  for(const [id,q,a] of faqItems(language))add('faq.'+id,language,'faq',q,a,'/faq');
  const labels=requestCopy(language).industryLabels;
  industryIds.forEach((id,i)=>add('industry.'+id,language,'industry',labels[i],labels[i],'/industries'));
 }
 return rows;
}
const draftSchema=z.object({id:z.string().uuid(),key:z.string().max(100),language:z.enum(['ka','en','ru']),text:z.string().trim().min(1).max(1200),reviewDue:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),parent:z.string().uuid().optional()}).strict();
export class ContentWork {
 constructor(readonly pool:Pool){}
 private async manager(c:PoolClient,user:StaffUser){
  const r=(await c.query("SELECT role,active FROM assist_intake.staff_users WHERE id=$1",[user.id])).rows[0];
  if(user.role!=='supervisor'||!r?.active||r.role!==user.role)throw new StaffFault(403,'კონტენტს მართავს უფლებამოსილი ხელმძღვანელი');
 }
 async list(review?:'renewal'|'draft'){return (await this.pool.query(`SELECT r.*,r.review_due::text AS review_date,u.display_name AS owner_name,v.display_name AS reviewer_name FROM assist_intake.content_revisions r JOIN assist_intake.staff_users u ON u.id=r.owner LEFT JOIN assist_intake.staff_users v ON v.id=r.reviewer WHERE ($1::text IS NULL OR ($1='draft' AND r.state='draft') OR ($1='renewal' AND r.state='approved' AND r.review_due<=(now() AT TIME ZONE 'UTC')::date+7)) ORDER BY CASE WHEN r.state='approved' AND r.review_due<=(now() AT TIME ZONE 'UTC')::date+7 THEN 0 ELSE 1 END,r.review_due,r.created_at DESC,r.id LIMIT 150`,[review??null])).rows;}
 async create(user:StaffUser,value:unknown){
  const d=draftSchema.parse(value),entry=contentCatalog().find(e=>e.key===d.key&&e.language===d.language);
  if(!entry)throw new StaffFault(400,'დაუმტკიცებელი წყარო');
  // Existing public safety advice may mention the word "password". Exact source
  // excerpts are trusted data; changed drafts still pass the privacy guard.
  if(/[<>]/.test(d.text)||(d.text!==entry.text&&hasSensitiveData(d.text.replaceAll('info@assist.ge','official contact'))))throw new StaffFault(400,'კონტენტში პირადი მონაცემები ან HTML დაუშვებელია');
  const day=new Date(d.reviewDue+'T00:00:00Z');if(!Number.isFinite(+day)||day.toISOString().slice(0,10)!==d.reviewDue||d.reviewDue<'2000-01-01'||d.reviewDue>'2100-12-31')throw new StaffFault(400,'არასწორი თარიღი');
  const c=await this.pool.connect();try{await c.query('BEGIN');await this.manager(c,user);
   if(d.parent){const p=(await c.query('SELECT content_key,language FROM assist_intake.content_revisions WHERE id=$1',[d.parent])).rows[0];if(!p||p.content_key!==d.key||p.language!==d.language)throw new StaffFault(409,'ვერსიები სხვადასხვა წყაროს ეკუთვნის');}
   const r=await c.query(`INSERT INTO assist_intake.content_revisions(id,content_key,language,text,source_hash,owner,parent,review_due) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(id) DO NOTHING RETURNING id`,[d.id,d.key,d.language,d.text,entry.hash,user.id,d.parent??null,d.reviewDue]);
   if(!r.rowCount){
    const same=(await c.query('SELECT 1 FROM assist_intake.content_revisions WHERE id=$1 AND owner=$2 AND content_key=$3 AND language=$4 AND text=$5 AND source_hash=$6 AND parent IS NOT DISTINCT FROM $7::uuid AND review_due=$8::date',[d.id,user.id,d.key,d.language,d.text,entry.hash,d.parent??null,d.reviewDue])).rowCount;
    if(!same)throw new StaffFault(409,'იგივე ნომერი სხვა ვერსიას ეკუთვნის');
   }else await c.query("INSERT INTO assist_intake.content_events(revision,actor,action) VALUES($1,$2,'create')",[d.id,user.id]);
   await c.query('COMMIT');return d.id;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async act(user:StaffUser,id:string,action:'approve'|'revoke'){
  const c=await this.pool.connect();try{await c.query('BEGIN');await this.manager(c,user);
   // Serializes publication for the same source/locale, including two drafts.
   await c.query('SELECT pg_advisory_xact_lock(71422006)');
   const r=(await c.query('SELECT *,review_due::text AS due FROM assist_intake.content_revisions WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!r)throw new StaffFault(404,'ვერსია ვერ მოიძებნა');
   if(action==='approve'){
    if(r.owner===user.id)throw new StaffFault(403,'საჭიროა დამოუკიდებელი რედაქტორი');
    const entry=contentCatalog().find(e=>e.key===r.content_key&&e.language===r.language);
    const dates=(await c.query("SELECT $1::date>=(now() AT TIME ZONE 'UTC')::date AND $1::date<=(now() AT TIME ZONE 'UTC')::date+366 AS valid",[r.due])).rows[0];
    if(!dates.valid||!entry||entry.hash!==r.source_hash||entry.text!==r.text)throw new StaffFault(409,'საჭიროა მოქმედი წყაროს ფაქტობრივი გადამოწმება და ვადა');
    if(r.state==='approved'){await c.query('COMMIT');return;}
    if(r.state!=='draft')throw new StaffFault(409,'შექმენით ახალი მონახაზი');
    const prior=await c.query("UPDATE assist_intake.content_revisions SET state='superseded' WHERE content_key=$1 AND language=$2 AND state='approved' RETURNING id",[r.content_key,r.language]);
    for(const p of prior.rows)await c.query("INSERT INTO assist_intake.content_events(revision,actor,action) VALUES($1,$2,'supersede')",[p.id,user.id]);
    await c.query("UPDATE assist_intake.content_revisions SET state='approved',reviewer=$2,reviewed_at=clock_timestamp() WHERE id=$1",[id,user.id]);
   }else{if(r.state==='revoked'){await c.query('COMMIT');return;}if(r.state!=='approved')throw new StaffFault(409,'ვერსია აქტიური არ არის');await c.query("UPDATE assist_intake.content_revisions SET state='revoked' WHERE id=$1",[id]);}
   await c.query('INSERT INTO assist_intake.content_events(revision,actor,action) VALUES($1,$2,$3)',[id,user.id,action]);await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async released(id:KnowledgeId,language:ChatLanguage){
  const entry=contentCatalog().find(e=>e.key==='knowledge.'+id&&e.language===language)!;
  const row=(await this.pool.query(`SELECT r.id FROM assist_intake.content_revisions r JOIN assist_intake.staff_users o ON o.id=r.owner JOIN assist_intake.staff_users v ON v.id=r.reviewer WHERE r.content_key=$1 AND r.language=$2 AND r.state='approved' AND r.source_hash=$3 AND r.text=$4 AND r.review_due>=(now() AT TIME ZONE 'UTC')::date AND o.active AND v.active AND o.role='supervisor' AND v.role='supervisor' AND o.id<>v.id`,[entry.key,language,entry.hash,entry.text])).rows[0];
  if(!row)throw Error('CONTENT_NOT_APPROVED');
  return {...source(id,language),version:source(id,language).version+' / '+row.id};
 }
}
