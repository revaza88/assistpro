// Shared SQL renderer only. Connections keep their existing loopback/test guards.
function roleName(role) {
 if (!/^assist_(?:test_[a-z0-9_]+|runtime)$/.test(role) || role.length > 63) throw Error('Unapproved runtime role');
 return role;
}
export function baseRuntimeGrants(value) {const role=roleName(value);const testOnly=role!=='assist_runtime';return `GRANT USAGE ON SCHEMA assist_intake TO ${role};
 GRANT SELECT ON assist_intake.contacts,assist_intake.job_applications TO ${role};
 GRANT INSERT(payload,idempotency_key,payload_fingerprint,assignee,demo_estimate) ON assist_intake.contacts TO ${role};
 GRANT INSERT(payload) ON assist_intake.job_applications TO ${role};
 GRANT UPDATE(notification,attempts) ON assist_intake.contacts TO ${role};
 ${testOnly?`GRANT SELECT ON assist_intake.test_staff_receipts TO ${role};
 GRANT INSERT(request_id,actor) ON assist_intake.test_staff_receipts TO ${role};`:''}
 GRANT USAGE,SELECT ON SEQUENCE assist_intake.contacts_id_seq,assist_intake.job_applications_id_seq TO ${role};`;}
export function staffRuntimeGrants(value) {const role=roleName(value);return `GRANT USAGE ON SCHEMA assist_intake TO ${role};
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
 GRANT USAGE,SELECT ON SEQUENCE assist_intake.staff_events_id_seq,assist_intake.content_events_id_seq,assist_intake.ai_policy_events_id_seq TO ${role};`;}
