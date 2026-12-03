-- Private evidence queue; never a source of automatic public/AI publication.
CREATE TABLE assist_intake.content_documents (
 id uuid PRIMARY KEY, language text NOT NULL CHECK(language IN('ka','en','ru')),
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 160),
 text text NOT NULL CHECK(length(text) BETWEEN 1 AND 16000),
 source_url text NOT NULL CHECK(source_url LIKE 'https://%'),
 fingerprint char(64) NOT NULL,
 owner uuid NOT NULL REFERENCES assist_intake.staff_users(id),
 parent uuid REFERENCES assist_intake.content_documents(id),
 review_due date NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 state text NOT NULL DEFAULT 'draft' CHECK(state IN('draft','approved','rejected','revoked')),
 reviewer uuid REFERENCES assist_intake.staff_users(id),reviewed_at timestamptz,
 CHECK(reviewer IS NULL OR reviewer<>owner)
);
CREATE INDEX content_documents_owner ON assist_intake.content_documents(owner);
CREATE INDEX content_documents_parent ON assist_intake.content_documents(parent);
CREATE INDEX content_documents_reviewer ON assist_intake.content_documents(reviewer);
CREATE TABLE assist_intake.content_document_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 document uuid NOT NULL REFERENCES assist_intake.content_documents(id),
 actor uuid NOT NULL REFERENCES assist_intake.staff_users(id),
 action text NOT NULL CHECK(action IN('create','approve','reject','revoke')),
 at timestamptz NOT NULL DEFAULT clock_timestamp(),UNIQUE(document,action)
);
CREATE INDEX content_document_events_actor ON assist_intake.content_document_events(actor);
REVOKE ALL ON assist_intake.content_documents,assist_intake.content_document_events FROM PUBLIC;
