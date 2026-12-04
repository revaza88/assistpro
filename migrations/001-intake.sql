-- Only applied explicitly by the isolated test runner; never on app startup.
CREATE TABLE assist_intake.contacts (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object' AND payload @> '{"privacy":true}'::jsonb),
  idempotency_key uuid UNIQUE,
  payload_fingerprint char(64) NOT NULL CHECK (payload_fingerprint ~ '^[0-9a-f]{64}$'),
  demo_estimate jsonb CHECK (demo_estimate IS NULL OR (jsonb_typeof(demo_estimate)='object' AND demo_estimate @> '{"isDemo":true}'::jsonb)),
  assignee text,
  notification text NOT NULL DEFAULT 'not_attempted' CHECK (notification IN ('not_attempted','failed','simulated')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0)
);
CREATE INDEX contacts_assignee_id ON assist_intake.contacts(assignee,id);
CREATE TABLE assist_intake.job_applications (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object' AND payload @> '{"privacy":true}'::jsonb)
);
REVOKE ALL ON ALL TABLES IN SCHEMA assist_intake FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA assist_intake FROM PUBLIC;
