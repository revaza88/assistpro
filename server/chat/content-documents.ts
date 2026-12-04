import {createHash} from 'node:crypto';
import type {Pool,PoolClient} from 'pg';
import {z} from '../../src/shared/validation';
import type {StaffUser} from '../staff/auth';
import {StaffFault} from '../staff/service';
import {hasSensitiveData} from './service';

export const documentDraft=z.object({id:z.string().uuid(),language:z.enum(['ka','en','ru']),title:z.string().trim().min(1).max(160),text:z.string().trim().min(1).max(16000),sourceUrl:z.string().max(1000).url(),reviewDue:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),parent:z.string().uuid().optional()}).strict();
export function validateDocument(value:unknown){
 const d=documentDraft.parse(value),u=new URL(d.sourceUrl),day=new Date(d.reviewDue+'T00:00:00Z');
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||u.hostname==='localhost'||!u.hostname.includes('.')||/^\[|^[\d.]+$/.test(u.hostname))throw new StaffFault(400,'მიუთითეთ საჯარო HTTPS წყარო პარამეტრების გარეშე');
 if(!Number.isFinite(+day)||day.toISOString().slice(0,10)!==d.reviewDue||d.reviewDue<'2000-01-01'||d.reviewDue>'2100-12-31')throw new StaffFault(400,'შეამოწმეთ თარიღი');
 let decodedSource:string;try{decodedSource=decodeURIComponent(d.sourceUrl);}catch{throw new StaffFault(400,'არასწორი წყაროს ბმული');}
 if(Buffer.byteLength(d.text,'utf8')>32000||/[<>\x00-\x08\x0b\x0c\x0e-\x1f]/.test(d.text)||hasSensitiveData(d.text.replaceAll('info@assist.ge','official contact'))||hasSensitiveData(d.title)||hasSensitiveData(decodedSource.replaceAll('info@assist.ge','official contact')))throw new StaffFault(400,'მხოლოდ საჯარო ტექსტი; პირადი მონაცემები ან HTML დაუშვებელია');
 return d;
}
export class ContentDocuments {
 constructor(readonly pool:Pool){}
 private async manager(c:PoolClient,u:StaffUser){const r=(await c.query('SELECT role,active FROM assist_intake.staff_users WHERE id=$1',[u.id])).rows[0];if(u.role!=='supervisor'||!r?.active||r.role!==u.role)throw new StaffFault(403,'წვდომა შეზღუდულია');}
 async list(){return (await this.pool.query(`SELECT d.*,d.review_due::text AS due,u.display_name owner_name,r.display_name reviewer_name FROM assist_intake.content_documents d JOIN assist_intake.staff_users u ON u.id=d.owner LEFT JOIN assist_intake.staff_users r ON r.id=d.reviewer ORDER BY created_at DESC,id LIMIT 50`)).rows;}
 async create(user:StaffUser,value:unknown){
  const d=validateDocument(value),fingerprint=createHash('sha256').update(JSON.stringify(d)).digest('hex'),c=await this.pool.connect();
  try{await c.query('BEGIN');await this.manager(c,user);if(d.parent){const parent=(await c.query('SELECT language,source_url FROM assist_intake.content_documents WHERE id=$1',[d.parent])).rows[0];if(!parent||parent.language!==d.language||parent.source_url!==d.sourceUrl)throw new StaffFault(409,'შეუსაბამო წინა ვერსია');}
   const inserted=await c.query('INSERT INTO assist_intake.content_documents(id,language,title,text,source_url,fingerprint,owner,parent,review_due) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(id) DO NOTHING RETURNING id',[d.id,d.language,d.title,d.text,d.sourceUrl,fingerprint,user.id,d.parent??null,d.reviewDue]);
   if(!inserted.rowCount){const same=(await c.query('SELECT 1 FROM assist_intake.content_documents WHERE id=$1 AND fingerprint=$2 AND owner=$3',[d.id,fingerprint,user.id])).rowCount;if(!same)throw new StaffFault(409,'იგივე ნომერი სხვა ვერსიას ეკუთვნის');}
   else await c.query("INSERT INTO assist_intake.content_document_events(document,actor,action) VALUES($1,$2,'create')",[d.id,user.id]);
   await c.query('COMMIT');return d.id;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async act(user:StaffUser,id:string,action:'approve'|'reject'|'revoke'){
  const c=await this.pool.connect();try{await c.query('BEGIN');await this.manager(c,user);const d=(await c.query('SELECT *,review_due>=(now() AT TIME ZONE \'UTC\')::date AND review_due<=(now() AT TIME ZONE \'UTC\')::date+366 AS current FROM assist_intake.content_documents WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!d)throw new StaffFault(404,'დოკუმენტი ვერ მოიძებნა');
   if(d.owner===user.id&&action!=='revoke')throw new StaffFault(403,'საჭიროა დამოუკიდებელი დამმტკიცებელი');
   if(action==='approve'&&!d.current)throw new StaffFault(409,'ვადა გასულია; შექმენით ახალი ვერსია');
   const state={approve:'approved',reject:'rejected',revoke:'revoked'}[action];
   if(d.state===state){await c.query('COMMIT');return;}
   if((action==='revoke'?d.state!=='approved':d.state!=='draft')||(action==='approve'&&!d.current))throw new StaffFault(409,'მოქმედება ან ვადა არ შეესაბამება დოკუმენტს');
   // Revocation records its actor in the event; preserve who independently
   // approved/rejected the evidence and when that original decision occurred.
   await c.query("UPDATE assist_intake.content_documents SET state=$2,reviewer=CASE WHEN $4='revoke' THEN reviewer ELSE $3 END,reviewed_at=CASE WHEN $4='revoke' THEN reviewed_at ELSE clock_timestamp() END WHERE id=$1",[id,state,user.id,action]);await c.query('INSERT INTO assist_intake.content_document_events(document,actor,action) VALUES($1,$2,$3)',[id,user.id,action]);await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
}
