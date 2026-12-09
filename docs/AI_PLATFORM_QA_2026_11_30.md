# ASSIST — private consultant prototype, 2026-11-30

## Source and environment

Continue existing Draft PR #10 and `codex/assist-postgres-intake-pilot`, starting
`31136861b358d097c5ad2f1875a254d6777a34d9`; main remained
`64551e2ace95e563e6a3266d422e6f22d926e5d3`. No unrelated work was overwritten.
Application evidence below is from clean commit
`c342e1bb57ec042d650386143e2bf8b05b700713`, tree
`21973706bb1326c50fc7c6972da775724935e3ff`; subsequent changes are QA helpers and
evidence/docs. Windows, Node26.13.1, Chrome158.0.8127.88, production build,
loopback5392; SEO-only instance5393 sets SITE_URL=https://assist.ge, not indexing.
CI uses Node24 separately. No production deployment was performed.

The public site/default configuration remains different from this private
simulation: public chat/intake/indexing/notifications were not enabled. Hosting
Node24 and exact live release.json provenance remain a separate unresolved gate;
this work does not certify a live release or fix hosting. Earlier read-only live
observations and human acknowledgment of the old local request remain history,
not new real-employee acceptance of this prototype.

## Problems and implemented changes

| Confirmed problem | Change | Verification |
| --- | --- | --- |
| Lazy component was still mounted on page load, fetching full chat code before use | Tiny ChatHost/entry copy; import full chat only on explicit open | Browser verifies no AssistChat chunk before click; controls.json |
| Responses appeared only as one final block; no stop/retry | Bounded NDJSON transport, AbortSignal, Stop and same-context retry; partial content never unlocks actions | Service tests, real HTTP disconnect, controls fixtures and actual production stream |
| Service/source/next action hierarchy unclear | Dated source labels, service cards, existing calculator/review links, four-pair volatile history | KA/EN/RU twelve chat width cells; existing handoff/form retained |
| Muted background token was used as foreground text in chat | Use semantic foreground --assist-muted | Initial debug11 contrast violations corrected; final66 axe scans0 violations |
| Homepage chat entry only near footer; service descriptions dense | Quiet secondary hero entry, first complete sentence in home cards, original full service content retained | New before/after home screenshots and responsive matrix |
| Versioned source metadata and synonyms incomplete | Explicit record version; Georgian/EN/RU aliases; bounded top3 retrieval | 27 records,54 simulation evaluations; separate synthetic PG search comparison |
| Priority service editorial identity/date absent | Visible ASSIST publisher, About/FAQ links, web-edition date and matching WebPage JSON-LD |45 prerendered localized HTML audits; no invented author/credential |

Original full PNG hash, palette A, Noto fonts, exact Georgian slogan and approved
mobile header remain unchanged. No new logo, tariff, guarantee, deadline, staff
identity or tax ruling was added. Existing FAQ/service responsibility corrections
were not repeated. Source factual review2026-11-20 and web edit2026-11-30 are distinct.

## Actual checks

Evidence directory: [qa/2026-11-30-ai-platform](qa/2026-11-30-ai-platform/).

- `npm run check` passed; `npm test`:142 recorded,141 pass,0 fail,1 DB group
  intentionally skipped without TEST_DATABASE_URL. This is distinct from real PG.
- `npm run build` passed:45 localized pages and3 localized404s; clean release
  commit/tree recorded in build.txt. Strict audit in postgres.json passes against
  its actual isolated address, unchanged rules.
- Real isolated PostgreSQL17.12 suite12/12 passed; no skips. KA390 simulation →
  edited/reviewed summary → existing consent form → request#1 → synthetic assigned
  employee queue → accepted/processing/completed, five events. Lost201/retry
  leaves one record; changed payload409; deliberate new intent creates a separate
  record. App/DB restart, populated backup/restore and replay passed. Supervisor
  aggregate metrics200, operator403; existing auth/CSRF/roles retained. This is
  fake staff automation, not a new human acknowledgment or notification receipt.
- Browser layout:15 routes ×3 languages ×4 widths =180 cases,320/390/768/1440 CSSpx.
  One H1/lang checked on inner pages; no document horizontal overflow. Home12,
  inner pages42 at390 and chat12 =66 axe WCAG2/2.1/2.2 A/AA scans, zero violations.
  Other inner widths are layout checks, not additional axe scans. No page JS
  errors/external browser requests. Axe does not prove complete accessibility.
- Controls fixtures pass: truly lazy open, pending Stop,503 Retry then valid
  reply, Tab/Shift+Tab containment, Escape/opener focus,320px/200% reflow, two
  services preserved in calculator, editable mailto draft. No email action or
  contact POST. Fixtures are explicitly simulated HTTP responses.
- Existing actual app lifecycle QA passed serially after an earlier concurrent
  run timed out on page navigation. Final lifecycle.json is the passing run;
  the failed overloaded attempt is not counted as evidence of success.
- All three languages exercised for source/service/chat controls; reduced-motion
  browser preference used. No physical phone, mobile OS keyboard, screen reader
  or human linguistic review was used; these remain pending.
- SEO audit:45 localized initial HTML pages,84 internal links, canonical,
  reciprocal hreflang, JSON-LD, nonce/CSP, redirects/404 and contextual noindex
  passed. Indexingfalse; sitemap503 is the intentional launch gate, not changed.
  GPTBot policy unchanged; no Search Console submission.
- `qa:content`:54 cases (26KA/14EN/14RU), including original36, passed; zero real
  model/external calls/USD0. Simulation accuracy is not real-model quality.
- Retrieval: disposable pgvector0.8.7/PG17,27 records,8 controlled alias queries.
  Lexical/simple FTS/RRF all match fixtures. Four-dimensional vectors and query
  labels are manually assigned. This validates SQL plumbing, not semantic recall
  or a superiority/production latency claim. Fixture dropped after test.
- Dependency audit: existing moderate i18next advisory remains separately open;
  no new high/critical advisory. No runtime AI dependency/provider was installed.

## Performance comparison

Both builds measured locally with Chrome158/Lighthouse13.6.0 and the same
simulated mobile/desktop settings, three runs per mode. Medians and individual
runs are in performance.json. Performance is a lab homepage result, not live
Assist.ge/field INP or evidence of real-model latency. See the measured table
appended below. Mobile acceptance: Performance≥90, LCP≤2500ms, CLS≤0.1; LHCI uses
per-assertion median aggregation. INP remains unavailable without real interaction
field data; TBT is not renamed INP. Raw LHRs remain in ignored `.artifacts` and
can be regenerated; summaries include browser, throttle and original run values.

## Reproduce privately

1. `npm ci`, `npm run check`, `npm test`, `npm run build` on the desired clean ref.
2. In PowerShell set `$env:NODE_ENV='production'; $env:HOST='127.0.0.1'; $env:PORT='5392';
   $env:CORS_ORIGIN='http://127.0.0.1:5392'; $env:INTAKE_MODE='disabled';
   $env:INDEXING_ENABLED='false'; $env:CHAT_MODE='simulation';
   $env:TEST_STAFF_MODE='disabled'; $env:STAFF_PILOT_MODE='disabled';
   $env:LOG_TO_FILE='false'`; run `node dist/index.js`. Do not set live DATABASE_URL.
3. Open http://127.0.0.1:5392, choose „ჰკითხე ასისტს“, ask
   „მცირე ბიზნესი მაქვს და ბუღალტერიაში დახმარება მჭირდება“; answer activity/work
   clarification, inspect the accounting source/service and demo calculator.
4. Review/edit the short summary and email draft; changing a false detail changes
   the draft. User chooses email client themselves; this preview sends nothing.
   For synthetic PG/staff/restore only use existing `npm run qa:postgres -- --staff`.
5. `npm run qa:content`; set CHROME_PATH to installed Chrome and run
   `node scripts/platform-lighthouse.mjs http://127.0.0.1:5392 after`;
   LHCI `assert --config=<absolute lighthouserc.cjs>` from its mobile result dir.
   Browser scripts need Playwright available via NODE_PATH as in prior QA.

## Decisions and exit gates

1. **Closed consultant test** — product/content owner names real KA/EN/RU reviewers,
   confirms source ownership and resolves unapproved facts; UX/engineering obtains
   human/physical-device/assistive-tech review. Current adapter is simulation only.
   Tools are strict pure functions; no unrestricted DB/network/email actions.
2. **Real intake** — operations/security approve named identities/MFA/recovery,
   permanent storage/retention/import reconciliation, off-site backup/RPO/RTO and
   real assigned receiver's test-queue acknowledgment. Current local synthetic
   restore does not prove off-site backup or notification delivery.
3. **Public release/search** — release owner proves hosted Node24 build commit/tree
   and asset match; separately approves deployment/public modes/indexing. Before
   real AI approve provider/version/data terms, durable cross-worker token/cost
   budget and kill switch. Proposed USD1/day/USD10/month is unapproved, actual
   spend0. Current process counters are not a durable financial control.

Technology/license/cost choices, privacy and quality targets:
[AI_PLATFORM_TECH_REVIEW.md](AI_PLATFORM_TECH_REVIEW.md). Draft PR stays open;
main/hosting/live DB/public chat/intake/indexing/notifications remain unchanged.

## Recorded homepage medians

| Metric | Before3113686 mobile | Afterc342e1b mobile | Before desktop | After desktop |
| --- | ---: | ---: | ---: | ---: |
| Performance |99 |91 |100 |100 |
| LCP ms |967.9 |1010.7 |395.2 |351.1 |
| CLS |0.04190 |0 |0.00120 |0.00127 |
| TBT ms |65.5 |388.5 |0 |2 |
| Script transfer bytes |127629 |123255 |127629 |123255 |

Mobile budgets pass and eager JS falls4374bytes (3.43%). Mobile Performance/TBT
regressed in this run despite the smaller transfer. Trace diagnostics show increased
style/layout and unattributable main-thread time as well as script evaluation;
this does not isolate a code cause or prove background-load causation. No performance
improvement is claimed for that metric. Host CPU was24–32% when sampled afterward;
that observation alone does not explain the regression. Retain this as a follow-up
for a dedicated-device/field interaction run, without weakening the≥90 budget.
Three-run local medians are not guaranteed deployment or user metrics. The actual
LHCI median assertions passed (see lighthouse-assert.txt).

## CI configuration correction

First dc422db Node24 CI passed check/test/content/build, then Lighthouse failed
because its new preview step omitted the application-required NODE_ENV. The
preview exited before navigation; the readiness loop did not fail closed. Set
NODE_ENV=production for that step and explicitly require a live process plus
healthy HTTP before Lighthouse. No browser-security, CSP, performance budget or
release identity assertion was relaxed. Final CI is separate from local evidence.
