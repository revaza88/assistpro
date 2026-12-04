# Closed source-based content workbench — 2026-11-30

Implemented files: `server/chat/content-pilot.ts`, `evaluation-cases.ts`,
`scripts/content-pilot.ts`, `scripts/content-workbench-qa.ts`. This is a local
versioned content-management/evaluation module, **not a production CMS**, provider
integration or public publishing endpoint. No real model/API key/network transport.
The registry now includes explicit per-record version metadata; private progressive chat behavior is documented in `AI_PLATFORM_QA_2026_11_30.md`. This workbench still cannot publish the registry.

## Operate the workbench

```sh
npm run content:pilot -- init .artifacts/content-review-1
# Edit candidate.json locally; preserve sourceExcerpt, URL, id and language.
npm run content:pilot -- validate .artifacts/content-review-1
npm run content:pilot -- approve .artifacts/content-review-1 reviewer@example.invalid
npm run content:pilot -- evaluate .artifacts/content-review-1
# Or independent disposable smoke:
npm run qa:content
```

The candidate has a revision UUID, baseline registry version and27 records
(9topics×KA/EN/RU), source URL, exact baseline excerpt, proposed text, review date, per-record version
and synthetic content owner. Every language/topic is required once. Dates must
be valid/nonfuture UTC days; unapproved routes, HTML, obvious personal data and
real email identities are rejected (the approved info@assist.ge contact is allowed).
Paths are restricted to `.artifacts`, including realpath checks/256KB input limit;
outputs use create-only writes and cannot overwrite previous approvals/results.

`approve` is an **explicitly synthetic review rehearsal**, not verified human
identity or a cryptographically signed production approval. Owner and reviewer
must differ. Approval binds SHA256 to the complete validated candidate, so editing
after review invalidates it. Any text differing from its retained source excerpt
gets `contentReviewRequired` and blocks an automated pass. This intentionally
prevents a fake review from certifying new facts. Start a new directory/revision
for edits; no command can replace the runtime registry or publish to the site.

The evaluation tool reuses shared32KA/20EN/20RU cases (72 total), preserving the prior54 and adding18 ambiguity/insufficient-data/unsupported-claim/action-safety cases.
It runs existing classifier/context/service-ID behavior and selected local excerpts,
checks expected source/route, fallback contact, demo-price disclaimer, unsupported
numeric tariffs/guarantees and output bounds. Full per-question text/issues are in
`evaluation.json`, with registry/candidate hash. Human language/factual review
remains pending even when automated assertions pass. This is not a measure of a
real LLM's accuracy; adversarial Georgian semantics require human review too.

Unknown/personal tax/legal questions use existing guarded excerpts/refusal and
human contact. The existing editable short-summary/form handoff is preserved.
Neither full dialogues nor contact form values are passed to a model. Normal
email drafts are not counted as delivered requests.

## Cost/privacy/launch boundary

Evaluation is simulation-only, ≤90 cases/run (currently72), 500-character question,
1.5second deadline/case, ≤1500-character output check, zero external calls/USD0.
No provider injection option or credential lookup exists in this CLI. Existing
server rate/call controls remain unchanged and per-process; neither is a durable
production money/token budget. Failed/blocked evaluations cannot activate a model.

Before real AI, the user must name a content owner and independent KA/EN/RU
reviewers, approve provider/data terms/retention and a monthly/daily spend ceiling.
Proposed closed-model trial ceiling for approval: USD1/day and USD10/month,
at most100 validated calls/day, ≤2000 model input tokens and400 output tokens/call,
no attachments or full transcripts. These are proposed limits, not current spend,
a provider price estimate or an approved budget. Keep actual provider budgetUSD0
until the owner approves model-specific pricing/data terms. The content owner
approves factual scope, a financial/legal specialist approves scoped advisory
excerpts, and separate EN/RU language reviewers approve meaning and fallback copy.
Then add verified role-bound review/publish/revoke audit with content hash,
approved revision rollback, shared atomic token/currency budget and reservation
before each call (including retries), output token limit, alerts and kill switch.
App integration must only load released approved revisions; the current offline
JSON rehearsal is not a substitute for that authenticated release process.
Unsupported/conflicting facts still go to a human, never invented prices or tax
conclusions. No real owner, data terms or monetary budget is assumed approved.
