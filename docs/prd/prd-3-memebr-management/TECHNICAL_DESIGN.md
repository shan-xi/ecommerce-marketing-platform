# Technical Design — Member Registration & Management

**Status:** Owner-approved and implemented. Runtime and environment-dependent verification gaps are listed in `development/IMPLEMENTATION_REPORT.md`.

## 1. Architecture reuse

```text
frontend/src/
  features/auth/                         # Existing login and AuthProvider
  features/member-auth/member-auth-pages.tsx # Register, forgot-password, reset-password pages
  features/admin/member-management.tsx  # Admin member list/detail/status controls
  shared/lib/memberManagementApi.ts     # Registration, reset, and Admin member API client
backend/src/main/java/com/example/marketingplatform/
  identity/                              # Existing authentication, JWT, cookie and principal handling
  member/presentation/MemberManagementController.java # Registration, reset, Admin member endpoints
  member/                                # Member profile application/repository code
```

Keep modular-monolith boundaries. Registration orchestrates identity and member-profile creation within a transaction; email reset delivery is an adapter, not business logic embedded in controllers.

## 2. Identity & registration

- Registration trims and lowercases email before persistence. Flyway V3 adds a unique expression index on `lower(btrim(email))`; it fails safely if pre-existing normalized duplicates need manual review. Existing identity IDs are preserved.
- Server assigns UUID, role MEMBER, status ACTIVE, BCrypt hash and timestamps.
- Transaction creates `users` and `members`; member profile defaults tier STANDARD, orderCount 0, spending 0, nullable attributes.
- DB unique constraint remains authoritative for concurrent registration. Map conflict to stable error without exposing DB details.
- `confirmPassword` is frontend validation only; backend request may include only displayName/email/password.

## 3. Password reset

- Generate high-entropy opaque token with secure random source; store hash only.
- Implemented table: `password_reset_tokens` (id, user_id, token_hash unique, created_at, expires_at, consumed_at, revoked_at; indexes on user/created time and expiry). V3 stores only the SHA-256 hash of the opaque reset token.
- `POST /api/v1/auth/password-reset/request` always returns the same generic `202 Accepted` message. For an ACTIVE MEMBER and configured SMTP, it creates a token and sends email synchronously. SMTP failures are logged with recipient redaction; the API response remains generic. Apply the in-process throttles described in the implementation report.
- Reset endpoint atomically verifies hash, active/unexpired/unconsumed, updates BCrypt hash, increments `users.token_version`, consumes token and revokes refresh-token family/session records for user. The access-cookie filter checks token version on every request.
- Revoke other active reset tokens for same user when a new token is issued.
- Reset link format: configured `APP_PUBLIC_BASE_URL` + `/member/reset-password?token=...`; token is not logged, analytics-tracked, or retained after successful reset.
- Expiry defaults to 30 minutes; `PASSWORD_RESET_TOKEN_TTL_MINUTES` is clamped to 5–120 minutes by the current controller.

## 4. SMTP email adapter

- Uses Spring `JavaMailSender` through an optional provider; mail delivery is disabled when SMTP sender configuration is incomplete.
- Gmail SMTP host `smtp.gmail.com`, port 587, STARTTLS; sender authentication via Gmail App Password.
- Environment configuration: `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, `APP_PUBLIC_BASE_URL`, `PASSWORD_RESET_TOKEN_TTL_MINUTES`.
- Keep SMTP values out of source-controlled application config; `.env.example` contains placeholders only. `.env` ignored by git.
- The current implementation sends a plain-text reset email with the reset link and expiry notice; it does not include profile details.
- SMTP failures are logged with recipient redaction and without the reset token or password; the endpoint remains enumeration-safe. Delivery failures are visible in backend logs.

## 5. Authorization & account status

- Public endpoints: register, request reset, reset password (CSRF protection remains per existing Spring Security configuration).
- Member endpoints: unchanged; identity is principal-derived.
- Admin endpoints: role ADMIN.
- Member management query must filter `role=MEMBER` at persistence/service boundary.
- Status disable/enable operation: transaction updates user status, increments `users.token_version` and revokes all refresh sessions. The access-cookie filter checks current account status and token version on every request.
- Login and refresh both reject DISABLED accounts with generic auth failure. Status re-enable does not restore revoked sessions.

## 6. Admin APIs & DTOs

- List endpoint pagination and query; search email/displayName; status filter.
- List/detail DTOs expose memberId/userId, email, displayName, status, registeredAt, lastLoginAt, tier and non-sensitive audience profile fields as approved. Never include password hash, reset token or refresh-session data.
- Enable/disable endpoint is admin-only, MEMBER-only, and must not accept role changes.

## 7. Frontend routes

Implemented routes:
- `/member/register`
- `/member/forgot-password`
- `/member/reset-password` (token query parameter)
- `/admin/members` (member detail is rendered in the same workspace; no separate detail route is registered).

Storefront: registration CTA for anonymous visitors. Member login links to registration and forgot password. Admin sidebar gains Member Management. Existing `/`, `/member/login`, `/admin/login`, `/member/*` remain compatible.

Use existing `navigate`, route matcher and safe return-to policy. Password reset route is public and must not redirect based on role. No password/token persisted to Web Storage.

## 8. Implemented API contract

See `api/API_PROPOSAL.md` and the current contract in `docs/api/openapi.yaml`. Standard response envelope and error handling reuse existing API conventions. State-changing browser endpoints use the CSRF header and existing API client.

## 9. Database change strategy

Use new Flyway migration only; never edit V1/V2. Email normalization must be assessed against existing case-variant records before adding functional enforcement. Add password-reset table. No hard-delete cascade.

## 10. Testing strategy

- Unit: validation, email normalization, password policy, token generation/hash/expiry, mail content/config.
- Integration: registration atomicity/duplicate race/role injection; login; reset enumeration/expiry/reuse; refresh-session revocation; disabled access; admin role and MEMBER-only filters; enable/disable.
- Frontend: route, validation, form states, generic forgot response, admin filters and mutation confirmations.
- Regression: auth refresh/logout/CSRF, member profile, messages, coupon claim, campaign audience and analytics.
- Environment QA: Gmail SMTP delivery in non-production test account; never use personal credentials in automated CI.
