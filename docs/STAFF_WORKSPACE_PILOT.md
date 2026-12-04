# Individual staff workspace — closed pilot, 2026-11-29

Continuation2026-11-30: [interactive demo, actual new tests and decision list](READINESS_2026_11_30.md),
[identity proposal](STAFF_IDENTITY_DECISION.md), [release gates](RELEASE_READINESS_CHECKLIST.md),
[offline source-based content workbench](AI_CONTENT_WORKBENCH.md). Earlier results
below remain historical; real-human review, IdP/MFA, off-site backup and live release
identity are not inferred from the new local simulation.

Continues Draft PR #10 from `9144d2c90f2505d69c8e57425c3640d83edf632f`.
Existing migrations 001–003, contact API, file importer and PostgreSQL harness
are retained. Migration 004 is additive and operator-run, never application-start
DDL. Nothing in this document authorizes production activation or a real account.

## Implemented architecture

`server/staff/` provides server-rendered Georgian `/staff/login`, bounded/searchable
`/staff/requests`, request details and native POST forms. No new public navigation,
React bundle, CRM or second visitor form. Shared brand tokens/local fonts and
the complete unchanged Master V1.2 PNG are reused. All pages are no-store/noindex.

| Role | Read | Change |
| --- | --- | --- |
| operator | Only assigned requests | Accept → process → complete own request |
| supervisor | All pilot requests | Reassign an unaccepted request to an active operator |
| auditor | All pilot requests | None |

Auditor access to all requests is an explicit **pilot** policy, not an approved
production role allocation. These are app authorization rules, not database RLS.
An unassigned operator gets 404 without existence disclosure. No account creation,
role editing, arbitrary request editing or deletion is exposed by the web panel.

Four random synthetic accounts are seeded by the isolated QA harness, using
`.invalid` emails. No named employee account, invitation or email recovery exists.
Scrypt passwords use fresh salts (`N=32768,r=8,p=3`); raw credentials never enter
Git or output. Random 256-bit sessions are stored as SHA-256 hashes with a 30-minute
absolute expiry. Account active/role state is resolved on each request; logout
deletes the session, login rotates the supplied session. Expired sessions are
removed on login. An already in-flight transaction is not immediate revocation.

Loopback-only HTTP cookies are HttpOnly, SameSite=Strict, Path=/staff. Secure=false
is limited to this numeric-loopback HTTP test; **not a production cookie design**.
POSTs require exact Origin and session-bound HMAC CSRF, login uses a separate
challenge. Reject forwarded headers/Host mismatches; login 10/15min/IP, form body
4KB, password ≤128 characters. Local limits are per-process, not distributed.
Staff request bodies/responses/cookies are excluded from request logs. CSP is
unchanged, text is escaped and all actions work without JavaScript. Password
autofill and labelled native inputs follow the repo's Modern Web Guidance
`guides/forms/autofill-sign-in-form.md`; recovery/show-password are intentionally
not added to this short-lived fake-account workflow. Physical keyboards/assistive
technology and cross-browser acceptance are separate from automated Chrome QA.

Enabling requires **all** existing isolated-Postgres guards plus
`STAFF_PILOT_MODE=local`, explicit random 64-hex `STAFF_SESSION_SECRET`, explicit
UUID `STAFF_DEFAULT_ASSIGNEE`, numeric-loopback HOST and explicit PORT.
Default is disabled. No live `DATABASE_URL` is read. The legacy shared bearer
demo API is unregistered in individual-staff mode; it cannot bypass assignment.
The same existing chat review/form is enabled only in this isolated mode.

## Data and transactions

Migration 004 adds `staff_users`, hashed `staff_sessions`, one `staff_requests`
row per contact and versioned append-only-to-runtime `staff_events`. Contacts
retain original ID, received time, payload, idempotency key and demo snapshot.
The contact, initial assignment and created event commit atomically; inactive or
missing default assignee rolls back the contact and cannot produce a success ID.
Existing contacts are **not** silently backfilled or reassigned on replay.

Assignment/status actions lock only the request row, enforce role/ownership and
optimistic version, then append one event atomically. Same action by same actor
replays without a second event or timestamp change, even after completion;
out-of-order/stale different actions return409. Reassignment is allowed only
while new. Request/version uniqueness prevents duplicate history. Runtime grants
cannot update account roles/passwords or update/delete history/contact payloads.
Index `(assignee,request_id DESC)` supports the bounded25 queue; unique
`(request_id,version)` supports ordered history. Production query plans must be
measured on representative data, not inferred from a two-row fixture.

## Repeat automated demo

1. Use a clean checkout, Node24+, npm ci and an existing **local** Docker engine.
2. Run `npm run check`, `npm test`, `npm run build`.
3. Run `npm run qa:postgres -- --api-only --staff` for the isolated HTTP/DB path.
4. With Playwright installed, run `npm run qa:postgres -- --staff` for the same
   pilot plus the Georgian 390px visitor and ordinary staff browser login. On
   Windows this workstation uses NODE_PATH for the existing Playwright runtime
   and BROWSER_EXECUTABLE for installed Chrome; no public service is contacted.
5. Inspect `.artifacts/postgres-pilot/run-*/result.json` and the new staff screenshots.
   The harness removes its uniquely owned container and volumes; generated
   credentials/session files/dumps are not committed. Sanitized evidence is
   published separately in the QA report. A successful scripted account action
   is **not a real employee's acknowledgment**.

CI runs the API-only staff scenario on Node24 with Docker. Full Chrome visual
evidence is local and must be identified by its own source commit and browser.

## Safe real-environment transfer — proposal only

1. **Approve scope and identities:** name the responsible operator/supervisor,
   read permissions, retention/erasure rules, and authentication (prefer an
   existing reviewed identity provider with MFA; otherwise approved password
   enrolment, reset and recovery). Establish TLS/private access and Secure
   cookies, distributed throttling and operational audit before real accounts.
   Do not simply copy `STAFF_PILOT_MODE=local` onto Dokploy: it rejects real DBs.
2. **Identify source and runtime:** record the existing Dokploy website project,
   exact clean Git commit/tree, Node24 build/runtime, immutable artifact hashes
   and matching `/release.json`; run unchanged strict `audit:release`. Node20
   observation and unresolved live release provenance remain blockers. No
   hosting change or live verification is claimed by this local pilot.
3. **Backup first:** separately dump the current live DB and original legacy file,
   checksum both, record source revision/schema/row count and encrypted access-
   restricted locations. Existing same-host14-day backups are not off-host DR;
   approve a separate destination, retention, RPO/RTO and owner. No source delete.
4. **Restore rehearsal:** restore into a separate empty DB, never use `--clean`
   against the original. Compare all rows, IDs, dates, idempotency keys, snapshots,
   sequences, migration journal and staff/history relationships. Production
   restoration revokes sessions; the test's identical session restore only
   demonstrates persistence, not a credential-recovery policy.
5. **Agree import:** user approves the exact frozen legacy source hash and
   reconciliation report, privacy basis and default responsibility mapping.
   Existing test importer deliberately accepts synthetic `.invalid` records
   only; it is **not** a production importer. A separately reviewed production
   operator path must preserve original identifiers/times, reject conflicts,
   journal source hash and apply/backfill queue+history atomically after dry-run.
   Historical technical receipts must retain their synthetic provenance.
6. **Controlled cutover:** keep public intake/chat/indexing/notifications disabled;
   apply additive migrations once using a separate schema owner; app receives
   least-privilege runtime credentials on the existing private network. Exercise
   a permitted test account/request, prove staff visibility/acceptance separately
   from saving and notification delivery. No outbound transport currently exists.
7. **Rollback:** disable intake and staff access first, preserve a fresh dump and
   log of any writes, point the app back to the previous verified artifact without
   dropping additive tables. Never fall back to concurrent file writes, rewind
   sequence IDs or restore over a DB containing unreconciled newer requests.
   Restore backups into another DB and reconcile post-backup writes before any
   approved switch. Run strict release audit and a non-writing health check.

Only the user may approve production people/access, exact import and retention,
backup destination/RPO/RTO, hosting change and activation window. No such decision
is needed to run the independent local tests above.

## Next AI stage (prepared, not enabled)

Reuse versioned `server/chat/knowledge.ts`: narrow reviewed excerpts, source URL,
language, date and owner role; assign a named human owner before release. Existing
`server/chat/chat.test.ts` cases are retained; `evaluation.test.ts` adds20 Georgian
and8 each EN/RU explicit source/unknown/price/guarantee/injection evaluations,
plus sensitive-data-before-provider, session-context isolation and abort tests.
No live model is involved; the factual registry has not been expanded by guessing.

Current fallback always directs unsupported individual tax/legal decisions to
info@assist.ge and explains that public online intake is disabled. Preserve service
IDs, maximum two clarification fields, editable short review and the existing
contact form; contacts/full dialogue must never be sent to a model. Staff panel
only receives the reviewed payload. Email draft is a fallback, not a send receipt.

Current simulation: zero monetary budget/provider calls, 500-character input,
4KB body, 12requests/minute/IP, 100calls/process, 1.5second timeout, unknown providers
disabled. These controls are **not** a production token/currency cap. Before a
real provider: approve data terms/retention and named content owner; add provider
allowlist, bounded model input/output, shared atomic daily/monthly monetary/token
budget and alerts, retried-call accounting, kill switch and FAQ/email fallback.
Run the same KA/EN/RU set plus human language review against the specific model
without promising prices, guarantees or automatic delivery. Real notifications
require their own approved transactional outbox/channel, not a new contact row.

References: [OWASP passwords](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html),
[sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html),
[CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html),
[Node scrypt](https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback).
