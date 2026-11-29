# Requirements Analysis — Member Registration & Management

## 1. Planning-baseline findings (from the supplied pre-implementation project)

- `users` stores email, password hash, role and status; email is unique. Roles are constrained to `ADMIN` and `MEMBER`.
- `members` is a one-to-one profile for MEMBER identities. It requires `display_name`, `registered_at`, `membership_tier`; behavioral attributes have defaults/nullable fields.
- Flyway V2 inserts one ADMIN and three fictional MEMBER identities and profiles.
- Auth API currently supports CSRF, login, refresh, logout, and `/me`; no registration or password-reset endpoints exist.
- Frontend has `/member/login`, `/admin/login`; shared `LoginForm`; member profile/messages/coupons; no registration or password-reset screens.
- Admin sidebar currently has Overview, Audience Segments, Campaigns; no member-management route.
- Shared database/API specs already describe `users.status` as a status field with `ACTIVE`/`DISABLED`-style semantics, but status enforcement must be reviewed in identity/auth implementation before adding management operations.

## 2. Delivered state in the approved implementation baseline

The previously identified gaps have been implemented in the supplied `ready-approved` project:

- Public registration and password-reset endpoints are implemented under `/api/v1/auth/*`.
- Storefront routes `/member/register`, `/member/forgot-password`, and `/member/reset-password` are wired.
- Flyway V3 adds normalized email uniqueness, `users.token_version`, and hashed password-reset token persistence.
- Admin Member Management is available at `/admin/members`, with list/search/filter/detail and enable/disable endpoints.
- Existing Admin provisioning and login remain separate from public MEMBER registration.
- Frontend static tests passed 57/57 in the documentation update. Backend runtime, typecheck/build, browser QA, and live SMTP delivery remain unverified; see the implementation report.

## 3. Original gap matrix

| Capability | Current | Required change |
|---|---|---|
| Member registration | Seed-only | Public API + form + atomic profile creation |
| Email uniqueness | DB unique constraint | Normalize case + predictable duplicate response + race-safe handling |
| Login | Existing email/password | Preserve; reject disabled accounts |
| Forgot password | None | Request/reset APIs, token storage, mail service, routes |
| SMTP config | None confirmed | Environment properties, Gmail setup, example config |
| Admin member list | None | Admin API + paginated/search/filter UI |
| Member detail | Profile API for self only | Admin-only detail API with safe DTO |
| Enable/disable | Status column exists | Admin mutation, session revocation and auth enforcement |
| Seeded identities | Existing | Keep backward compatibility; do not change ADMIN provisioning |

## 4. Constraints and reuse

- Use the existing Spring Boot, Spring Security, PostgreSQL, Flyway, React SPA, lightweight router, AuthProvider, `apiRequest` and cookie/CSRF approach.
- Do not add a second authentication/session system or frontend token storage.
- Use current member profile schema; no unrelated commerce fields.
- Existing campaign audience query reads member profile fields. New members use conservative defaults and are included only when rules match.
- Keep initiative naming typo as requested folder `PRD-3 (prd-3-memebr-management)`; do not rename unless owner requests it.

## 5. Approved product choices

- Registration creates an ACTIVE MEMBER immediately; no email verification in first iteration (explicitly documented tradeoff).
- Successful registration routes to member login, not auto-login.
- Display name is the only profile field collected in MVP.
- Admin operations are status changes, not delete or role editing.
- Forgot-password is implemented as a secure reset-token flow; Gmail SMTP is initial provider.

## 6. Risks / mitigations

| Risk | Mitigation |
|---|---|
| Account enumeration | Generic forgot-password response; rate limits |
| Duplicate race | DB unique normalized email and transaction error mapping |
| Disabled account keeps access | Revoke refresh sessions and enforce status on auth requests |
| SMTP secrets leaked | env-only secrets, `.env.example`, gitignore, no log exposure |
| Gmail app password unavailable | documented prerequisites; config validation; future provider abstraction |
| Reset link host spoofing | trusted configured public URL, never request Host |
| Audience behavior for new members | documented profile defaults; integration test |
| Seed users/legacy identity breakage | no identity rewrite; compatibility tests |
