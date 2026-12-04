-- Additive pilot-only migration. Never edits existing inquiry payloads or IDs.
ALTER TABLE assist_intake.staff_requests
 ADD COLUMN priority text NOT NULL DEFAULT 'normal' CHECK(priority IN ('normal','high','urgent')),
 ADD COLUMN due_date date,
 ADD COLUMN completion_reason text CHECK(completion_reason IN ('resolved','referred','withdrawn','out_of_scope'));
ALTER TABLE assist_intake.staff_events ADD COLUMN details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(details)='object');
ALTER TABLE assist_intake.staff_events DROP CONSTRAINT staff_events_action_check;
ALTER TABLE assist_intake.staff_events ADD CHECK(action IN ('created','assign','accept','process','complete','plan'));
CREATE INDEX staff_requests_due ON assist_intake.staff_requests(due_date,request_id) WHERE status<>'done' AND due_date IS NOT NULL;

CREATE TABLE assist_intake.content_revisions (
 id uuid PRIMARY KEY,
 content_key text NOT NULL CHECK(length(content_key) BETWEEN 1 AND 100),
 language text NOT NULL CHECK(language IN ('ka','en','ru')),
 text text NOT NULL CHECK(length(text) BETWEEN 1 AND 1200),
 source_hash char(64) NOT NULL,
 owner uuid NOT NULL REFERENCES assist_intake.staff_users(id),
 parent uuid REFERENCES assist_intake.content_revisions(id),
 state text NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','approved','revoked','superseded')),
 review_due date NOT NULL,
 reviewer uuid REFERENCES assist_intake.staff_users(id),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 reviewed_at timestamptz,
 CHECK(reviewer IS NULL OR reviewer<>owner)
);
CREATE UNIQUE INDEX content_active_translation ON assist_intake.content_revisions(content_key,language) WHERE state='approved';
CREATE INDEX content_created ON assist_intake.content_revisions(created_at DESC,id);
CREATE INDEX content_owner ON assist_intake.content_revisions(owner);
CREATE INDEX content_reviewer ON assist_intake.content_revisions(reviewer);
CREATE INDEX content_parent ON assist_intake.content_revisions(parent);
CREATE TABLE assist_intake.content_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 revision uuid NOT NULL REFERENCES assist_intake.content_revisions(id),
 actor uuid NOT NULL REFERENCES assist_intake.staff_users(id),
 action text NOT NULL CHECK(action IN ('create','approve','revoke','supersede')),
 at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(revision,action)
);
CREATE INDEX content_events_actor ON assist_intake.content_events(actor);

-- All units/prices below are SYNTHETIC fixture micro-USD, never real billing.
CREATE TABLE assist_intake.ai_policy (
 id text PRIMARY KEY CHECK(id='consultant'),
 enabled boolean NOT NULL DEFAULT false,
 model text NOT NULL DEFAULT 'fixture-v1' CHECK(model IN ('fixture-v1','fixture-v2')),
 daily_micros bigint NOT NULL DEFAULT 0 CHECK(daily_micros BETWEEN 0 AND 1000000000),
 monthly_micros bigint NOT NULL DEFAULT 0 CHECK(monthly_micros BETWEEN 0 AND 10000000000),
 max_calls integer NOT NULL DEFAULT 100 CHECK(max_calls BETWEEN 1 AND 100),
 updated_by uuid REFERENCES assist_intake.staff_users(id),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
INSERT INTO assist_intake.ai_policy(id) VALUES('consultant');
CREATE TABLE assist_intake.ai_policy_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor uuid NOT NULL REFERENCES assist_intake.staff_users(id),
 policy jsonb NOT NULL CHECK(jsonb_typeof(policy)='object'),
 at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX ai_policy_events_actor ON assist_intake.ai_policy_events(actor);
CREATE TABLE assist_intake.ai_periods (
 kind text NOT NULL CHECK(kind IN ('day','month')),
 period date NOT NULL,
 reserved_micros bigint NOT NULL DEFAULT 0 CHECK(reserved_micros>=0),
 spent_micros bigint NOT NULL DEFAULT 0 CHECK(spent_micros>=0),
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts>=0),
 PRIMARY KEY(kind,period)
);
CREATE TABLE assist_intake.ai_runs (
 id uuid PRIMARY KEY,
 model text NOT NULL CHECK(model IN ('fixture-v1','fixture-v2')),
 language text NOT NULL CHECK(language IN ('ka','en','ru')),
 day date NOT NULL,
 month date NOT NULL,
 reserved_micros integer NOT NULL CHECK(reserved_micros=1536),
 actual_micros integer CHECK(actual_micros BETWEEN 0 AND reserved_micros),
 status text NOT NULL DEFAULT 'reserved' CHECK(status IN ('reserved','settled','failed')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 settled_at timestamptz,
 CHECK((status='reserved' AND actual_micros IS NULL AND settled_at IS NULL) OR (status<>'reserved' AND actual_micros IS NOT NULL AND settled_at IS NOT NULL))
);
CREATE INDEX ai_runs_pending ON assist_intake.ai_runs(created_at) WHERE status='reserved';
REVOKE ALL ON assist_intake.content_revisions,assist_intake.content_events,assist_intake.ai_policy,assist_intake.ai_policy_events,assist_intake.ai_periods,assist_intake.ai_runs FROM PUBLIC;
