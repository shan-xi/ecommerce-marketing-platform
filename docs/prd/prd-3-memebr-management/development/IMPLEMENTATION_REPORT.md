# Member Registration & Management — Implementation Report

**Baseline:** `ecommerce-marketing-platform-v0.1.0-prd-member-management-ready-approved.zip`
**Plan authorization:** Owner approved the PRD plan on 2026-11-29.
**Implementation status:** Owner-approved and implemented. Frontend static tests pass; typecheck/build, backend runtime tests, browser QA, and live Gmail delivery remain unverified.

## Phase 0 — Contract & security baseline

- Followed the approved PRD, API proposal, database proposal and ADR-MEMBER-001.
- Preserved ADMIN provisioning/login and the existing cookie/CSRF authentication architecture.
- Password policy: 10+ characters, ASCII letter and digit, maximum 72 UTF-8 bytes.
- Reset token lifetime defaults to 30 minutes and is configurable.
- In-process throttles are implemented for registration (10/IP/hour, 5/email/hour), reset request (5/IP/hour, 3/email/hour), and reset confirmation (10/IP/hour, 5/token/hour). They are process-local and are not a distributed rate-limit mechanism; use a shared store or edge protection before multi-instance deployment.
- Registration email verification remains intentionally out of scope per the approved MVP assumption.

## Phase 1 — Backend registration

- Added Flyway V3 for normalized email uniqueness and hashed password-reset token storage. V1/V2 remain unchanged.
- Added transactional user + member creation; server assigns MEMBER/ACTIVE and STANDARD/zero defaults.
- Added case-insensitive duplicate handling and request throttling.
- Added last-login timestamp update during login.
- Added `MemberRegistrationIntegrationTest` coverage for registration defaults, case-insensitive duplicate rejection, enumeration-safe reset requests, single-use reset token/session revocation and disabled-account access-token rejection. The backend integration tests have not been executed in this environment.

## Phase 2 — Storefront registration UI

- Added `/member/register`, registration CTA in Storefront and cross-link from Member Login.
- Added client validation, password visibility, loading, error and success states.
- Registration success routes to existing Member Login; no automatic login.

## Phase 3 — Password reset & email

- Added request/confirm endpoints, high-entropy reset token generation, SHA-256 hash storage, single-use/expiry enforcement, token revocation and refresh-session revocation.
- Added generic 202 request response and per-IP/per-email throttling.
- Added configurable Spring Mail/Gmail SMTP settings and `.env.example` placeholders. The reset email uses `APP_PUBLIC_BASE_URL`; no request Host header is used.
- If SMTP is not configured or delivery fails, account existence and token are not returned to the client. SMTP delivery has not been manually verified in this environment.

## Phase 4 — Admin Member Management

- Added ADMIN-only list/search/filter/pagination, detail and status endpoints.
- Added Admin Portal navigation and Member Management page with search, status filter, detail panel and enable/disable confirmation.
- Disable revokes refresh sessions and increments `users.token_version`; existing access tokens are rejected on the next request. Re-enable does not restore old sessions. Password reset also increments the token version to invalidate already-issued access tokens.
- Member-management SQL filters role=MEMBER; no role editing, email editing or hard deletion is exposed.

## Phase 5 — Regression, acceptance & docs

- Updated OpenAPI contract and `.env.example`.
- Added `MemberRegistrationIntegrationTest`.
- Static YAML parsing passed for `backend/src/main/resources/application.yml` in the implementation work recorded for this baseline.
- Frontend `npm test` (`node --test scripts/*.test.mjs`): **57 passed, 0 failed**, rerun during this documentation update.
- **Not run in this documentation update:** frontend `npm run typecheck`, `npm run build`, backend Maven tests, PostgreSQL integration tests and browser QA. Earlier implementation attempts reported Maven unavailable and npm dependency installation timed out; no new result is claimed here.
- **Not run:** manual Gmail SMTP delivery test and full end-to-end registration/reset/admin verification.
- Acceptance checklist remains unchecked for end-to-end/runtime items until the corresponding evidence is captured in the project environment.

## Operational setup

Set `MAIL_HOST=smtp.gmail.com`, `MAIL_PORT=587`, `MAIL_USERNAME`, `MAIL_PASSWORD` (Google App Password), `MAIL_FROM`, `APP_PUBLIC_BASE_URL`, and `PASSWORD_RESET_TOKEN_TTL_MINUTES` in the deployment environment. Never commit `.env` or real credentials.

## Current implemented contract

- Public routes: `POST /api/v1/auth/register`, `POST /api/v1/auth/password-reset/request`, and `POST /api/v1/auth/password-reset/confirm` (all remain subject to the configured CSRF contract).
- Admin routes: `GET /api/v1/admin/members`, `GET /api/v1/admin/members/{memberId}`, and `PATCH /api/v1/admin/members/{memberId}/status`; Admin authorization is enforced by the security configuration.
- Frontend routes: `/member/register`, `/member/forgot-password`, `/member/reset-password`, and `/admin/members`.
- Database: Flyway V3 adds `users.token_version`, normalized email uniqueness, and `password_reset_tokens`; V1/V2 remain unchanged.
- Gmail configuration is optional and supplied through environment variables. The ZIP contains `.env.example` placeholders only; no actual Gmail App Password is included.
