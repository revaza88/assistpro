import { Pool } from "pg";
import { hashPassword } from "../server/staff/auth";
import { isolatedDatabaseUrl } from "../server/postgres-test-config";
export type SyntheticStaff = {
  id: string;
  email: string;
  displayName: string;
  role: "operator" | "supervisor" | "auditor";
  password: string;
};
export async function seedSyntheticStaff(url: string, users: SyntheticStaff[]) {
  for (const u of users)
    if (
      !/^[0-9a-f-]{36}$/.test(u.id) ||
      !u.email.endsWith(".invalid") ||
      u.email !== u.email.toLowerCase() ||
      !["operator", "supervisor", "auditor"].includes(u.role) ||
      u.displayName.length > 80 ||
      !u.displayName
    )
      throw Error("Only explicit synthetic staff fixtures may be seeded");
  const pool = new Pool({ connectionString: isolatedDatabaseUrl(url) }),
    client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const u of users) {
      await client.query(
        "INSERT INTO assist_intake.staff_users(id,email,display_name,role,password_hash) VALUES($1,$2,$3,$4,$5)",
        [u.id, u.email, u.displayName, u.role, await hashPassword(u.password)],
      );
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}
export async function grantStaffTest(url: string, role: string) {
  if (!/^assist_test_[a-z0-9_]+$/.test(role))
    throw Error("Only an isolated runtime role is permitted");
  const pool = new Pool({ connectionString: isolatedDatabaseUrl(url) });
  try {
    await pool.query(`GRANT USAGE ON SCHEMA assist_intake TO ${role};
 GRANT SELECT ON assist_intake.content_documents,assist_intake.content_document_events TO ${role};
 GRANT INSERT(id,language,title,text,source_url,fingerprint,owner,parent,review_due) ON assist_intake.content_documents TO ${role};
 GRANT UPDATE(state,reviewer,reviewed_at) ON assist_intake.content_documents TO ${role};
 GRANT INSERT(document,actor,action) ON assist_intake.content_document_events TO ${role};
 GRANT USAGE,SELECT ON SEQUENCE assist_intake.content_document_events_id_seq TO ${role};
 GRANT SELECT ON assist_intake.integration_outbox TO ${role};
 GRANT INSERT(id,request_id,event_type,target,event,fingerprint) ON assist_intake.integration_outbox TO ${role};
 GRANT UPDATE(state,attempts,next_attempt,lease,lease_until,receipt,failure) ON assist_intake.integration_outbox TO ${role};
 GRANT SELECT ON assist_intake.staff_users,assist_intake.staff_sessions,assist_intake.staff_requests,assist_intake.staff_events TO ${role};
 GRANT INSERT(token_hash,user_id,expires_at),DELETE ON assist_intake.staff_sessions TO ${role};
 GRANT INSERT(request_id,assignee) ON assist_intake.staff_requests TO ${role};
 GRANT UPDATE(assignee,status,version,accepted_at,updated_at,priority,due_date,completion_reason,client_stage) ON assist_intake.staff_requests TO ${role};
 GRANT INSERT(request_id,version,actor,action,from_status,to_status,assignee,at,details) ON assist_intake.staff_events TO ${role};
 GRANT SELECT ON assist_intake.content_revisions,assist_intake.content_events,assist_intake.ai_policy,assist_intake.ai_policy_events,assist_intake.ai_periods,assist_intake.ai_runs TO ${role};
 GRANT INSERT(id,content_key,language,text,source_hash,owner,parent,review_due) ON assist_intake.content_revisions TO ${role};
 GRANT UPDATE(state,reviewer,reviewed_at) ON assist_intake.content_revisions TO ${role};
 GRANT INSERT(revision,actor,action) ON assist_intake.content_events TO ${role};
 GRANT UPDATE(enabled,model,daily_micros,monthly_micros,max_calls,updated_by,updated_at) ON assist_intake.ai_policy TO ${role};
 GRANT INSERT(actor,policy) ON assist_intake.ai_policy_events TO ${role};
 GRANT INSERT(kind,period),UPDATE(reserved_micros,spent_micros,attempts) ON assist_intake.ai_periods TO ${role};
 GRANT INSERT(id,model,language,day,month,reserved_micros) ON assist_intake.ai_runs TO ${role};
 GRANT UPDATE(status,actual_micros,settled_at) ON assist_intake.ai_runs TO ${role};
 GRANT USAGE,SELECT ON SEQUENCE assist_intake.staff_events_id_seq,assist_intake.content_events_id_seq,assist_intake.ai_policy_events_id_seq TO ${role};`);
  } finally {
    await pool.end();
  }
}
