import { Pool, type QueryResultRow } from 'pg';
import { createHash } from 'node:crypto';
import type { Contact, InsertContact, InsertJobApplication, JobApplication } from '../src/shared/types';
import { contactFieldsSchema, insertContactSchema, insertJobApplicationSchema, jobApplicationFieldsSchema } from '../src/shared/schemas';
import { calculateDemoEstimate, demoEstimateSchema } from '../src/shared/pricing';
import {enqueueInquiry} from './integrations/outbox';
import {isolatedDatabaseUrl} from './postgres-test-config';
import { ContactReplayConflict } from './file-storage';
import type { SubmissionStorage, TestAcceptance } from './submission-storage';

function contact(row: QueryResultRow): Contact {
  const input = contactFieldsSchema.parse(row.payload);
  return { ...input, id: row.id, createdAt: new Date(row.created_at),
    ...(row.demo_estimate ? { demoEstimate: demoEstimateSchema.parse(row.demo_estimate) } : {}),
    ...(row.assignee ? { testHandoff: { assignee: row.assignee, notification: row.notification, attempts: row.attempts } } : {}) };
}
function job(row: QueryResultRow): JobApplication {
  return { ...jobApplicationFieldsSchema.parse(row.payload), id: row.id, createdAt: new Date(row.created_at) };
}
export class PostgresStorage implements SubmissionStorage {
  readonly pool: Pool;
  constructor(pool: Pool, private staffAssignee?: string,private integrationOutbox=false) {
    if(integrationOutbox)isolatedDatabaseUrl(pool.options.connectionString);
    this.pool = pool;
    // A DB restart must not cause an unhandled idle-client error or leak SQL/PII.
    pool.on('error', () => console.error('PostgreSQL idle connection unavailable'));
  }

  async createContact(input: InsertContact, key?: string, testAssignee?: string): Promise<Contact> {
    // Schema parsing strips unknown fields/transcripts and gives stable key order.
    const payload = insertContactSchema.parse(input);
    const json = JSON.stringify(payload);
    const fingerprint = createHash('sha256').update(json).digest('hex');
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const estimate = payload.calculator ? calculateDemoEstimate(payload.calculator) : null;
      const inserted = await client.query(`INSERT INTO assist_intake.contacts (payload,idempotency_key,payload_fingerprint,assignee,demo_estimate)
        VALUES ($1::jsonb,$2::uuid,$3,$4,$5::jsonb) ON CONFLICT (idempotency_key) DO NOTHING RETURNING *`, [json,key ?? null,fingerprint,testAssignee ?? null,estimate ? JSON.stringify(estimate) : null]);
      let row = inserted.rows[0];
      if (!row) {
        // Separate statement gets a fresh READ COMMITTED snapshot after a
        // concurrent unique-key insert commits. No UPDATE of the original row.
        const previous = await client.query('SELECT * FROM assist_intake.contacts WHERE idempotency_key=$1::uuid',[key]);
        row = previous.rows[0];
        if (!row || row.payload_fingerprint !== fingerprint) throw new ContactReplayConflict('Submission key already belongs to another payload');
      }
      if(inserted.rowCount && this.staffAssignee){
        const assigned=await client.query(`INSERT INTO assist_intake.staff_requests(request_id,assignee)
          SELECT $1,id FROM assist_intake.staff_users WHERE id=$2 AND active AND role='operator' RETURNING request_id`,[row.id,this.staffAssignee]);
        if(assigned.rowCount!==1)throw new Error('STAFF_ASSIGNEE_UNAVAILABLE');
        await client.query(`INSERT INTO assist_intake.staff_events(request_id,version,action,to_status,assignee,at)
          SELECT request_id,version,'created',status,assignee,updated_at FROM assist_intake.staff_requests WHERE request_id=$1`,[row.id]);
      }
      const result = contact(row);
      if(inserted.rowCount && this.integrationOutbox)await enqueueInquiry(client,result);
      await client.query('COMMIT');
      return result;
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }
  async getAllContacts() { return (await this.pool.query('SELECT * FROM assist_intake.contacts ORDER BY id')).rows.map(contact); }
  async getTestContact(id: number, assignee: string) {
    const row = (await this.pool.query('SELECT * FROM assist_intake.contacts WHERE id=$1 AND assignee=$2',[id,assignee])).rows[0];
    return row ? contact(row) : undefined;
  }
  async listTestContacts(assignee: string, before?: number) {
    return (await this.pool.query('SELECT * FROM assist_intake.contacts WHERE assignee=$1 AND ($2::integer IS NULL OR id<$2) ORDER BY id DESC LIMIT 25',[assignee,before??null])).rows.map(contact);
  }
  async getTestAcceptance(id: number, assignee: string): Promise<TestAcceptance | undefined> {
    const row=(await this.pool.query(`SELECT r.* FROM assist_intake.test_staff_receipts r JOIN assist_intake.contacts c ON c.id=r.request_id WHERE c.id=$1 AND c.assignee=$2`,[id,assignee])).rows[0];
    return row?{requestId:row.request_id,actor:row.actor,acceptedAt:new Date(row.accepted_at)}:undefined;
  }
  async acceptTestContact(id: number, assignee: string): Promise<TestAcceptance | undefined> {
    const row=(await this.pool.query(`INSERT INTO assist_intake.test_staff_receipts(request_id,actor)
      SELECT id,assignee FROM assist_intake.contacts WHERE id=$1 AND assignee=$2
      ON CONFLICT(request_id) DO NOTHING RETURNING *`,[id,assignee])).rows[0];
    return row?{requestId:row.request_id,actor:row.actor,acceptedAt:new Date(row.accepted_at)}:this.getTestAcceptance(id,assignee);
  }
  async recordTestNotification(id: number, assignee: string, success: boolean) {
    // Simulation only; atomic retries never touch the original inquiry payload.
    const updated = await this.pool.query(`UPDATE assist_intake.contacts SET
      attempts=CASE WHEN notification='simulated' THEN attempts ELSE attempts+1 END,
      notification=CASE WHEN notification='simulated' OR $3 THEN 'simulated' ELSE 'failed' END
      WHERE id=$1 AND assignee=$2 RETURNING *`,[id,assignee,success]);
    if (!updated.rows[0]) throw new Error('TEST_RECORD_NOT_FOUND');
    return contact(updated.rows[0]);
  }
  async createJobApplication(input: InsertJobApplication) {
    const payload = insertJobApplicationSchema.parse(input);
    return job((await this.pool.query('INSERT INTO assist_intake.job_applications(payload) VALUES ($1::jsonb) RETURNING *',[JSON.stringify(payload)])).rows[0]);
  }
  async getAllJobApplications() { return (await this.pool.query('SELECT * FROM assist_intake.job_applications ORDER BY id')).rows.map(job); }
}
