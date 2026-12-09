# Release continuation — 2026-12-08

Source before this stage: `1394ee4531bcfc6f5c1321521b1397635f21592e`.
Conditional release authorization remains valid. No extra release consent is requested.

## Independently closed

- Reproduced unnecessary `languageChanged` events when selecting the active, already loaded language. Avoid redundant initialization work; preserve eager Georgian and lazy EN/RU. Added initial and repeated-language regression checks.
- Reproduced a privacy-filter bypass with URI/Unicode-obfuscated synthetic contact data. Inspect a bounded canonical copy before classification; never persist or forward the canonical text. Added encoded, width-obfuscated and multilingual synthetic regressions. No claim of complete DLP coverage.
- Added 11 release regressions: KA/EN/RU edited multi-service context, removed-service persistence, approved source links, deterministic DEMO estimate, user-reviewed draft, unsupported guarantees, specialist fallback, privacy and strict tool boundaries. These are offline fixture tests, not real-model or human acceptance.
- Added an evidence-only three-run Lighthouse summary. It retains each raw report hash and each outlier, rejects mixed measurement conditions and reports all-three medians. Existing LHCI assertions and thresholds remain unchanged; no warmup or best-run selection.

Local Node24.23.0: check PASS; 235 tests,234 PASS,0 FAIL,1 DB-group skip without URL; targeted22/22 PASS; dependency audit0. Build produces45 localized pages and3 localized404s. Exact-source Linux CI must confirm PostgreSQL, populated encrypted restore, private browser journeys, public routes, accessibility, performance and Docker release identity after committing this checkpoint.

The first failing local regression log remains in ignored `.artifacts/continuation-before-regressions.log`; passing results in `continuation-targeted.log`, `continuation-check.log`, `continuation-test.log`, `continuation-build.log`, `continuation-audit.json` and `continuation-content.log`. An initial TypeScript check rejected the Unicode regexp literal under the repository's default compile target; use the Node24-supported RegExp constructor without changing compiler targets. Repeated check/test passed.

## Actual hosting barrier

Authenticated Dokploy Server Terminal still reports **Authentication failed**. The application Docker terminal works but has no Docker client or authorized host mount. Do not inject SSH keys, create privileged helpers or change authentication. Actual live Node20 image/config capture is still absent; CI image save/load rehearsal is not that capture. Do not merge or trigger main autodeploy before actual rollback protection and hosting-stage acceptance.

The next required administrator action is to restore the existing authorized host-shell session at Dokploy Server → Terminal or existing authorized SSH. No password/private key should be sent in chat. Then execute the reviewed capture-only helper, preserve protected current settings, verify private hosting staging and perform the already-authorized conditional cutover. No second DB metadata inventory or request1 human receipt is needed.

## Preserved open evidence

Baseline Linux CI47940692511: all3 Performance94/100/100; TBT139.4232/0/0ms; LCP2885.384/970.3631/983.9875ms; CLS0. Median passes, first Performance/LCP outlier remains. First main-thread1687.52ms versus480.136/527.144ms; server4ms versus2/2ms. Broad cold-browser CPU work is observed; a unique cause or global performance fix is not established by the locale optimization. Compare the next exact-head results without discarding any run.

Windows available RAM below1GiB: local Lighthouse/Docker-heavy reruns deliberately not attempted. Windows-after and physical phone remain unverified. Actual other-host restore remains unverified without an approved destination/key custodian; same-host synthetic encrypted restore is separate. Real AI, production identity/storage and public intake/indexing/notifications remain disabled. No production or hosting configuration, data, main branch, brand, pricing or inventory calculator changed.

## Resume register

| Priority | Item | Owner/dependency | Acceptance |
| --- | --- | --- | --- |
| P0 | Exact-head CI | Release engineer / this checkpoint | All existing gates pass with retained artifacts |
| P0 | Real rollback and hosting staging | Existing host administrator / usable authorized shell | Protected actual image/config; source/runtime/assets verified before cutover |
| P0 | Core release | Release engineer / both above | Authorized merge and Dockerfile cutover; HTTPS/health/identity/assets verified or rollback |
| P1 | Production intake/identity | Data and identity owner | Least-privilege roles, IdP/MFA, retention and receipt accepted; keep disabled meanwhile |
| P1 | Off-site restore | Operations/data owner | Approved other host and key custody; actual restore evidence |
| P1 | Real model and device evidence | AI owner / QA | Approved terms/account/budget; actual Windows/phone tests respectively |
