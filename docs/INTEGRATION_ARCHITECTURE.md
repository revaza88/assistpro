# ASSIST integration architecture —2026-12-02

## Recommendation

Keep the existing React/Vite+Express modular application. Put a versioned domain
contract between the website and the approved operating system. Do not share its
database tables with the website/LLM and do not build a second authoritative CRM.
The website owns inquiry creation/consent and its stable ID; the operating system
should own subsequent approved business processing. Agree the ID/status/tenant
mapping before implementing a real adapter. Existing staff queue remains the
intake/acceptance view, not a duplicate unrestricted operations platform.

| Method | Appropriate use | Current choice |
|---|---|---|
| HTTP API+OpenAPI/JSON Schema | Synchronous authorized lookup/commands, explicit errors/scopes | Contract first; actual target URL/API/auth unknown, no invented endpoint |
| Events/webhooks+transactional outbox | Reliable asynchronous handoff after committed intake | Add006 to existing PG;fixture transport only; no broker/service dependency |
| Idempotent consumer/inbox | Lost response, redelivery/restart without duplicate downstream action | Separate isolated PG consumer tests; real receiver must implement the same rule |
| OIDC/OAuth service identity | Staff login/scoped machine access/audience/expiry | Existing IdP/MFA decision remains; no new real account/token |
| MCP | Expose narrowly scoped tools to an approved AI host | Reuse capability manifest, not a substitute for domain auth or data ownership; no public MCP server installed |
| Workflow automation | Optional approved reminders/ancillary processes | No new orchestration engine is needed for the initial outbox; avoid using browser automation as a substitute for a documented API |

An outbox provides at-least-once delivery, not magical network exactly-once. The
receiver must deduplicate by eventID and reject sameID/different content. An HTTP
success/fixture receipt is not an employee acknowledgment or notification delivery.

## Implemented boundaries

`server/chat/tools.ts` remains the single implementation of search-services,
demo-estimate,recommend-service and consultation-draft. New
`server/integrations/agent-capabilities.ts` declares their read/compute/draft scopes
and validates calls against the SAME schema. A draft requires review/consent in the
existing form and has sent=false. There is no AI function for execute-sql, banking,
RS submissions, payment approval, email sending or internal office overview.
Future authenticated staff tools need server-derived tenant/role/scope and exact
action/arguments/version-bound human approval. Never trust a model's claimed role,
consent flag, instruction embedded in a document or arbitrary URL. No ChatGPT
connector token/session can be reused as a website credential.

The agent gateway additionally requires the existing approved-source resolver for
service search; no resolver, expired/revoked/mismatching text or arbitrary links
cannot fall back to a static fact. Resolver lookup has a bounded deadline too.
The gateway is a server port, not a newly activated chat endpoint or MCP service.

`INTEGRATION_MODE=disabled` is the default. `fixture` additionally requires the
existing numeric-loopback isolated PostgreSQL/staff configuration. Unknown modes
fail startup; no real adapter is registered. The server factory only enqueues when
explicitly configured. No worker daemon, new public route or external transport
is started by this setting. `FixtureOutbox` defaults to disabled as well.

Additive006 creates one integration_outbox table. Unchanged contact API validates
consent, normalizes content and inserts contact/staff/event atomically. Replay
does not insert another event. CloudEvents1.0 event contains only saved requestID,
revision, industry/services and time; no contact, summary or full conversation.
Its source URN/target explicitly say private-pilot/fixture-operations. JSON Schema
is a candidate contract, not a claim that the unknown operating system implements
it. Cross-field subject/requestID checks also run in application validation.
Enabling this fixture never silently backfills previously saved contacts; any old
data migration and ID/status mapping needs a separate agreed import.

Worker atomically claims via SKIP LOCKED,30-second random-token lease, then runs
the adapter OUTSIDE a database transaction.10–1500ms timeout, maximum5 attempts,
exponential retry, dead-letter and stale-lease fencing are enforced. Only a strict
matching fixture receipt moves the row to delivered_fixture. No exception text,
contact or transcript enters failure metadata. A crashed lease is reclaimed; stale
workers cannot overwrite newer delivery. Runtime cannot rewrite event content,
attribution or delete history. An operator's recovery process must not silently
reset delivered/dead-letter records or create a new business request.

## Real-system connection gate

Need the confirmed operating system/project/API spec and version, its own sandbox,
approved service identity/scopes/tenant and record/status ownership. Decide minimal
contact/context fields, retention, receiver signature/authentication, receipt
semantics, idempotency and authorized error/replay handling. Implement a separate
allowlisted HTTPS adapter with bounded response size, redirects/SSRF protection,
timeouts, signed/authenticated webhook replay protection and credential rotation.
None of those real-system claims is inferred from the fixture. The approved human
recipient remains the user; real IdP mapping/new environment acceptance is separate.

RS.GE,bank,FINA,Office and document workflows each require their own actual API,
authorization and data contract. Office read-only connector access proves only
that connector worked, not compatibility with website intake. Existing Dokploy
project/PG/backup must be reused deliberately; no production migration was applied.
Rollback app code can retain additive006 data; do not drop pending events. Before
any separately authorized release, compare13-table/sequence populated restore,
verify Node24 and strict release metadata, then separately accept real receiver.
Live hosting provenance,real IdP/MFA and public activation gates remain open.

## Primary references reviewed2026-12-02

- [OpenAPI specification](https://spec.openapis.org/oas/v3.1.1.html): a pinned,
  widely compatible contract format; not a claim3.1.1 is the latest release.
- [CloudEvents1.0.2](https://github.com/cloudevents/spec/blob/v1.0.2/cloudevents/spec.md):
  vendor-neutral event envelope; no compliance certification claimed.
- [Transactional outbox](https://microservices.io/patterns/data/transactional-outbox),
  [Idempotent consumer](https://microservices.io/patterns/communication-style/idempotent-consumer.html):
  DB commit and durable message intent together; receiver dedup for redelivery.
- [MCP security guidance](https://modelcontextprotocol.io/docs/2025-11-25/tutorials/security/security_best_practices):
  scope minimization, no token passthrough and confused-deputy/SSRF controls.

Reproduce: clean checkout,Node24+,local Docker; npm run build; npm run qa:postgres
-- --staff --private-pilot --integrations. Fixture DBs and credentials remain local,
are removed with their own temporary container, and must not be copied into Git.
