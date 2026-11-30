# ASSIST — mobile performance and consultant readiness, 2026-11-30

## Revisions and boundaries

PR #10 remained open/draft at e23d04c53b7f4dd389217d0ba7238c99d6bbb118;
remote main64551e2ace95e563e6a3266d422e6f22d926e5d3 was unchanged. The initial
working tree was clean; there was no newer PR head. Continue this branch, not a
new site or infrastructure. Current clean application evidence is commit
**82b356ff870c5a1f49de2308f9c86f1dd73564b6**, tree
**d2017d802dda38729b86b7e13cd10f721da470d5**. Later changes are documentation,
QA capture/helper code and a QA npm-script alias, not application behavior.

Environment: Windows, Node26.13.1, Chrome158.0.8127.88, Lighthouse13.6.0, production
build at numeric loopback5394. INTAKE_MODE=disabled, INDEXING_ENABLED=false,
CHAT_MODE=simulation, staff routes disabled for the public preview. Full staff/PG
QA uses its own disposable local PG17.12 fixture and synthetic credentials; no
live DATABASE_URL, hosting configuration or customer data. No real model/API key,
external send, public activation, main merge or deployment. Node24 CI is separate
from local browser proof and appears in PR Checks.

## Diagnosis and measured performance

The previous report's99→91/TBT65.5→388.5ms is historical evidence. We independently
rebuilt clean e23d04c and obtained mobile89/TBT341.8ms: the blocking work was
reproducible in this environment. Each before/after mode uses **three fresh cold
browser runs**, identical local origin5394, Chrome/Lighthouse simulated settings,
without concurrent QA/build/DB jobs during collection. Individual values and
throttle/browser metadata are in [performance.json](qa/2026-11-30-consultant-readiness/performance.json).
These are lab homepage medians, not field INP, live-site or real-model latency.

| Metric | Fresh e23d04c mobile | Clean82b356f mobile | Before desktop | After desktop |
| --- | ---: | ---: | ---: | ---: |
| Performance |89 |100 |100 |100 |
| TBT ms |341.84 |32.5 |0 |0 |
| LCP ms |1040.43 |967.64 |274.45 |278.07 |
| CLS |0.04192 |0 |0.00127 |0 |
| Script transfer bytes |123255 |125233 |123255 |125233 |

All requested mobile goals pass:≥95, TBT≤200ms, LCP≤2500ms, CLS≤0.1. Actual
LHCI median assertions passed and CI thresholds were tightened to these values;
no rule/security exception was removed to pass. Helper rejects mixed old runs,
requires exactly3 and retains measured JSON before reporting a target failure.

Main-thread median work dropped2017.8→863.5ms; style/layout744.0→345.9ms,
script evaluation264.9→151.6ms. The full chat, motion and optional EN/RU dictionaries
remain absent from cold Georgian home requests. New FAQ sharing adds one script
request and1978 transfer bytes (1.6%); **JS bytes did not decrease** in this stage.
No new dependency was added. Immutable original PNG stays243793 transferred bytes;
four original font resources stay181642 bytes. No logo/font rewriting occurred.

Changes target actual work rather than hiding content:

- Native content-visibility:auto with remembered intrinsic sizes on self-contained
  home sections below the initial mobile fold, only≤767px/≤1000px height. Hero and
  navigation remain fully rendered. Print restores all content; unsupported
  browsers retain ordinary rendering. No content/HTML/lazy React section removal.
- Preload the actual700 headline font alongside400. Server matches KA vs EN/RU
  font preloads to the document locale. Local Noto assets/weights remain unchanged.
- Initial document load keeps native starting focus instead of forcing main
  layout/focus during hydration. Skip link and route-change main focus still work.
- Preserve already matching server-rendered SEO head on hydration. SPA navigation
  still updates titles/descriptions/canonical/alternates/schema; nonce/CSP intact.

An intermediate CSS/font-only experiment reached96/TBT212ms, still failing the
new TBT goal. The final batch also removes initial focus/redundant head writes.
These measurements support the combined optimization; they do not isolate an
exact causal millisecond attribution to each edit or guarantee every user's score.
Reference: [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/defer-rendering-heavy-content)
and [render containment/accessibility](https://web.dev/articles/content-visibility).

## Consultant behavior and safety

27 factual records are retained unchanged with existing dates/version/owner roles.
No unverified tax answer, new tariff, free consultation, deadline or guarantee was
introduced. Additional response metadata distinguishes **source information**,
**clarification**, and **unverified information**; personalized tax/legal matters
explicitly point to an ASSIST specialist and info@assist.ge.

An explicit accounting-or-legal question now asks the visitor to choose the
direction, instead of silently deciding. The usual small-business accounting
path still asks only the two existing activity/work-type clarifications. Existing
multi-service selection survives calculator and summary. After a validated
calculator URL, chat displays the **last demo result**, computed with the existing
calculateDemoEstimate; no LLM arithmetic and no second calculator/form. The result
is clearly a demo, not a tariff/offer. User edits the short mail draft themselves;
opening a draft/email client is never counted as sent/received.

Provider interface remains server-only classify(input, AbortSignal) → approved
topic/null; output is always a reviewed record, never raw generated links/HTML.
Adapter metadata declares local transport and external cost ceilingUSD0; unknown
adapter IDs remain MODEL_NOT_APPROVED. Server-level action/promise refusal now
runs **before any replaceable provider**, not just in the simulation classifier.
Sensitive input and extra context fields are rejected; no form contacts/full
transcript are forwarded. Abort/timeout/partial-reply/retry safety remains intact.

Default limits:4KB body,500 input characters,1500 output characters,12requests/min
per IP,100 attempts/process,1500ms classifier deadline. Invalid NaN/Infinity/
negative/over-ceiling injected runtime limits fail closed. Aborts/retries consume
attempt budget. Aggregate latency/outcome/model-version/handoff-suggestion counters
remain fixed and PII-free; supervisor access only. Handoff suggestion is not
employee receipt or message delivery. Process memory is not a durable cost ledger.
Before any real provider: approved model/version/prices/data terms, shared atomic
token/currency reservation, daily/monthly cap and kill switch; proposed USD1/day,
USD10/month remains unapproved and current external spend0.

## Actual tests and UI evidence

Evidence: [qa/2026-11-30-consultant-readiness](qa/2026-11-30-consultant-readiness/).

- check passed;164 tests recorded,163 pass,0 fail,1 DB group skipped without URL.
  Separate actual PG suite12/12 has no skips; build prerenders45 pages+3 localized404s.
- Content evaluation54→72:32KA/20EN/20RU;18 new ambiguity/insufficient-data/personal
  tax/unsupported-price/guarantee/internal-action cases. Preserve prior54. Offline
  cap deliberately90 cases; external budget0. Separate privacy tests prove secrets
  never reach even an injected local provider. These are simulation/contract
  results, **not real LLM accuracy or human content approval**.
- New actual-browser KA/EN/RU scenario: initial natural focus → Tab skip/Enter main
  → focus/open deferred FAQ → focus service link/Enter → route main focus → either/or
  clarification → tax source+specialist warning → unknown refusal → calculator
  snapshot → edited email draft. Three languages at320/390/768/1440, plus320/200%
  dialog reflow and Escape/focus return. No external requests, mail clicks or intake POST.
- Existing Stop/503 Retry/Tab/Shift+Tab containment/two-services/calculator/draft
  controls fixture and actual app lifecycle passed; no partial result certified.
- Full public layout matrix:15routes×3languages×4widths=180, plus12 chat cells.
  No horizontal overflow/page JS errors. Home12+inner390px42+chat12=66 axe scans,
  zero violations. Other inner widths are layout checks, not extra axe coverage.
- Full real isolated PG scenario again passed on82b356f: Georgian390 chat review
  → existing consent form → request#1 → fake assigned employee queue → accepted/
  processing/completed. Lost201 replay/double-click stays one record; changed
  content409; intentional second request independent; app/DB restart; populated
  backup/restore with exact six-table/history/sequence match; disabled intake0
  writes; role/CSRF guards and protected metrics. No actual staff acknowledgment,
  off-site backup or real notification delivery is inferred from automation.
- Strict release audit at actual5394 verifies commit/tree/dirty=false and10 assets;
  this is local provenance, not the deferred live release.json hosting fix.
- Screenshots are new actual Chrome captures. Home images are viewport-only:
  full-page screenshot APIs can show blank deferred offscreen areas even after
  normal scroll activation; those capture artifacts were rejected, not called a
  product defect. Final screenshots use no rendering override. Before JPEGs are
  actual e23d04c Lighthouse captures at412×823/1350×940; after Playwright captures
  use the explicitly named320/390/768/1440 widths and844 height.
- Physical phone/OS keyboard, screen reader, human visual/language review and field
  INP remain untested. Reduced-motion browser preference and synthetic text200%
  are distinct from those real-device/assistive-technology checks.

## SEO/AEO integrity

Existing45 localized initial HTML pages,84 internal links, one H1, reciprocal
hreflang, canonical, Organization/Service, editorial identity/date, redirects/404,
nonce/CSP and selection noindex passed current HTTP audit. New FAQPage on the
dedicated FAQ route exactly matches visible native disclosures in each language;
homepage repeats are not marked a second time. No invented expert author or new
fact-review date. Structured data is descriptive, not a promise of rich results
or AI citation; see [Google's guidelines](https://developers.google.com/search/docs/appearance/structured-data/sd-policies).
Preview Lighthouse SEO66 reflects intentionally disabled indexing/origin-free
performance preview; the separate canonical/hreflang preview uses SITE_URL while
still keeping indexingfalse/sitemap503. No Search Console submission or bot-policy
change. No guaranteed AEO/GEO ranking claim.

## Repeat and remaining decisions

Run npm ci/check/test/build on the chosen clean ref. PowerShell preview:

```powershell
$env:NODE_ENV='production'; $env:HOST='127.0.0.1'; $env:PORT='5394'
$env:CORS_ORIGIN='http://127.0.0.1:5394'; $env:INTAKE_MODE='disabled'
$env:INDEXING_ENABLED='false'; $env:CHAT_MODE='simulation'
$env:TEST_STAFF_MODE='disabled'; $env:STAFF_PILOT_MODE='disabled'
$env:LOG_TO_FILE='false'
node dist/index.js
```

Open http://127.0.0.1:5394; ask the accounting question, inspect source/service,
use calculator, review/edit draft; no sending required. With Playwright available
through NODE_PATH, use `npm run qa:consultant-readiness -- http://127.0.0.1:5394`.
`npm run qa:content`; `npm run qa:postgres -- --staff` uses only a disposable local
Docker fixture. Set CHROME_PATH, then
`npm run qa:lighthouse -- http://127.0.0.1:5394 next-after-unique-label` for fresh3+3
runs. Existing reports are preserved rather than silently mixed/overwritten.

The final acceptance list is integrated into
[RELEASE_READINESS_CHECKLIST.md](RELEASE_READINESS_CHECKLIST.md); existing
[STAFF_IDENTITY_DECISION.md](STAFF_IDENTITY_DECISION.md) remains the proposed
identity/MFA/recovery architecture, not a newly provisioned IdP.

Only business/operator decisions remain: named content and KA/EN/RU reviewers;
real identity/MFA/authorized receiving scopes; retention/import and off-site
backup/RPO/RTO custodians; real model/data terms/budget if desired; separately
authorized hosted Node24/provenance correction and public launch. Physical-device
and human acceptance are separate outstanding validation, not permission for
another redesign. No existing approval of the old local request is revoked or
re-requested. No paid service, new account, live database/hosting change or merge.
