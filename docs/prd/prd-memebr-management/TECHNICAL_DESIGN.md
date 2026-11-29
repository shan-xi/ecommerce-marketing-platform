# Technical Design — Member Registration & Management

**Status:** Approved and implemented; verification pending.

## 1. Architecture reuse

```text
frontend/src/
  features/auth/              # Existing login; add registration/forgot/reset forms
  features/member-auth/       # Or auth feature subroutes; keep shared auth state
  features/admin/members/     # Member list/detail/status controls
  shared/lib/authApi.ts       # Existing request wrapper/CSRF/cookie behavior
  shared/lib/memberAdminApi.ts
backend/src/main/java/.../
  identity/                  # Existing identity service/repository/auth controllers
  member/                    # Registration profile creation and admin member queries
  notification/email/         # SMTP mail sender abstraction and templates
```

Keep modular-monolith boundaries. Registration orchestrates identity and member-profile creation within a transaction; email reset delivery is an adapter, not business logic embedded in controllers.

## 2. Identity & registration

- Normalize email using trim + lowercase consistently before uniqueness check and persistence. Confirm compatibility with existing seed addresses; migration should not alter identity IDs.
- Server assigns UUID, role MEMBER, status ACTIVE, BCrypt hash and timestamps.
- Transaction creates `users` and `members`; member profile defaults tier STANDARD, orderCount 0, spending 0, nullable attributes.
- DB unique constraint remains authoritative for concurrent registration. Map conflict to stable error without exposing DB details.
- `confirmPassword` is frontend validation only; backend request may include only displayName/email/password.

## 3. Password reset

- Generate high-entropy opaque token with secure random source; store hash only.
- Proposed table: password_reset_tokens (id, user_id, token_hash unique, created_at, expires_at, consumed_at, revoked_at; indexes on user and expiry).
- Request endpoint always returns generic message. If account exists and ACTIVE, create token and queue/send email. Apply throttling.
- Reset endpoint atomically verifies hash, active/unexpired/unconsumed, updates BCrypt hash, increments `users.token_version`, consumes token and revokes refresh-token family/session records for user. The access-cookie filter checks token version on every request.
- Revoke other active reset tokens for same user when a new token is issued.
- Reset link format: configured `APP_PUBLIC_BASE_URL` + `/member/reset-password?token=...`; token is not logged, analytics-tracked, or retained after successful reset.
- Expiry default proposal 30 minutes; configurable environment property.

## 4. SMTP email adapter

- Use Spring Boot mail starter / JavaMailSender if dependency approval is included in implementation phase.
- Gmail SMTP host `smtp.gmail.com`, port 587, STARTTLS; sender authentication via Gmail App Password.
- Environment configuration (names proposed): `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, `APP_PUBLIC_BASE_URL`, `PASSWORD_RESET_TOKEN_TTL_MINUTES`.
- Keep SMTP values out of source-controlled application config; `.env.example` contains placeholders only. `.env` ignored by git.
- Email content is plain/simple HTML with app branding, expiration notice and no sensitive profile details.
- SMTP failures must be logged with correlation context but no recipient/token/password; endpoint remains enumeration-safe. Operational observability should indicate delivery failure.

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

Proposed routes:
- `/member/register`
- `/member/forgot-password`
- `/member/reset-password` (token query parameter)
- `/admin/members`
- `/admin/members/:memberId`

Storefront: registration CTA for anonymous visitors. Member login links to registration and forgot password. Admin sidebar gains Member Management. Existing `/`, `/member/login`, `/admin/login`, `/member/*` remain compatible.

Use existing `navigate`, route matcher and safe return-to policy. Password reset route is public and must not redirect based on role. No password/token persisted to Web Storage.

## 8. Proposed API contract

See `api/API_PROPOSAL.md`. Standard response envelope and error handling reuse existing API conventions. Mutation endpoints use CSRF header and existing API client.

## 9. Database change strategy

Use new Flyway migration only; never edit V1/V2. Email normalization must be assessed against existing case-variant records before adding functional enforcement. Add password-reset table. No hard-delete cascade.

## 10. Testing strategy

- Unit: validation, email normalization, password policy, token generation/hash/expiry, mail content/config.
- Integration: registration atomicity/duplicate race/role injection; login; reset enumeration/expiry/reuse; refresh-session revocation; disabled access; admin role and MEMBER-only filters; enable/disable.
- Frontend: route, validation, form states, generic forgot response, admin filters and mutation confirmations.
- Regression: auth refresh/logout/CSRF, member profile, messages, coupon claim, campaign audience and analytics.
- Environment QA: Gmail SMTP delivery in non-production test account; never use personal credentials in automated CI.
