# Individual staff continuation — 2026-11-29

The technical bearer receipt below is retained as historical evidence. A separate
individual synthetic login/role/queue/history pilot now exists in the same Draft
PR #10: [architecture and safe transfer plan](STAFF_WORKSPACE_PILOT.md),
[new clean-build browser/DB results](STAFF_WORKSPACE_QA_2026_11_29.md).
It disables the shared-bearer routes in individual mode. No real employee or
production identity integration, live DB connection or external delivery is claimed.

# PostgreSQL intake pilot — implementation and release boundaries

Base: merged PR #9, `64551e2ace95e563e6a3266d422e6f22d926e5d3`.
Branch: `codex/assist-postgres-intake-pilot`. Latest executed evidence is recorded
separately in `POSTGRES_IMPORT_QUEUE_QA_2026_11_29.md` (latest) and
`POSTGRES_QA_2026_11_29.md` (initial adapter); this document is the design/runbook.

## Existing infrastructure, preserved

PR #9 provisioned PostgreSQL 17, daily same-host backups (14-day retention), and a
health monitor under the existing Dokploy `assist.ge` infrastructure service.
The website is a separate service and still uses FileStorage. Its observed Node
20 runtime is below this repository's Node 24 minimum. See
[infrastructure](../deploy/ASSIST_INFRASTRUCTURE.md) and
[handoff](CROSS_PROJECT_HANDOFF.md). No production database, volume, network,
secret, Dokploy configuration or deployment is changed by this pilot.

The QA harness creates a disposable **local** PostgreSQL 17 container, not a second
deployed infrastructure stack. It refuses remote Docker endpoints, uses a unique
`assist-qa-postgres-*` name, binds its random port only to 127.0.0.1, and removes
only its own container/anonymous volume. Synthetic dumps remain in ignored
`.artifacts/postgres-pilot/run-*`; never publish them or its random credentials.

## Minimal compatible model

- `SubmissionStorage` abstracts the existing FileStorage methods, including career
  submissions and the gated synthetic-staff lookup. Existing API paths, contact
  validation, selection IDs and response shape remain unchanged.
- Private schema `assist_intake`: `contacts` has integer identity ID, database
  timestamptz, validated JSONB payload, unique nullable UUID idempotency key,
  SHA-256 payload fingerprint, optional synthetic assignee and simulation state.
  The optional `demo_estimate` snapshot preserves creation-time demo rule version
  and result, like FileStorage; reads never silently recalculate historical amounts.
- `job_applications` preserves the existing career storage methods. Migration
  version/checksum are separate from inquiry payloads. The assignee/ID index
  supports the existing numbered lookup; no speculative full-text/GIN index.
- JSONB keeps the existing validated optional fields without duplicating every
  field into a new business model. Zod strips unknown transcript fields; database
  checks require an object with boolean consent=true. Only the reviewed summary,
  needed contact/selection fields and optional demo calculator input are stored.
- Number is returned after COMMIT. A unique key and `ON CONFLICT DO NOTHING` plus a
  separate READ COMMITTED lookup handle independent concurrent connections. Same
  normalized payload replays the original ID/time; changed payload returns 409.
  A new key represents a deliberate new inquiry, even with the same contact data.
  Sequence gaps on conflict/failure are normal; receipt numbers are unique, not
  a gap-free counter. No automatic fallback to a JSON file on a database error.
  Existing `/health` remains a liveness endpoint, not proof of database readiness;
  a future production release needs a reviewed DB readiness/alert check as well.
- The runtime role has schema USAGE, table SELECT, column-scoped INSERT, sequence
  USAGE/SELECT and only simulation-field UPDATE. No DDL, payload UPDATE, DELETE,
  superuser, role creation or database creation. It is a server credential, not a
  staff identity. Staff API authorization remains the existing loopback-only test
  bearer mechanism; this is not production staff authentication or a CRM.

## Explicit isolated configuration

Default `SUBMISSION_STORAGE=file` is unchanged. Even an existing `DATABASE_URL`
is ignored by the new adapter. For this pilot only:

```text
SUBMISSION_STORAGE=postgres-test
POSTGRES_TEST_DATABASE_URL=postgres://RUNTIME_USER:TEST_SECRET@127.0.0.1:PORT/assist_test_NAME
INTAKE_MODE=local
HOST=127.0.0.1
INDEXING_ENABLED=false
CHAT_MODE=simulation
TEST_STAFF_MODE=local
```

The database must use an `assist_test_*` name on numeric loopback with explicit
credentials and no URL options. Invalid flags fail startup, never silently select
another store. Test staff still requires its two distinct random credentials.
`file` mode retains the original isolated `.artifacts/DATA_FILE` guard. These
settings are **not** instructions to connect the deployed website to its live DB.

## Migration and future controlled cutover

1. Freeze intake, record source revision, take and restore-test both a FileStorage
   snapshot and a database dump. Do not assume the deployed DB is still empty.
2. An authorized migration operator uses a separate owner credential. The pilot
   runner `npm run migrate:postgres-test` reads `POSTGRES_TEST_ADMIN_URL`, applies
   ordered `migrations/001`–`003` files in a transaction under an advisory lock and records
   its checksum. Reapplying is a no-op; editing an applied file is rejected.
   No DDL is run during app startup. This runner also refuses the live DB name.
3. For a future real import, inventory contacts/career records, validate consent,
   IDs, service enums, dates and idempotency keys before importing. Preserve IDs,
   timestamps and keys; recompute fingerprints from the same normalized input as
   the adapter. Set identity sequences beyond imported maxima. Consent=false or
   invalid historical rows require explicit review/quarantine, not silent loss or
   fabricated consent. A guarded **synthetic** importer is now implemented/tested;
   importing real historical client data is still not authorized or tested.
4. Compare counts, all validated fields and replay/conflict behavior before any
   cutover. Create a least-privilege runtime role. On Dokploy, a reviewed private
   application-to-DB network is required; keep PostgreSQL ports unpublished and
   owner credentials out of the website. No network/role changes were made there.
5. Production activation requires a separate reviewed config/cutover: the test
   adapter deliberately rejects the live database/host. Do not remove its guards
   to make a live connection work. Resolve Node runtime/provenance and obtain
   explicit merge/deploy/intake authorization first.

## Rollback and recovery

- During this isolated phase: stop the test app, select `SUBMISSION_STORAGE=file`
  and `INTAKE_MODE=disabled`, and restart the previous clean build. Leave the DB
  and dumps intact. No automatic DROP/down migration is supplied.
- After a future cutover that accepted writes, **do not simply revert to an old
  JSON snapshot**: that would hide PostgreSQL-only inquiries. Freeze intake,
  export/validate those rows, reconcile IDs/keys with the file snapshot, prove
  count/content/replay equivalence, and only then switch. Otherwise keep intake
  disabled and recover PostgreSQL from a verified dump.
- The harness takes `pg_dump -Fc` of populated data and restores with
  `pg_restore --exit-on-error --no-owner --no-acl` into a different empty test DB.
  Runtime grants are reapplied. It compares complete rows, migration metadata,
  sequence last_value/is_called and the replayed original receipt. Sequence WAL
  bookkeeping is intentionally not an equality criterion.
- Existing production dumps are on the same host. This local restore test does
  not establish off-host recovery or RPO/RTO. Off-host destination, retention,
  restoration access and alert recipient remain separate approvals.

## Guarded FileStorage import and test queue — continuation

`npm run import:postgres-test -- --source .artifacts/fixture.json` defaults to a
dry-run. `--apply` is required to write. It reads only `POSTGRES_TEST_ADMIN_URL`,
uses the same strict loopback/assist_test_* guard, and never creates migrations on
its own. The source must resolve inside `.artifacts`, be JSON under 5MB / 5000
rows, and contain only synthetic `.invalid` email records without phone numbers.
This restriction is deliberate; it is not a general production importer.

Consent/field/duplicate validation precedes DB work. One transaction locks both
submission tables, preserves IDs, timestamps, keys and historical demo snapshots,
and records a source SHA-256 receipt in operator-only `file_imports`. Repeating the
same file verifies rows and adds no duplicates. An ID/key/content conflict rolls
back the entire batch, including rows inserted earlier in that attempt. Source
JSON is never changed. The runtime role cannot run the import or read its journal.
Identity sequences are advanced with transactional `ALTER SEQUENCE RESTART`, never
lowered; the old `setval` behavior would not roll back with a failed transaction.
New writes are tested to continue above imported IDs. Real-data null/invalid/
missing-consent records require a separately approved review, not silent repair.

PostgreSQL test staff additionally has a bounded assigned-only queue and a durable
receipt. These endpoints exist only behind the existing test-staff loopback/bearer
guard, not as a public admin panel:

```text
GET  /api/test-staff/queue[?before=ID]
GET  /api/test-staff/requests/ID
POST /api/test-staff/requests/ID/accept   {"confirmed":true}
```

The queue exposes no contact email/phone. Accept requires an explicit boolean,
records the server-derived test role and database timestamp, and replays the same
receipt on concurrent/repeated acceptance. The runtime role cannot update/delete
receipts. Staff lookup returns acceptance separately from notification state.
Backup/restore includes receipts, and the acceptance survives app restart. Actual
human identity/MFA/login, real message delivery and reassignment are **not** added
by these technical test endpoints. A `qa-responsible` receipt is not a named
employee acknowledgment; an automated test must not be labelled a human action.

With isolated `TEST_STAFF_ORIGIN` and `TEST_STAFF_TOKEN` already configured:

```sh
node scripts/test-staff-queue.mjs list
node scripts/test-staff-lookup.mjs 1
# Only after the recipient personally reviews that record:
node scripts/test-staff-queue.mjs accept 1 --confirm
```

The user's personal work email was requested for the next identity stage. No real
account, invitation, privilege expansion, external identity provider or email has
been created while that information/identity configuration remains unconfirmed.

## Reproduce without touching production

Node 24+, npm dependencies and a running **local** Docker engine are required.

```sh
npm ci
npm run check
npm test
npm run build
npm run qa:postgres -- --api-only
```

The last command creates its own test database/roles, applies migration twice,
runs real PostgreSQL concurrency/permissions tests, exercises existing HTTP API,
restarts the app and database, restores populated backup, verifies disabled intake,
and cleans up. CI runs it without browser dependencies.

For the complete UI run, first commit the tested source and rebuild cleanly. Use
the existing QA Playwright installation (`NODE_PATH` on this Windows workstation)
and `BROWSER_EXECUTABLE` for Chrome, then `npm run qa:postgres` without `--api-only`.
It additionally exercises the Georgian mobile chat/form, lost successful response,
retry/double-click, EN/RU contact, 320px/200% reflow, desktop and screenshots. It
requires the unchanged strict release audit to pass. A browser/CLI role test is
not a new human recipient acknowledgment; previous FileStorage human acceptance
must not be relabelled as PostgreSQL staff-system acceptance.

## Next AI integration — plan, not activated

1. Reuse `server/chat/knowledge.ts` and its versioned KA/EN/RU source records.
   Assign a named content owner, review source/date/approved excerpts and resolve
   contradictions before expanding the registry. Unknown/conflicting facts go
   to the human contact path. No invented prices, guarantees or tax conclusions.
2. Preserve existing service IDs and selection handoff. The model prepares a
   short draft; the user edits/confirms it and supplies contacts in the existing
   form. Do not send form contacts to the model or store the full conversation.
3. Keep a server-only provider adapter, route/source allowlist, input screening,
   timeouts and default disabled mode. Synthetic KA/EN/RU evaluations precede any
   real model; current simulation makes no external model calls.
4. Before a real model: approve provider/data-processing conditions, retention,
   named owner and a monetary/token ceiling. Add shared cross-process budget
   enforcement, per-user/IP limits and an emergency off switch; the simulation's
   per-process counter is not a production monetary cap. No key/provider added.
5. Staff sees only assigned records under production identity/authorization, with
   separate viewed/accepted timestamps and audit history. A durable test-role
   acceptance now exists; real login, viewed history and named employee identity
   still need their own implementation. Current `qa-responsible` remains synthetic. A real notification
   would need transactional outbox/retry, a confirmed destination and separate
   authorization. Saving, staff acceptance and delivery stay distinct.
6. Keep `CHAT_MODE=disabled`, `INTAKE_MODE=disabled`, `INDEXING_ENABLED=false` and
   no external notification transport on the public site. No merge/deploy is
   authorized by this pilot. Design, logo, mobile header and SEO remain intact.

Primary references: [pg transactions](https://node-postgres.com/features/transactions),
[PostgreSQL 17 INSERT](https://www.postgresql.org/docs/17/sql-insert.html),
[pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html).
