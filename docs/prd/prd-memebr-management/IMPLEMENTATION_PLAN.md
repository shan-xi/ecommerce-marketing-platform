# Implementation Plan — Member Registration & Management

**Status:** Owner-approved on 2026-11-29; all five implementation phases are represented in the delivered code. Verification gaps are recorded in the implementation report.

## Phase 0 — Contract & security baseline — Complete

- Confirm decisions in `OPEN_DESIGN_QUESTIONS.md`.
- Review identity status enforcement and normalized-email uniqueness against seeded data.
- Approve API, DB, password policy, reset-token expiry, throttling and SMTP property names.
- Define error codes and migration plan.

**Exit:** approved design; no code changes.

## Phase 1 — Backend registration — Implemented

- Flyway migration only if needed for normalized uniqueness/registration metadata.
- Registration DTO/controller/service; atomic `users` + `members` creation.
- Validation, BCrypt, MEMBER-only role assignment, stable duplicate error.
- Unit/integration tests including concurrent duplicate attempt and role injection.

**Exit:** API tests pass; seeded ADMIN/MEMBER login unchanged.

## Phase 2 — Storefront registration UI — Implemented

- `/member/register`, cross-links from homepage/login.
- Form validation, loading/error/success states, responsive/accessibility checks.
- Registration success directs to member login.

**Exit:** browser end-to-end registration and login; frontend checks pass.

## Phase 3 — Password reset & email — Implemented; SMTP delivery unverified

- Reset-token persistence and lifecycle; request/reset endpoints; session revocation.
- SMTP configuration and mail adapter/template; `.env.example` and secret hygiene.
- Forgot/reset pages; generic response; safe URL configuration.
- Gmail delivery verification in a controlled environment.

**Exit:** token expiry/reuse/security tests pass; test email received and reset login works.

## Phase 4 — Admin Member Management — Implemented

- Admin list/detail/status APIs and authorization tests.
- Admin sidebar route, paginated/search/filter list, detail and enable/disable confirmation.
- Disabled-account enforcement and session invalidation.

**Exit:** admin flow passes; MEMBER/anonymous cannot access admin APIs; disabled account cannot continue access.

## Phase 5 — Regression, acceptance & docs — Partially verified; follow-ups open

- Run frontend typecheck/build/tests and backend test suite.
- Verify existing campaign/audience/inbox/coupon/analytics behavior.
- Browser responsive/accessibility smoke test.
- Update API, DB, ERD, security docs and shared current docs only if accepted implementation changes living contracts.
- Produce implementation report, acceptance checklist and delivery ZIP.

**Exit:** owner acceptance; all verification results accurately documented.

## Cross-phase rules

- No changes to ADMIN account provisioning/login route.
- No hard-delete members; no role editing from member-management UI/API.
- No weakening HttpOnly cookie, refresh rotation, CSRF, coupon idempotency or campaign audience snapshot semantics.
- No secret values in repo/ZIP; `.env.example` only.
- Avoid unrelated UI refactor or backend cleanup.
