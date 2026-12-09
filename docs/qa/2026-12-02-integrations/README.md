# Integration evidence —2026-12-02

Report/limits: [INTEGRATION_QA_2026_12_02.md](../../INTEGRATION_QA_2026_12_02.md).
Clean application/harness f099b6d/tree1717429,Node26.13.1 Windows,actual local
PostgreSQL17.12 and Chrome158 production. CI Node24 results are tracked separately.

`postgres-result.json` includes full core12 tests, actual request/API/browser/staff,
the integration fixture and13-table populated restore. Receiver database is a
separate LOCAL fixture, not Smart Office or a real employee.2 main saved requests
produce2 events; additional isolated-source failure cases do not change those
counts. Lost successful ACK reuses one eventID/receipt; exact pending-state/fence/
timeout/conflict/dead-letter/default-off/PII assertions are in integration-checks.

`integrations-tests.txt`:208 tests,207pass/1 DB group skip without URL; separate
postgres-tests12/12 has no skip.72 synthetic evaluations retained. Source approval
tests do not claim real-provider quality or human fact acceptance.

Public asset equivalence covers11 actual initial asset paths/hashes/lengths versus
85add33. No new Lighthouse score or physical-device result inferred. Public-readonly
evidence only GETs chat config/contact;0 POST,chat/intake/indexing remained disabled.
The connected office overview/history was inspected without copying office data.

No access files,secrets,cookies,DB dumps or actual customer/office data included.
Historical failures/logs containing protected synthetic HTML are not published.
