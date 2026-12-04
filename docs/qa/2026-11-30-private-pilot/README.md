# Private pilot evidence — 2026-11-30

Read [the report](../../PRIVATE_PILOT_QA_2026_11_30.md) for the readiness matrix,
limitations, repeat instructions and separate human acceptance gates.

- `private-staff-result.json`: actual Chrome158.0.8127.88/Windows/Node26 production
  UI+API private PG17.12 run at ee483d7;27 knowledge/108 catalog/3 locales,
  request#1,7 events,12-table/sequence restore,0 external calls/messages.
- `core-postgres-result.json`: earlier3b17eea full isolated PG12-test suite and
  KA/EN/RU visitor path; not relabeled as the latest source.
- PNGs: actual fixture screenshots at320/390/768/1440 CSS px;200% case separately.
  Synthetic accounts/data only; no physical phone or human reviewer inferred.
  The script-like summary is intentional inert XSS test data, not executed code.
  Past due dates intentionally exercise overdue/priority handling.
- `private-tested-app-fingerprint.json` / `private-clean-equivalence.json`: ee483d7
  UI build had untracked documentation only. A clean1231dae build has the same116
  server/public/prerender bytes, excluding release.json. This is byte equivalence,
  **not** a waiver of dirty-source release rules.
- `private-final-clean-build.txt` / `private-clean-release-audit.txt`: separate
  clean1231dae/tree5eb38ef5329b87df1e6342f36757a28a5f70dd23/dirty=false build and actual
  strict HTTP audit at127.0.0.1:5396,10 initial assets verified.
- `private-final-check/tests/content`: latest clean1231dae TypeScript,167 tests
  (166pass/1 DB group skip without URL),72 synthetic content evaluations.
- `private-seo-audit.json`:45 localized pages/84 links on5397 with explicit local
  SITE_URL; noindex and disabled503 sitemap expected; production untouched.
- `demo-smoke-result.json` / log: two-second private demo timeout/cleanup success;
  access file path is not credentials. Human acceptance remains pending.
- Both `platform-next-after-private*-lighthouse.json` series and `private-ab.json`
  are retained without cherry-picking. Latest alternating3-per-version medians:
  baseline97/TBT195.25ms, new96/TBT239.43ms; local TBT≤200 is **not confirmed**.
- CI Node24 source1231dae: run46405704569 passes unchanged3-run median Lighthouse
  gates and PG/private/restore/check/test/72/build/identity. Exact CI Lighthouse
  numbers were not emitted; do not substitute local or historical values.

No database dumps, password/access files, cookies, session secrets, real contacts
or transcripts are included. No model provider, real notification, live database,
hosting setting, merge or deployment was used. Final report-only commits do not
change the tested application bytes. Deployed Assist.ge provenance remains open.
