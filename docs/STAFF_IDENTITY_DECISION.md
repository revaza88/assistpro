# Staff identity — concrete proposal, pending user decision (2026-11-30)

**Recommendation:** self-hosted authentik Open Source as the single staff IdP,
OIDC Authorization Code+PKCE into the existing Express application, existing local
UUIDs/roles/ownership retained. This avoids building password recovery/TOTP/passkey
implementation inside ASSIST. No IdP was installed, no domain selected, no real
account created and no production auth bypass added. Current scrypt login stays
an isolated fake-account facility; it is not MFA or final production identity.

Use the existing Dokploy platform only after capacity/approval; do not reuse the
intake application's DB owner/password for identity. IdP needs its own DB/user,
volumes, secret rotation and backup scope. It must not have access to contact
payloads. A separate IdP deployment is a proposed integration, not a duplicate
intake DB; provisioning remains unauthorized by this task.

## Protocol and access contract

- Bind identity to unique `(issuer, subject)` mapped explicitly to `staff_users.id`;
  email/display name can change and must not grant or merge accounts. No public
  signup, just-in-time auto-provisioning, email-domain-based role or default role.
- Future OIDC adapter must validate signature/JWKS, issuer, audience, exp/nbf,
  state, nonce, PKCE and exact redirect URI; tokens never enter URLs/localStorage
  or contact/chat payloads. Use a maintained verified library, not hand-rolled JWT.
- Gate ASSIST app in the IdP by explicit staff group. Enforce MFA at its application
  flow, deny/require enrolment when absent (never Skip). Prefer WebAuthn/passkeys;
  TOTP as alternate plus offline single-use recovery codes. Acceptance must prove
  the actual provider's MFA policy/assurance mapping, not trust a client-supplied
  `mfa:true`. No MFA attestation has been tested in this local password-only demo.
- OIDC establishes identity; local active flag and role remain authoritative on
  every request. Operator sees assigned requests; supervisor can allocate new
  requests; auditor read-all requires explicit approval. No admin self-promotion.
- Production app sessions: Secure/HttpOnly/SameSite, host-only cookie on HTTPS,
  server-side hashed token, absolute/idle expiry and fresh auth for role changes.
  Coordinate IdP logout/back-channel with app-session revocation; disabling only
  an IdP session does **not** automatically invalidate an independently cached
  application session. Test this with ordinary synthetic identities before launch.

## Lifecycle runbook

| Action | Owner and required evidence |
| --- | --- |
| Join | Business owner names person/role; identity admin creates invite-only identity; user enrols MFA; admin maps issuer/sub to existing local UUID; first login only after approvals |
| Role change | Owner approves; admin updates role/active state and revokes app sessions; next request re-evaluates local role; audit records actor/reason/time |
| Leave/urgent lock | Admin first atomically sets local inactive and deletes that user's app sessions; then disables IdP user/revokes IdP sessions and tokens; preserve historical UUID/events; no deletion/reassignment of completed history |
| Recovery | User uses one-time offline recovery code; otherwise identity admin checks identity through an approved independent channel; owner/admin dual approval for MFA reset; revoke all IdP/app sessions and old factors, re-enrol MFA, log action |
| Emergency | Two named admin custodians, separately stored recovery material, monitored break-glass procedure with expiry; no shared day-to-day employee login |

There is no recovery email/SMS transport configured here. A future self-service
email recovery flow requires a separately approved verified destination and
transport; never let email alone bypass required MFA. Admin-assisted recovery
must also be rehearsed and protected, not simply an undocumented password reset.

## Cost and capacity (official sources checked 2026-11-30)

The Open Source tier is free and supports OIDC; hosted resources, maintenance,
upgrades, encrypted off-site backups and recovery operations still cost money/time.
Enterprise workforce accounts are listed at USD5/user/month billed annually;
scheduled offboarding/enhanced features are not assumed in this free-tier plan.
See [official pricing](https://goauthentik.io/pricing/).

The official small Compose installation requires at least2 CPU cores/2GB RAM:
[installation](https://docs.goauthentik.io/install-config/install/docker-compose/).
Existing intake-DB512MiB/monitor128MiB limits are **not** evidence that the host
has this headroom. Actual host capacity and incremental hosting/storage cost are
unknown until a separately authorized capacity check; no unsupported euro estimate
or existing Microsoft365 license is assumed. Use an already approved organizational
OIDC provider instead only if the user confirms its existence/licensing/MFA policy;
do not provision two IdPs.

References: [OIDC/PKCE](https://docs.goauthentik.io/add-secure-apps/providers/oauth2/),
[MFA validation](https://docs.goauthentik.io/add-secure-apps/flows-stages/stages/authenticator_validate/),
[recovery codes](https://docs.goauthentik.io/add-secure-apps/flows-stages/stages/authenticator_static/),
[deactivation](https://docs.goauthentik.io/users-sources/user/user_basic_operations/).

**Decision needed:** approve this IdP approach, named identity/recovery custodians,
staff role mapping and capacity/operating budget. Until then only synthetic local
accounts are permitted. Successful password-only tests are not production MFA.
