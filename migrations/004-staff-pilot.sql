CREATE TABLE assist_intake.staff_users (
 id uuid PRIMARY KEY,
 email text NOT NULL UNIQUE CHECK(email=lower(email)),
 display_name text NOT NULL CHECK(length(display_name) BETWEEN 1 AND 80),
 role text NOT NULL CHECK(role IN ('operator','supervisor','auditor')),
 password_hash text NOT NULL CHECK(password_hash LIKE 'scrypt$%'),
 active boolean NOT NULL DEFAULT true
);
CREATE TABLE assist_intake.staff_sessions (
 token_hash char(64) PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES assist_intake.staff_users(id),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 expires_at timestamptz NOT NULL
);
CREATE INDEX staff_sessions_user ON assist_intake.staff_sessions(user_id);
CREATE INDEX staff_sessions_expiry ON assist_intake.staff_sessions(expires_at);
CREATE TABLE assist_intake.staff_requests (
 request_id integer PRIMARY KEY REFERENCES assist_intake.contacts(id),
 assignee uuid NOT NULL REFERENCES assist_intake.staff_users(id),
 status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','accepted','processing','done')),
 version integer NOT NULL DEFAULT 1 CHECK(version>0),
 accepted_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX staff_requests_assignee_id ON assist_intake.staff_requests(assignee,request_id DESC);
CREATE TABLE assist_intake.staff_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 request_id integer NOT NULL REFERENCES assist_intake.staff_requests(request_id),
 version integer NOT NULL,
 actor uuid REFERENCES assist_intake.staff_users(id),
 action text NOT NULL CHECK(action IN ('created','assign','accept','process','complete')),
 from_status text,
 to_status text NOT NULL,
 assignee uuid NOT NULL REFERENCES assist_intake.staff_users(id),
 at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(request_id,version)
);
CREATE INDEX staff_events_actor ON assist_intake.staff_events(actor);
REVOKE ALL ON assist_intake.staff_users,assist_intake.staff_sessions,assist_intake.staff_requests,assist_intake.staff_events FROM PUBLIC;
