import type {Pool,PoolClient} from 'pg';
import {z} from '../../src/shared/validation';
import type {StaffUser} from '../staff/auth';
import {StaffFault} from '../staff/service';

export const fixtureModels=['fixture-v1','fixture-v2'] as const;
export const fixtureReservation=1536; //512 input×1 +512 output×2 SYNTHETIC micro-USD.
const policySchema=z.object({enabled:z.boolean(),model:z.enum(fixtureModels),dailyMicros:z.number().int().min(0).max(1_000_000_000),monthlyMicros:z.number().int().min(0).max(10_000_000_000),maxCalls:z.number().int().min(1).max(100)}).strict();
const runSchema=z.object({id:z.string().uuid(),language:z.enum(['ka','en','ru'])}).strict();
export class PilotLedger {
 constructor(readonly pool:Pool){}
 private async lock(c:PoolClient){return (await c.query("SELECT * FROM assist_intake.ai_policy WHERE id='consultant' FOR UPDATE")).rows[0];}
 async policy(){return (await this.pool.query("SELECT * FROM assist_intake.ai_policy WHERE id='consultant'")).rows[0];}
 async configure(user:StaffUser,value:unknown){
  const p=policySchema.parse(value),c=await this.pool.connect();try{await c.query('BEGIN');await this.lock(c);
   const who=(await c.query('SELECT role,active FROM assist_intake.staff_users WHERE id=$1',[user.id])).rows[0];if(user.role!=='supervisor'||!who?.active||who.role!=='supervisor')throw new StaffFault(403,'პოლიტიკის მართვა შეზღუდულია');
   const balances=(await c.query(`SELECT kind,max(spent_micros+reserved_micros) AS used FROM assist_intake.ai_periods WHERE (kind='day' AND period=(now() AT TIME ZONE 'UTC')::date) OR (kind='month' AND period=date_trunc('month',now() AT TIME ZONE 'UTC')::date) GROUP BY kind`)).rows;
   if(p.enabled&&balances.some(b=>Number(b.used)>(b.kind==='day'?p.dailyMicros:p.monthlyMicros)))throw new StaffFault(409,'ხარჯი/რეზერვი ახალ ლიმიტს აჭარბებს');
   await c.query(`UPDATE assist_intake.ai_policy SET enabled=$1,model=$2,daily_micros=$3,monthly_micros=$4,max_calls=$5,updated_by=$6,updated_at=clock_timestamp() WHERE id='consultant'`,[p.enabled,p.model,p.dailyMicros,p.monthlyMicros,p.maxCalls,user.id]);
   await c.query('INSERT INTO assist_intake.ai_policy_events(actor,policy) VALUES($1,$2::jsonb)',[user.id,JSON.stringify(p)]);await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async reserve(value:unknown){
  const r=runSchema.parse(value),c=await this.pool.connect();try{await c.query('BEGIN');const p=await this.lock(c);
   if(!p?.enabled)throw Error('AI_PILOT_DISABLED');
   const prior=(await c.query('SELECT * FROM assist_intake.ai_runs WHERE id=$1',[r.id])).rows[0];
   if(prior){if(prior.model!==p.model||prior.language!==r.language)throw Error('AI_RUN_CONFLICT');await c.query('COMMIT');return {...prior,replayed:true};}
   const dates=(await c.query("SELECT (now() AT TIME ZONE 'UTC')::date::text AS day,date_trunc('month',now() AT TIME ZONE 'UTC')::date::text AS month")).rows[0];
   for(const kind of ['day','month'])await c.query('INSERT INTO assist_intake.ai_periods(kind,period) VALUES($1,$2) ON CONFLICT DO NOTHING',[kind,dates[kind]]);
   const periods=(await c.query("SELECT *,period::text AS date FROM assist_intake.ai_periods WHERE (kind='day' AND period=$1) OR (kind='month' AND period=$2) ORDER BY kind FOR UPDATE",[dates.day,dates.month])).rows;
   for(const b of periods)if(Number(b.spent_micros)+Number(b.reserved_micros)+fixtureReservation>Number(b.kind==='day'?p.daily_micros:p.monthly_micros)||(b.kind==='day'&&b.attempts>=p.max_calls))throw Error('AI_BUDGET_LIMIT');
   const run=(await c.query('INSERT INTO assist_intake.ai_runs(id,model,language,day,month,reserved_micros) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[r.id,p.model,r.language,dates.day,dates.month,fixtureReservation])).rows[0];
   await c.query("UPDATE assist_intake.ai_periods SET reserved_micros=reserved_micros+$3,attempts=attempts+1 WHERE (kind='day' AND period=$1) OR (kind='month' AND period=$2)",[dates.day,dates.month,fixtureReservation]);await c.query('COMMIT');return {...run,replayed:false};
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async settle(id:string,usage:{input:number;output:number}|null){
  z.string().uuid().parse(id);
  if(usage&&(!Number.isInteger(usage.input)||!Number.isInteger(usage.output)||usage.input<0||usage.output<0||usage.input>512||usage.output>512))throw Error('AI_USAGE_INVALID');
  const c=await this.pool.connect();try{await c.query('BEGIN');await this.lock(c);
   const r=(await c.query('SELECT *,day::text AS day_text,month::text AS month_text FROM assist_intake.ai_runs WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!r)throw Error('AI_RUN_NOT_FOUND');
   const cost=usage?usage.input+2*usage.output:fixtureReservation,status=usage?'settled':'failed';
   if(r.status!=='reserved'){if(r.status!==status||Number(r.actual_micros)!==cost)throw Error('AI_USAGE_CONFLICT');await c.query('COMMIT');return;}
   await c.query("UPDATE assist_intake.ai_periods SET reserved_micros=reserved_micros-$3,spent_micros=spent_micros+$4 WHERE (kind='day' AND period=$1) OR (kind='month' AND period=$2)",[r.day_text,r.month_text,fixtureReservation,cost]);
   await c.query('UPDATE assist_intake.ai_runs SET status=$2,actual_micros=$3,settled_at=clock_timestamp() WHERE id=$1',[id,status,cost]);await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async reconcile(user:StaffUser){
  const who=(await this.pool.query('SELECT role,active FROM assist_intake.staff_users WHERE id=$1',[user.id])).rows[0];if(user.role!=='supervisor'||!who?.active||who.role!=='supervisor')throw new StaffFault(403,'წვდომა შეზღუდულია');
  const rows=(await this.pool.query("SELECT id FROM assist_intake.ai_runs WHERE status='reserved' AND created_at<clock_timestamp()-interval '5 minutes' ORDER BY created_at LIMIT 100")).rows;
  // Do not refund uncertain execution after a crash: settle conservatively at
  // the reserved ceiling. An active request has a1.5s deadline, not5minutes.
  for(const r of rows)try{await this.settle(r.id,null);}catch(e){if(!(e instanceof Error)||e.message!=='AI_USAGE_CONFLICT')throw e;}
  return rows.length;
 }
 async summary(){return {unit:'SYNTHETIC micro-USD; not real provider spend',policy:await this.policy(),periods:(await this.pool.query('SELECT kind,period::text,reserved_micros::text,spent_micros::text,attempts FROM assist_intake.ai_periods ORDER BY period DESC,kind LIMIT 40')).rows,runs:(await this.pool.query('SELECT model,status,count(*)::int AS count FROM assist_intake.ai_runs GROUP BY model,status ORDER BY model,status')).rows};}
}
