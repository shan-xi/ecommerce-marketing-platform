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

## Automation test4 follow-up fixes (2026-11-30)

- Fixed the security-log scanner false positive on local API test `.headers` and `.cookies` session artifacts. These are excluded from scanning because they intentionally contain credentials and are stored in the API test scratch directory with restrictive permissions; application logs and test reports remain scanned.
- Fixed PostgreSQL `TIMESTAMP WITH TIME ZONE` parameter binding in password-reset outbox retry scheduling. The `next_attempt_at` value now uses UTC `OffsetDateTime` rather than `java.sql.Timestamp` paired with `Types.TIMESTAMP_WITH_TIMEZONE`, which caused scheduled outbox updates to emit `Cannot cast an instance of java.sql.Timestamp to type Types.TIMESTAMP_WITH_TIMEZONE` during tests.
- Verification in the current environment: Frontend Node tests 62/62 passed; security scanner logic simulation passed with 0 findings. Maven integration verification could not be rerun because the environment lacks Zsh and Maven wrapper download was blocked by DNS/network access. Re-run `zsh scripts/test/prd-5.zsh` locally to confirm full verification.


## Test5 follow-up — Outbox completion timestamp SQL typing (2026-11-30)

- Fixed PostgreSQL timestamp type inference in the password-reset outbox `finish()` update. The `completed_at` CASE expression now explicitly casts the bound timestamp to `TIMESTAMPTZ` and the null branch to `NULL::TIMESTAMPTZ`, avoiding PostgreSQL's inference of an untyped CASE result.
- Added PostgreSQL integration coverage for SENT, FAILED, and retry-to-PENDING lifecycle updates: terminal states populate `completed_at` and clear encrypted payload; retry state leaves completion null, schedules `next_attempt_at`, and retains payload.
- Extended the automation security/log scan to flag the known class of password-reset outbox SQL grammar/type errors in captured runtime logs.
- Verification status: source and test changes reviewed; automated execution is pending in an environment with Java/Maven dependencies and Docker/Testcontainers available. Do not mark PRD-5 fully verified until `zsh scripts/test/prd-5.zsh` completes successfully.


## Test5 execution follow-up — test assertion correction (2026-11-30)

- The supplied PRD-5 run reached Maven test execution and reported 96 tests with 3 failures, all in `PasswordResetEmailOutboxIntegrationTest`. The application update itself completed; the tests incorrectly asserted that `JdbcTemplate.queryForMap()` returns `OffsetDateTime` for PostgreSQL `TIMESTAMPTZ` columns. The PostgreSQL JDBC driver exposes these values as `java.sql.Timestamp` in this query path.
- Corrected assertions to expect `Timestamp` and check that completion timestamps are populated and retry scheduling is within the expected time window. No production SQL or service behavior was changed for this failure.
- This correction is based on the provided test output. The backend suite has not been rerun in this environment; rerun `zsh scripts/test/prd-5.zsh` to verify.


## Test5 follow-up — retry timestamp expectation correction (2026-11-30)

- The subsequent PRD-5 test run reported one failure in `retryStatusKeepsCompletionNullAndSetsRetryTimestamp`: the assertion expected the retry timestamp to be before the current time, but the implementation correctly schedules the retry 60 seconds in the future.
- Updated the integration test to capture the time immediately before `finish()` and assert the scheduled retry is within a tolerant 58–62 second future window. This validates the intended retry delay and avoids comparing the value against a later current-time instant incorrectly.
- No production behavior or SQL was changed for this test-only correction.
