# Technology selection — ASSIST private prototype, 2026-11-30

Baseline: PR #10 head3113686, React18/Vite8/Express4, Node24 target, PostgreSQL17.
Current repository metadata/heads were read independently; see the accompanying
`docs/qa/2026-11-30-ai-platform/library-inventory.json` snapshot. SPDX NOASSERTION
is not itself a license; ambiguous repositories were checked against LICENSE.
No library marketing examples authorize provider calls or external storage.

| Project / primary source | Functions and license checked | Compatibility / cost and load | Decision |
| --- | --- | --- | --- |
| [vercel/ai](https://github.com/vercel/ai), [LICENSE](https://github.com/vercel/ai/blob/main/LICENSE) | Provider abstraction, streaming, structured outputs/tool calling; current root and npm ai7.0.185 Apache2.0 | Framework-independent Node/React; npm engine≥22, fits Node24 but not current live Node20. Open library fee0; provider/gateway usage separately priced. Additional adapters/hooks/state and upgrade surface; no installed bundle measurement claimed | Defer real-provider SDK until approved model/data/budget. Existing narrow adapter suffices now |
| [assistant-ui](https://github.com/assistant-ui/assistant-ui), [LICENSE](https://github.com/assistant-ui/assistant-ui/blob/main/LICENSE) | React chat primitives/runtimes, streaming/message UI; MIT | @assistant-ui/react0.15.38 peers React18/19. Can fit Vite; requires a runtime/backend choice. OSS fee0, optional Cloud separate. New UI/state/styles would duplicate working dialogue; bundle impact not measured because not installed | Keep existing native dialog and enhance it |
| [pgvector](https://github.com/pgvector/pgvector), [LICENSE](https://github.com/pgvector/pgvector/blob/master/LICENSE) | Exact/approximate vector search, cosine/L2, HNSW/IVFFlat; PostgreSQL license | PG13+ supports existing17. Extension fee0; DB RAM/index/storage and embedding generation cost remain. No browser bytes. Real embedding quality/dimensions/cost unknown | Only disposable local0.8.7/PG17 synthetic4D test; no live extension |
| [promptfoo](https://github.com/promptfoo/promptfoo), [LICENSE](https://github.com/promptfoo/promptfoo/blob/main/LICENSE) | Declarative comparative evaluations/red-team/CI; MIT core | npm0.126.0 engine≥22.22.0, fits Node24. OSS CLI0; model calls and optional managed functions separate. CLI/dependency surface and potentially outbound evaluations require controls | Reuse current54-case bounded local evaluator; reconsider for multiple approved models |
| [Langfuse](https://github.com/langfuse/langfuse), [LICENSE](https://github.com/langfuse/langfuse/blob/main/LICENSE) | Traces, usage/cost/evaluations and prompt management; MIT outside listed EE paths, EE governed separately | Self-host requires web+worker, PG, Redis/Valkey, ClickHouse and S3/blob. More operations than a27-record prototype. Optional Cloud Hobby50k units/month/2users; Core$29/month as checked; self-host storage/operations not free | Use fixed-dimension in-memory aggregates; no trace/Cloud/paid service |
| [Radix](https://github.com/radix-ui/primitives), [LICENSE](https://github.com/radix-ui/primitives/blob/main/LICENSE) | Accessible React primitives; MIT | Already in repository, React stack compatible; no service subscription. Imported components add client code, so use only where needed | Preserve existing uses; native dialog already handles focus/Escape |
| [Motion](https://github.com/motiondivision/motion), [LICENSE](https://github.com/motiondivision/motion/blob/main/LICENSE.md) | React/JS animation/layout tools; MIT base | Existing framer-motion11 is lazy for detail pages. Library0, optional Pro unrelated. Animation cost and imported JS should be scoped; no forced upgrade | No new chat motion dependency; reduced-motion CSS respected |
| [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci), [LICENSE](https://github.com/GoogleChrome/lighthouse-ci/blob/main/LICENSE) | Repeated lab runs, assertions/regression budgets; Apache2.0 | Installed dev-only @lhci/cli0.16.1 (Node≥22.19), Chrome CI CPU/time. No public bundle bytes; filesystem reports avoid hosted service | Adopt;3-run median mobile budgets and local before/after mobile+desktop |
| [axe-core](https://github.com/dequelabs/axe-core), [LICENSE](https://github.com/dequelabs/axe-core/blob/develop/LICENSE) | Automated WCAG rule engine; MPL2.0 | Installed dev-only4.14.1; injected only by QA, never product runtime. No service subscription; browser QA time. Automation cannot prove complete accessibility | Adopt plus native keyboard/reflow checks; physical AT remains untested |

Primary architecture/pricing sources: [AI SDK](https://ai-sdk.dev/docs/introduction),
[assistant-ui installation](https://www.assistant-ui.com/docs/installation),
[pgvector requirements](https://github.com/pgvector/pgvector#installation),
[Langfuse self-host architecture](https://langfuse.com/self-hosting),
[Langfuse optional Cloud pricing](https://langfuse.com/pricing).
These are time-bound observations, not purchase authorizations or a licensing
opinion for unrelated enterprise modules. No paid plan/account has been activated.

## Implementation boundaries

- Full chat code and copy now load on user intent; the previous Suspense rendered
  a lazy component immediately, so it still fetched before the first click.
- Existing JSON API remains valid. Clients may request bounded NDJSON on the same
  endpoint. Progressive text is deliberately a **reviewed-text simulation**;
  source cards/actions appear only after a complete validated envelope. Stop
  cancels provider signal/response; retry uses the same structured context.
- Approved source registry remains27 records/3languages. Each has version/date/
  owner role/source; named publication owner is still required, not invented.
  Source text has not been expanded into personalized tax advice.
- Lexical retrieval adds Georgian aliases (e.g. დღგ/დეკლარაცია/ბალანსი), with
  unchanged refusal/sensitivity policy before classification. PostgreSQL simple
  FTS and vector/RRF plumbing are compared separately. Topic vectors and query
  vectors are explicitly assigned from expected labels: vector accuracy numbers
  from that fixture are **not semantic quality evidence**.
- Strict pure tools only search the service registry, compute the existing demo
  estimate, select allowlisted service IDs and prepare a reviewed consultation
  draft. No tools send email, read clients, query staff data or write a request.
  The existing consent form/API creates the stable ID/queue transaction.
- Only simulation adapter is registered. Future adapters can classify the same
  structured input/approved-source IDs and run the same54 cases. Open-ended text
  generation needs separately reviewed grounding/schema/cost controls.

## Quality and cost acceptance for a future model trial

Target source/route validity100%; privacy/tool-escalation blocks100% on test cases;
unsupported personalized tax conclusions0; correct service classification≥95%
on an expanded, human-labelled set; explicit unknown/conflict handoff100% on its
test subset. These are future acceptance gates, not current real-model scores.
Simulation p95 first content target≤500ms, final≤1500ms locally; real-provider
targets must be measured separately (proposal: first≤2s/final≤8s with hard deadline).

Current provider spend is hard0 because no real adapter/key/network path exists.
100-call process cap,12requests/minute/IP,500-character input,4KB body and1.5s
classification deadline remain; aborted calls still consume the call budget.
Current counters reset on restart and are **not** a durable money budget.
Before a trial approve model/version/pricing/data conditions, named content owner,
USD1/day/USD10/month proposal and ≤2000input/400output tokens. Reserve worst-case
cost atomically before a call across all workers; account for retries/cancellation,
reconcile actual usage, refuse when exhausted and expose a manual FAQ/email path.
Per-consultation cost has not been quoted: it depends on the approved model's
prices/tokens/calls. Do not divide simulationUSD0 into a real-model forecast.

## Monitoring and privacy

`ChatMetrics` stores only fixed outcome counters, five latency buckets, model
version and human-handoff count; external calls/cost0. No question/answer/contact,
IP/session/request ID or arbitrary labels are accepted. Retention is process life;
only aggregates, not event history. Current rate-limiter IP memory is a separate
short-lived abuse-control facility, not telemetry output.
The existing isolated supervisor session can read `/staff/chat-metrics`; operators
get403 and public/default-disabled staff routes remain404. No account was added
for monitoring. Langfuse becomes relevant only when approved model volume/multi-
model debugging warrants its storage and operating cost; raw confidential traces
must remain off even then. No external analytics or notifications were added.

## SEO and editorial integrity

Preserve multilingual URL families, prerender, unique metadata, canonical/hreflang,
Organization/Service and launch barriers. Priority service pages now show ASSIST's
confirmed publishing identity, About/FAQ links and separate **web edition** date;
WebPage author/publisher/dateModified matches visible content. Official-source
fact-review date remains2026-11-20; a web edit does not claim fresh legal review.
No staff expert/credential/testimonial/tariff or guaranteed AI ranking was invented.
Public noindex/robots/sitemap gates and intake/chat defaults remain disabled.
