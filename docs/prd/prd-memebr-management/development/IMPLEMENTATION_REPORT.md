# Member Registration & Management — Implementation Report

**Baseline:** `ecommerce-marketing-platform-v0.1.0-prd-member-management-planing-approved.zip`
**Plan authorization:** Owner approved the PRD plan on 2026-11-29.
**Implementation status:** Code implemented; verification and Gmail delivery remain pending in a runnable environment.

## Phase 0 — Contract & security baseline

- Followed the approved PRD, API proposal, database proposal and ADR-MEMBER-001.
- Preserved ADMIN provisioning/login and the existing cookie/CSRF authentication architecture.
- Password policy: 10+ characters, ASCII letter and digit, maximum 72 UTF-8 bytes.
- Reset token lifetime defaults to 30 minutes and is configurable.
- In-memory throttles are configured for registration, reset request and reset confirmation. For multi-instance production deployments, replace with a shared rate-limit store.
- Registration email verification remains intentionally out of scope per the approved MVP assumption.

## Phase 1 — Backend registration

- Added Flyway V3 for normalized email uniqueness and hashed password-reset token storage. V1/V2 remain unchanged.
- Added transactional user + member creation; server assigns MEMBER/ACTIVE and STANDARD/zero defaults.
- Added case-insensitive duplicate handling and request throttling.
- Added last-login timestamp update during login.
- Added integration test coverage for registration defaults, case-insensitive duplicate rejection, enumeration-safe reset requests, single-use reset token/session revocation and disabled-account access-token rejection.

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
- Static YAML parsing passed for `backend/src/main/resources/application.yml`.
- Frontend `npm test` / `node --test scripts/*.test.mjs`: **52 passed, 0 failed**.
- **Not run:** frontend `npm run typecheck`, `npm run build`, backend Maven tests, PostgreSQL integration tests and browser QA. The environment did not provide Maven, and npm dependency installation timed out; `tsc` could not resolve the project's React/Node dependencies.
- **Not run:** manual Gmail SMTP delivery test and full end-to-end registration/reset/admin verification.
- Acceptance checklist remains unchecked until these tests are run in the project environment.

## Operational setup

Set `MAIL_HOST=smtp.gmail.com`, `MAIL_PORT=587`, `MAIL_USERNAME`, `MAIL_PASSWORD` (Google App Password), `MAIL_FROM`, `APP_PUBLIC_BASE_URL`, and `PASSWORD_RESET_TOKEN_TTL_MINUTES` in the deployment environment. Never commit `.env` or real credentials.
