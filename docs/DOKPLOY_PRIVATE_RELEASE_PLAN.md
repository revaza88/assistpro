# ASSIST — existing Dokploy release gates, 2026-11-30

2026-12-07 update: [current read-only hosting/storage evidence and access request](HOSTING_STORAGE_READINESS_2026_12_07.md).
Eight migrations001–008 and populated15-table restore are the current private baseline.
[The user confirmed request1 receipt](HUMAN_ACCEPTANCE_2026_12_07.md); production identity,
off-site recovery and hosted Git provenance remain separate gates.

Preparation only. No hosting/DB change, new infrastructure, merge or deployment
has been performed. Use the existing `assist.ge` project: website `assistpro` and
separate Raw Compose `assist-infrastructure`, identified in
[ASSIST_INFRASTRUCTURE.md](../deploy/ASSIST_INFRASTRUCTURE.md). Do not recreate its
PostgreSQL17, daily backup or health monitor. Main pushes may auto-publish.

## 1. Freeze the target and artifact

Release engineer verifies project/service, current image/source and rollback image
read-only in the actual panel. Retain existing secrets, volumes and network.
Build from a clean approved full commit/tree with the existing Node24 Dockerfile.
When Git is absent, the trusted build stage must pass **actual** RELEASE_COMMIT,
RELEASE_TREE and RELEASE_DIRTY=false Docker build args. Never invent a SHA or mark
dirty source clean. Existing compose.yaml/deploy.sh map ASSISTPRO_RELEASE_* to
those args; their presence does not prove the real Dokploy build uses them.

Run check/test/build,72 evaluations, mandatory isolated PG/private pilot and mobile
LHCI≥95/TBT≤200/LCP≤2500/CLS≤.1 before rollout. After a separately authorized release,
verify deployed /release.json commit/tree/dirty and every initial JS/CSS asset via
the unchanged strict audit against the **actual** address/expected full commit.
Check /health reports Node24 runtime. Hosted provenance remains an open gate;
local/CI hashes must not be substituted for proof from the deployed service.

## 2. Data, migration and identity gates

The selected storage is the existing PostgreSQL infrastructure, not a new vendor
decision. Current application activation is still `postgres-test` on numeric
loopback/assist_test_* only. **This pilot configuration cannot be copied to live.**
A reviewed production adapter/network/TLS/least-privilege configuration and chosen
OIDC/MFA integration remain engineering prerequisites after target/access approval.
Do not bypass the test guard or expose5432/the local staff password panel publicly.

Data owner confirms any legacy source SHA/counts/consent/retention and real assignee
mapping. Never import fictional accounts, fixture charges, credentials or QA leads
as production data. Existing importer deliberately accepts synthetic fixtures only;
real import needs its agreed source/reconciliation procedure. Rehearse on a separate
authorized staging dataset before a live migration.

DB operator takes a separate populated backup before additive migrations001–008,
records source image/commit, schema checksums, counts and archive hash. Maintain
runtime least privilege and separate migrator credentials. New tables include
editorial approval history and synthetic budget policy/runs/periods; immutable
inquiry payloads/IDs are not rewritten. Pin artifact and migration checksums.

Identity owner approves named roles/scopes and the existing authentik/OIDC+PKCE
proposal (or a confirmed existing IdP), mandatory MFA, recovery custodians and
revocation. Verify the real issuer/subject/audience/state/nonce/MFA assurance and
Secure/HttpOnly/SameSite sessions, logout/deactivation and another user's denial.
Fake scrypt accounts/session tests are not that acceptance. No real account or
IdP service was created in this task.

## 3. Off-site recovery and rollback

Existing backups share the host disk. Operations must select encrypted off-site
destination and separate key custodian, retention and RPO/RTO (current proposal
1h/4h, unapproved). Test restore on another host, compare rows, IDs, timestamp
precision, sequences, source approvals and budget balances. A15-table local
populated comparison is useful rehearsal, not off-site/disaster recovery proof.

For rollback: first disable intake/chat/staff/private-AI flags and verify503/404
and FAQ/email fallback. Preserve unresolved AI reservations; do not zero/refund
counters after a crash. Reconcile uncertain execution conservatively. Return to
the retained verified application image; additive005 data/history stay intact.
Do not drop tables, edit applied migration checksums or overwrite the live DB as
a routine app rollback. If data restoration is needed, restore to a separate DB,
reconcile and get the data owner's approval before switching connections.

## 4. Controlled pilot and public launch are separate

First prove the full visitor→review/consent→same ID→authorized **real receiver**
accept/process/complete path in the approved private environment. Record actual
human and physical-device acceptance separately from automation. Select/verify
notification transport independently; no SMTP/webhook channel was created here.

Real AI additionally needs named content owners/reviewers, model/version/data terms
and actual monetary/token budget; fixture micro-USD is not real billing. Keep real
provider keys out of client, logs and Git. Re-run privacy/failure/source/budget
tests with an approved provider before any public activation.

Only a separate explicit release decision may enable public intake/chat or search
indexing. Until then production example keeps INTAKE_MODE, CHAT_MODE,
AI_PILOT_MODE, STAFF_PILOT_MODE and TEST_STAFF_MODE disabled, INDEXING_ENABLED=false,
SUBMISSION_STORAGE=file. Keep public noindex/robots/sitemap launch barriers and the
current SEO structure. Do not submit a sitemap or change hosting incidentally.
