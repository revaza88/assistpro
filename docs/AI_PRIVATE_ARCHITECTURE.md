# Closed consultant control plane — 2026-11-30

This extends existing Express/PostgreSQL and the existing visitor form/staff queue.
It is not a second CRM, a provider integration, public CMS or production identity.
No extra dependency/AI SDK, service, vector store or infrastructure was added.

## Runtime and source boundaries

`AI_PILOT_MODE=local` additionally requires the existing isolated staff configuration:
numeric loopback HOST, `assist_test_*` PostgreSQL, `SUBMISSION_STORAGE=postgres-test`,
INTAKE_MODE=local, INDEXING_ENABLED=false and CHAT_MODE=simulation. Invalid or real
provider modes fail startup. Default is disabled; production example lists every
pilot/chat/staff/intake flag explicitly disabled. This must not be exposed through
a proxy that bypasses the staff origin/socket/forwarded-header guards.

`PrivateConsultant` connects four existing boundaries:

1. Validate bounded structured input; reject sensitive data and privileged-action
   requests before a replaceable classifier. No contact fields/full transcript.
2. Reserve the worst-case fixture budget in PostgreSQL **before** adapter execution.
3. A fixed registry selects fixture-v1 or fixture-v2. Both are local deterministic
   adapters implementing the existing `ChatProvider.classify(input, AbortSignal)`
   contract. Two IDs demonstrate replacement/accounting, not real-model comparison.
4. Resolve only an active approved source revision. The final answer must match
   that reviewed text/route/language/date; output links/facts cannot come from the
   model. Clarifications and deterministic calculator rules remain application code.

The ordinary72-case simulation and offline content CLI remain available unchanged
in purpose; their synthetic JSON approval is not imported as trusted staff identity.
Only the explicitly enabled private runtime uses the new DB approval boundary.
Drafts, changed-source hashes, expired/revoked revisions and inactive approvers
produce an unavailable answer with FAQ/email fallback; never a static-registry
bypass. Config endpoint fails closed if policy/DB is unavailable. Unknown real
models cannot be selected in policy (both application and DB enums enforce this).

## Editorial workflow

`ContentWork` builds a source catalog from existing six service intros, visible FAQ,
industry names and27 narrow knowledge facts, in KA/EN/RU. It does not invent longer
industry descriptions or copy entire confidential/unsupported pages into AI.
Each immutable revision stores UUID, source key/language, text, canonical source
hash, owner, optional parent, review deadline, state and independent reviewer/time.
Create/approve/revoke/supersede history is append-only to runtime credentials.

The protected native `/staff/content` interface supports selecting a source,
editing a draft, creating another revision and independent approval/revocation.
Supervisor may edit; **another active supervisor** must approve; auditor is read-only;
operator is denied. These are fake pilot roles, not approval to broaden real staff
rights. A future real content role/scope mapping needs the chosen identity provider.

Only unchanged, source-bound excerpts can pass synthetic approval. New factual text
can be drafted but cannot be released until its underlying verified source/catalog
is separately revised and reviewed. This prevents a fake employee click from
certifying a made-up fact. Deadline is UTC calendar date, at most366 days forward
at approval; renewal creates a new version, not an invisible date edit. Publication
serializes per transaction and allows one approved revision/source/language.
Approval and fact-review dates are different; no new legal-review date is invented.
Approved service/FAQ/industry metadata is a private workflow; public prerendered
pages are not silently replaced by DB text. AI consumes only released knowledge
records, not arbitrary drafts or general page content.

## Persistent budget and model switch

Migration005 adds policy, policy audit, UTC period counters and immutable run
attribution. **All prices/charges are synthetic micro-USD fixture units. Actual
external provider spend is0.** These records must never be imported as real billing.
Fixture reservation1536 =512 input units×1 +512 output units×2. Input usage is
character-based fixture bookkeeping and output usage40 fixed units; neither is
real tokenization, measured LLM usage or a price estimate.

The policy controls selected fixture, enabled state, daily/monthly ceilings and
daily attempts≤100. A policy row lock and deterministic period lock order serialize
reserve/settle/configure across clients/workers. Period counters use the DB UTC
clock; callers cannot choose a date. Reserve and settle use short transactions;
**no transaction is held open during adapter work**. A run UUID replays once;
different attribution/settlement conflicts. Retried actual adapter attempts consume
their own budget, distinct from lead idempotency/one saved inquiry.

Success settles known fixture usage and releases unused reservation. Failure/abort
is conservatively charged at the reserved ceiling. A process crash leaves its
reservation durable; it is not refunded on restart. Authorized reconciliation of
reservations older than5min closes the same run at its ceiling, without creating
another run. Daily/monthly totals, attempt counts, model/status and policy actor
history survive reopen and populated restore. Runtime cannot rewrite run model,
draft text/identity, or delete ledger/content/work history. SQL credentials belong
to the application, never the classifier/tools.

Disabling policy blocks new reservations and source publication while allowing
settlement of existing work. `/staff/ai` exposes only synthetic limits/aggregate
balances; supervisor only, same session/CSRF/exact-Origin protection. API fallback
is503/disabled config with FAQ and info@assist.ge, not fabricated success. Existing
4KB/500-character input,1500-character output,12requests/min/IP and1500ms response
deadline remain; approved-source resolution is included in the deadline. Existing
process100-attempt limiter remains additional to durable daily budget.

## Real model extension — deliberately not enabled

Before adding any external adapter, approve named content reviewers, provider/model
version, data/retention terms and actual currency/token budget. Keep the classifier
contract narrow and validate structured output against the approved topic list.
An approved real adapter needs a separate explicit model/price-revision registry,
token limits, authoritative usage, durable worst-case monetary reservation and
reconciliation; do not reuse fictional fixture prices or convert them into a quote.
Test72 scenarios plus new provider failure/usage/latency/privacy cases with synthetic
questions. No model can send mail, create leads, execute SQL or access internal
systems; the visitor reviews/consents in the existing form first.

No question/answer/contact/transcript/IP is stored in run accounting. Existing
fixed-dimension process telemetry and new model/status/period aggregates are enough
for this pilot; no external analytics/Langfuse or confidential trace was enabled.
Retention/deletion of real records and off-site protection require the data owner.
