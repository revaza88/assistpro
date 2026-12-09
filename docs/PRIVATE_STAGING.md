# Reproducible private staging — existing ASSIST architecture

No Dokploy/live DB change or second infrastructure project. Existing Dockerfile
uses Node24; `compose.private-staging.yaml` is a disposable **local release proof**,
with random project/image/loopback port, a separate bridge, read-only root, no extra
capabilities, temporary data and every public/private intake/chat/indexing mode off.
It does not substitute for a real authenticated staff staging deployment. The
bridge is not an egress firewall; no real adapter/keys/integrations are enabled.
An internal-only bridge blocked the host HTTP audit on CI; use explicit127.0.0.1
port publishing. See Docker's networking/port-publishing documentation.

From a clean committed checkout, local Docker Compose v2 and Node24+:

```powershell
npm ci
npm run qa:private-staging
```

The runner refuses a dirty tree, less than1GiB available RAM or remote Docker engine. It derives full Git
commit/tree, passes actual build args to the existing Dockerfile (Git is absent
inside the build), starts only its own local release and checks Node24, strict
HTTP manifest/asset identity, wrong-commit rejection and disabled modes. Finally
it removes only its randomly named Compose project. Evidence is ignored under
`.artifacts/private-staging/run-*`. No hosting secrets, .env production file,
database volume or fixed SHA is used. A failed build must not be marked clean.

The operational PostgreSQL staging acceptance remains the existing isolated
runner, with migrations, fake identities and least-privilege runtime credentials:

```powershell
npm run build
npm run qa:postgres -- --staff --private-pilot
```

It creates ONE local PostgreSQL17 fixture, applies001–005 with checksums, refuses
live URLs, tests migration replay/checksum rejection, duplicate/conflicting input,
roles/planning/history/metrics, content expiry/review, fixture adapter budgets,
restart, populated pg_dump/pg_restore to a second isolated database, twelve-table
and sequence equality, then same-ID and same-run replay. Only synthetic data;
backup/access files remain private and the fixture is removed on completion.
Interactive human acceptance uses the existing `demo:private-pilot` runner, not a
second site/panel. Windows host Node26 results and container/CI Node24 results are
recorded separately; host tests cannot prove the hosted Node runtime.

## Migration / rollback / backup

No schema beyond005 is needed for this stage. Never rewrite001–005 or drop
columns/history during rollback. Snapshot the agreed source, take a separate
encrypted backup and checksum before any future authorized migration/import.
Restore to a different isolated database and compare all twelve tables,
sequences, IDs, fingerprints and history. Verify the last known-good image's
commit/tree and retain it. Rolling back this app to8fc6598 is schema-compatible;
retain data and stop intake first. Do not restore over a working live DB to test.

Existing daily local backup is not off-site proof. Real off-site location,
retention/keys, RPO/RTO and restoration owner remain human decisions. The existing
Dokploy plan is `DOKPLOY_PRIVATE_RELEASE_PLAN.md`; real IdP/MFA and production DB
adapter/wiring still need implementation after approval. No reverse-proxy
exception to numeric-loopback staff guards was introduced. A shared remote pilot
must use a separately reviewed real auth/transport path, not expose fake sessions.
Live release.json provenance remains unresolved; do not weaken its strict audit.
