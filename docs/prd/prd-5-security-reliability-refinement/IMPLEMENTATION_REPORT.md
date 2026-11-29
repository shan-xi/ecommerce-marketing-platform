# PRD-5 Implementation Report

**Status:** Implemented in code; backend verification pending  
**Owner approval:** 2026-11-30  
**Scope:** Approved PRD-5 only; PRD-1–PRD-4 behavior retained.

## Delivered

### Phase 1–2 — Rate limits
- Added PostgreSQL-backed expiring bucket service with SHA-256 hashed keys and cleanup schedule.
- Login limits: IP 30 / 15 minutes; normalized account 10 / 15 minutes.
- Registration limits: IP 10 / hour; normalized email 5 / hour.
- Password-reset request: IP 5 / hour; normalized email 3 / hour.
- Password-reset confirmation: IP 10 / hour; token hash 5 / hour.
- Fail closed when rate-limit storage is unavailable; 503.
- Throttle response is 429 with `Retry-After`.
- Forwarded client IP accepted only when immediate remote address is configured as trusted; CIDR support and chain handling included.

### Phase 3 — Password reset outbox
- Password-reset endpoint creates a durable database job in its request transaction and returns generic 202 response.
- Worker asynchronously sends SMTP messages.
- Token delivery material is encrypted using AES-GCM and cleared for terminal jobs.
- Worker verifies token remains active before submission.
- Five-attempt bounded retry with exponential delay; stale processing jobs are recovered at startup.
- Production profile rejects the development encryption key; configure `PASSWORD_RESET_EMAIL_ENCRYPTION_KEY` (high entropy, 32+ characters).

### Phase 4 — Marketing consent checkpoint
- Delivery worker performs a final consent checkpoint under a transaction and preference-row lock shared with unsubscribe/withdrawal.
- Consent withdrawal committed before checkpoint blocks provider submission.
- Withdrawal after checkpoint is considered in-flight; provider submission may complete.
- SMTP is not performed while holding the database lock.
- Added `consent_checkpoint_at` for auditability.

### Phase 5 — Docs and regression coverage
- Updated PRD-5 plan, status and acceptance criteria.
- Added focused rate-limit tests for Retry-After and trusted proxy chain handling.
- Previous PRD docs and product behavior were not intentionally modified beyond roadmap/status references.

## Verification

| Check | Result |
|---|---|
| Frontend Node tests | PASS — 62/62 |
| Frontend build/typecheck | BLOCKED — dependencies absent (`react`, types, Node definitions) |
| Backend Maven tests | BLOCKED — Maven wrapper download failed (network unavailable) |
| Flyway migration verification | BLOCKED — backend dependencies/runtime unavailable |
| Password-reset fake SMTP tests | NOT RUN — backend test runtime unavailable |
| Consent concurrency integration tests | NOT RUN — backend test runtime unavailable |
| SMTP provider E2E | Not run; external provider not configured |

This report does not claim full verification. Backend test execution is blocked by the unavailable Maven download (network DNS resolution failed); frontend build is blocked because `node_modules` dependencies are not installed. The frontend Node contract suite passed. Review the delivered code and run backend tests in a dependency-enabled environment before production deployment.

Residual risk: the reset-request API response is generic and SMTP is asynchronous, but eligible-account requests still perform additional database writes compared with unknown accounts. Timing-based account enumeration is reduced, not formally eliminated; acceptance remains open for timing/integration verification.

## Operational configuration

- `TRUSTED_PROXY_CIDRS`: comma-separated trusted proxy IPs/CIDRs; leave empty if the backend is directly exposed.
- `PASSWORD_RESET_EMAIL_ENCRYPTION_KEY`: high-entropy secret, at least 32 characters; changing it makes existing pending encrypted jobs unreadable.
- `PASSWORD_RESET_EMAIL_POLL_DELAY_MS`: worker polling interval (default 1500 ms).
- `RATE_LIMIT_CLEANUP_MS`: expired rate-limit bucket cleanup interval (default 600000 ms).

## Scope guard

No MFA, CAPTCHA, role changes, auth architecture rewrite, campaign-email provider behavior changes, or unrelated product changes were added. PRD-4 production sending gates remain intact.
