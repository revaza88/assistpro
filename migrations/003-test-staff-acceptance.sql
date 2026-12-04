-- Test role receipt, not a production identity or notification receipt.
CREATE TABLE assist_intake.test_staff_receipts (
  request_id integer PRIMARY KEY REFERENCES assist_intake.contacts(id),
  actor text NOT NULL CHECK (length(actor) BETWEEN 1 AND 80),
  accepted_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON assist_intake.test_staff_receipts FROM PUBLIC;
