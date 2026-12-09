# Core release continuation, stage 2 — 2026-12-08

Starting source: `63a0146aee4e3986b91e57daaabd65e527edb569`; exact-head CI47994055227 succeeded. Working tree was clean. Remote PR10 remained Draft/open on this head; no competing branch changes were found. Existing conditional core release authorization is retained, not requested again. Main autodeploy means merge still requires actual hosting rollback and hosting-stage acceptance.

## Implemented and measured

Homepage service cards imported metadata for all15 public routes/45 localized pages. Extracted the6 approved service records into `src/shared/service-metadata.ts`, reused by canonical SEO and cards. No duplicate editorial source or changed titles/descriptions. New parity regression checks18 localized service records. Other route metadata remains lazy. No design/logo/palette/slogan/menu or calculator change.

Compared the independently hash-verified CI63a0146 runtime ZIP (SHA256 `5aea5d4845dc148d125be80c7b43b377a326c140169e56db9b6b01dc71eebaf6`) with the local changed build, including **every initial entry/modulepreload JS** from each release manifest:

| Measurement | Clean63a0146 artifact | Changed local build | Reduction |
| --- | ---: | ---: | ---: |
| Raw initial JS bytes |338329|329503|8826|
| gzip bytes, Node24 default compression |101118|98628|2490|

The local changed build honestly reports dirty=true; it is not a clean release identity. Final clean candidate identity/performance must be taken from its exact-head CI. Comparison JSON is `.artifacts/launch-stage2-bundle-comparison.json`. This small size reduction is not proof of resolving all cold-run variability.

Added12 synthetic regressions across KA/EN/RU: imported services/reverse-charge tax, mixed activity/incomplete documents, old unverified rules and unrelated questions. Replies use only approved scope/source, require specialist review, preserve selected services and invent no percentage/price. The original72 fixture evaluation contract remains unchanged. No real provider or external call.

Added aggregate OS resource sampling around the **unchanged LHCI collect command**: free/total memory, load, CPU counters, Linux pressure and cgroup CPU/memory counters. No process listings, environment values, user text or credentials. No warmup, retry, throttling change or discarded measurement. `lighthouse-environment.json` is retained with all3 raw reports and performance-summary; original assertions stay the acceptance gate.

Local Node24.23.0 check/build PASS;248 tests,247pass,0fail,1 DB-group skip without URL; targeted42/42pass;72 fixture evaluation PASS/0external calls; dependency audit0. Exact-head CI must additionally confirm populated PostgreSQL17 restore,30 private browser journeys,45 public pages/180 widths/axe/SEO, all3 Lighthouse results and Node24 Docker source/assets/negative SHA/rollback rehearsal. No redundant human request1 acceptance or real DB inventory.

## Existing access checked once

Authenticated Dokploy panel works. Server → Terminal still displays **Authentication failed**, before an authorized host command can run. No key insertion, security-mode change or new privileged helper attempted. Real old-image/config capture and actual hosting-stage proof remain unavailable; isolated CI image save/load is separate. No Save/Deploy/Restart/main merge, production DB write or public feature activation.

One concrete core-release administrative request: **the existing host administrator must restore the already-authorized host-shell session** (Dokploy Server → Terminal or existing SSH), without sending passwords/private keys in chat. Then use the existing capture-only helper, protected settings snapshot, private hosting stage and strict audit before the already-authorized cutover.

## Shared Brain and Proxmox evidence limits

Accessible Pages space `ASSIST — ბრენდის განვითარება` contains five brand/marketing pages. Root search has no Shared Brain/Proxmox record; hosting note is dated19November and refers to historical PR1, so it cannot override current PR10/user authorization. Drive searches `Shared Brain` and `Proxmox` returned no results. Local project inventory exposes no Shared Brain checkout. Browser inventory had no existing PBS session. This does not prove no PBS exists; its endpoint/datastore/authorized session are unknown. Do not guess IPs, scan networks, open another project's secrets or create a backup account.

The [official Proxmox Backup Client documentation](https://pbs.proxmox.com/docs/backup-client.html), reviewed2026-12-08, supports client backup/restore and explicit encryption-key handling. Once an existing authorized PBS endpoint/datastore/namespace and key custodian are supplied through a safe channel, use an isolated synthetic dump/archive only, verify TLS fingerprint through an independent trusted source, preserve encryption key separately, restore on an explicitly authorized **different host**, and compare the existing15-table/migration/ID/sequence/history/outbox/ledger evidence. PBS file backup alone is not a PostgreSQL-consistency proof: retain the existing custom-format pg_dump and actual restore checks. No PBS transmission, installation, new subscription, account or off-site restore occurred here. Existing RPO/RTO/retention plan remains proposed until owners accept and a real timed different-host exercise passes.

## Current work register

| Priority | Item | Owner / dependency | Acceptance / state |
| --- | --- | --- | --- |
| P0 | Exact-source candidate | Release engineer | Full final CI and frozen runtime/artifacts; in progress at commit |
| P0 | Real rollback + hosting stage + cutover | Existing host administrator, then release engineer / authorized shell | Actual protected current image/config, staging source/runtime/assets, authorized core release and HTTPS/health checks; blocked by host auth |
| P1 | Cold-run variability | QA/release engineer / resource evidence | All3 measurements retained; unchanged median gates; individual outliers explicitly open |
| P1 | PostgreSQL/off-site recovery | Operations/data owner / authorized different host or PBS | Synthetic full lifecycle and15-table restore in CI; real other-host recovery still unverified |
| P1 | Real identity/model/intake | Data/identity/AI owners | Separate IdP/MFA, least privilege, retention, terms/account/budget and receipt acceptance; remain disabled |
| P2 | Resource observation | QA | Aggregate sampler artifact; no confidential transcript/contact telemetry |

Windows free RAM remains below1GiB: no local Lighthouse/Docker-heavy rerun. Physical phone unavailable. Linux success does not substitute for these checks. Source63a0146 first-run failures69/1178ms/3015ms remain preserved alongside100/100 warm runs; no global stability fix is claimed.
