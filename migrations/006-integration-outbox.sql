-- Private fixture integration only. No transport, recipient or real notification.
CREATE TABLE assist_intake.integration_outbox (
 id uuid PRIMARY KEY,
 request_id integer NOT NULL REFERENCES assist_intake.contacts(id),
 event_type text NOT NULL CHECK(event_type='ge.assist.inquiry.saved.v1'),
 target text NOT NULL CHECK(target='fixture-operations'),
 event jsonb NOT NULL,
 fingerprint text NOT NULL CHECK(fingerprint ~ '^[a-f0-9]{64}$'),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN('pending','processing','retry','dead_letter','delivered_fixture')),
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 next_attempt timestamptz NOT NULL DEFAULT clock_timestamp(),
 lease uuid,lease_until timestamptz,
 receipt jsonb,
 failure text CHECK(failure IN('timeout','unavailable','invalid_receipt')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(request_id,event_type,target),
 CHECK((state='processing')=(lease IS NOT NULL AND lease_until IS NOT NULL)),
 CHECK((state='delivered_fixture')=(receipt IS NOT NULL))
);
CREATE INDEX integration_outbox_due ON assist_intake.integration_outbox(next_attempt,created_at) WHERE state IN('pending','retry','processing');
CREATE INDEX integration_outbox_request ON assist_intake.integration_outbox(request_id);
