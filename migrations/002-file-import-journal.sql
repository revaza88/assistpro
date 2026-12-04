-- Operator-only receipt. No original JSON, contacts or transcript are copied here.
CREATE TABLE assist_intake.file_imports (
  source_sha256 char(64) PRIMARY KEY CHECK (source_sha256 ~ '^[0-9a-f]{64}$'),
  imported_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  contact_count integer NOT NULL CHECK (contact_count >= 0),
  job_count integer NOT NULL CHECK (job_count >= 0)
);
REVOKE ALL ON assist_intake.file_imports FROM PUBLIC;
