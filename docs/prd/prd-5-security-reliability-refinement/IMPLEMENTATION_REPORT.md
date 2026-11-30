# PRD-5 Implementation Report

**Status:** Implementation and automated coverage expanded; backend execution pending  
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
- Up to five total attempts for known transient failures; known permanent failures become terminal. Ambiguous SMTP outcomes and interrupted `PROCESSING` jobs become terminal `UNKNOWN` and are never automatically resent.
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
| Frontend Node tests | PASS — 66/66 |
| Frontend build/typecheck | BLOCKED — dependencies absent (`react`, types, Node definitions) |
| Backend Maven tests | BLOCKED — Maven wrapper download failed (network unavailable) |
| Flyway migration verification | BLOCKED — backend dependencies/runtime unavailable |
| Password-reset fake SMTP tests | New automated coverage added; execution pending in a Docker/Testcontainers-capable environment |
| Consent concurrency integration tests | New deterministic race coverage added; execution pending in a Docker/Testcontainers-capable environment |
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
- Verification in the current environment: Frontend Node tests 66/66 passed; security scanner logic simulation passed with 0 findings. Maven integration verification could not be rerun because the environment lacks Zsh and Maven wrapper download was blocked by DNS/network access. Re-run `zsh scripts/test/prd-5.zsh` locally to confirm full verification.


## Test5 follow-up — Outbox completion timestamp SQL typing (2026-11-30)

- Fixed PostgreSQL timestamp type inference in the password-reset outbox `finish()` update. The `completed_at` CASE expression now explicitly casts the bound timestamp to `TIMESTAMPTZ` and the null branch to `NULL::TIMESTAMPTZ`, avoiding PostgreSQL's inference of an untyped CASE result.
- Added PostgreSQL integration coverage for SENT, FAILED, and retry-to-PENDING lifecycle updates: terminal states populate `completed_at` and clear encrypted payload; retry state leaves completion null, schedules `next_attempt_at`, and retains payload.
- Extended the automation security/log scan to flag the known class of password-reset outbox SQL grammar/type errors in captured runtime logs.
- Historical verification note from this earlier delivery attempt: source and test changes had been reviewed, but automated execution was then pending in an environment with Java/Maven dependencies and Docker/Testcontainers. This interim status is superseded by the final owner-run pass recorded below.


## Test5 execution follow-up — test assertion correction (2026-11-30)

- The supplied PRD-5 run reached Maven test execution and reported 96 tests with 3 failures, all in `PasswordResetEmailOutboxIntegrationTest`. The application update itself completed; the tests incorrectly asserted that `JdbcTemplate.queryForMap()` returns `OffsetDateTime` for PostgreSQL `TIMESTAMPTZ` columns. The PostgreSQL JDBC driver exposes these values as `java.sql.Timestamp` in this query path.
- Corrected assertions to expect `Timestamp` and check that completion timestamps are populated and retry scheduling is within the expected time window. No production SQL or service behavior was changed for this failure.
- This correction is based on the provided test output. The backend suite has not been rerun in this environment; rerun `zsh scripts/test/prd-5.zsh` to verify.


## Test5 follow-up — retry timestamp expectation correction (2026-11-30)

- The subsequent PRD-5 test run reported one failure in `retryStatusKeepsCompletionNullAndSetsRetryTimestamp`: the assertion expected the retry timestamp to be before the current time, but the implementation correctly schedules the retry 60 seconds in the future.
- Updated the integration test to capture the time immediately before `finish()` and assert the scheduled retry is within a tolerant 58–62 second future window. This validates the intended retry delay and avoids comparing the value against a later current-time instant incorrectly.
- No production behavior or SQL was changed for this test-only correction.


## PRD-5 automation completion pass (2026-11-30)

### Safety correction

- The previous password-reset worker treated every SMTP exception as retryable and requeued interrupted `PROCESSING` jobs. That could duplicate a reset email when the provider accepted a message but the client timed out or the process stopped before persisting `SENT`.
- The worker now retries only known transient non-acceptance cases (connection establishment failures and explicit SMTP 4xx responses), up to five total attempts. Known permanent failures (including SMTP authentication/preparation failures and explicit SMTP 5xx responses) become `FAILED`.
- Timeouts and unclassified provider failures become terminal `UNKNOWN`. A `PROCESSING` job found during startup recovery also becomes `UNKNOWN`. Both outcomes clear the encrypted payload and are excluded from automatic claims. The member can request a new reset link.
- Added Flyway V7 to permit the `UNKNOWN` password-reset job state. Existing V6 migration remains unchanged.
- A successful SMTP call followed by a database status-write failure is never converted to `PENDING`; the worker attempts to persist `UNKNOWN`, and startup recovery remains conservative if the database was unavailable.

### Automated coverage added

- `RateLimitServiceTest`: database outage fails closed with HTTP 503; metrics use bounded scope/outcome labels.
- `AuthFlowIntegrationTest` and `MemberRegistrationIntegrationTest`: login, registration and reset email keys normalize case/whitespace; excess attempts return generic 429 with `Retry-After`.
- `RateLimitConcurrencyIntegrationTest`: client-IP threshold, persisted buckets across service recreation, fixed-window rollover/expiry cleanup, and concurrent requests through two independent service instances sharing one PostgreSQL limit.
- `MemberRegistrationIntegrationTest`: password-reset rate-limit key is shared across uppercase/lowercase and surrounding-whitespace variants.
- `PasswordResetEmailOutboxDeliveryIntegrationTest`: request path does not call SMTP; newer reset requests revoke prior tokens; fake SMTP success; known connection/SMTP 4xx retry; SMTP 5xx/auth permanent failure; ambiguous timeout; five-attempt exhaustion; restart recovery; transactional reset email is independent of marketing opt-out.
- `CampaignEmailIntegrationTest`: concurrent consent withdrawal/checkpoint ordering; withdrawn recipient is persisted as `SKIPPED` with a sanitized reason; `ACCEPTED` deliveries remain terminal; interrupted provider work becomes `UNKNOWN` and is not requeued.
- `scripts/test/scan-logs.zsh`: expanded scans for full email addresses, reset/unsubscribe token URLs, password-reset body text, credentials and outbox SQL errors.
- `scripts/test/run.zsh --scope prd5` now includes the new integration test classes before the complete backend verification run.

### Execution environment and release gate

This delivery environment has Java 21 and Node.js, but does not have Docker, zsh, a local Maven executable, or a cached Maven Wrapper distribution. Maven Wrapper attempted to download Maven and failed because DNS/network access is unavailable. PostgreSQL Testcontainers therefore cannot start here. The frontend Node suite passed 66/66 in this delivery environment. The backend integration suite must still be run on the owner's macOS/Docker environment with `zsh scripts/test/prd-5.zsh`.

Historical gate instruction from the earlier attempt; it was satisfied by the owner's subsequent successful run recorded below. The fake SMTP tests verify application behavior against a controlled JavaMailSender mock; they are not a live SMTP-provider deliverability test.


## Delivery-environment verification (2026-11-30)

| Check | Result |
|---|---|
| `npm --prefix frontend test` | **PASS — 66/66** |
| Security scanner Python syntax and sensitive-pattern fixtures | **PASS**; actual repository scan found no existing log/report files to inspect |
| Markdown relative links and heading anchors | **PASS — 133 Markdown files checked** |
| Shell script parser check (`bash -n`) | **PASS** for the updated test orchestrator and scanner; this is not a substitute for running under zsh |
| Java parser check | No Java syntax errors detected; full type resolution/compilation unavailable without Maven dependencies |
| Frontend typecheck/production build | **BLOCKED** — `frontend/node_modules` is absent |
| Backend focused/full Maven tests and Flyway/Testcontainers | **BLOCKED** — Docker and zsh are absent; Maven Wrapper download failed due DNS/network access |

The new backend tests are delivered but have **not** been executed in this environment. On macOS, run `zsh scripts/test/prd-5.zsh` from the project root after `npm ci` in `frontend` and ensuring Docker Desktop is running. Review `test-results/automation/summary.txt`; PRD-5 remains unverified until all required steps pass.

**Operational boundary:** the password-reset outbox has durable PostgreSQL claims and conservative `UNKNOWN` handling, but it does not yet persist worker ownership leases/heartbeats. Do not interpret the rate-limit multi-instance tests as proof that multiple password-reset schedulers are production-ready; add lease-based ownership and stale-claim recovery before relying on multiple active backend schedulers.


## PRD-5 automation rerun fixes — 2026-11-30

- Fixed the `RateLimitService` two-argument test constructor by explicitly casting the absent optional `MeterRegistry` to `MeterRegistry`, removing the overload ambiguity with `ObjectProvider<MeterRegistry>`.
- Changed the automation runner to write numbered, bounded-length log filenames while retaining the full test-step description in `summary.txt`. This avoids macOS filename-length failures for long focused-test selectors.
- Narrowed the default security scan roots to project `logs/` and `test-results/`; unrelated `/tmp` API-test scratch data is no longer swept into the project scan. Explicit paths can still be supplied to `scan-logs.zsh` when they should be audited.
- The email detector continues to flag ordinary full email addresses but ignores reserved test/example domains (`.test`, `.invalid`, `.example`, `.localhost`, and `example.com/.org/.net`) used by deterministic fixtures. Token, credential, reset-link and outbox SQL error patterns remain enabled.
- Historical verification status for that delivery attempt: scanner pattern fixtures and source-level checks were run where available, and the full Maven/Testcontainers run still needed owner confirmation. The owner subsequently completed that run successfully; see the final closure record below.

- Fixed three `NamedParameterJdbcTemplate` calls in `CampaignEmailIntegrationTest`: they now use named `:id` placeholders with `Map.of("id", delivery)` and the supported `(sql, params, requiredType)` overload. This resolves the test-compilation errors reported by the PRD-5 run.
- Tightened the email detector's final domain label to alphabetic characters (2–63 chars). This prevents npm package/version text such as `frontend@0.1.0` from being misclassified as an email address while preserving detection of normal email domains.
- Latest local verification for this delivery: frontend Node tests **66/66 PASS**; scanner passes against the project tree and does not flag npm package/version metadata; scanner fixture confirms a normal non-test email address is still detected. Maven/Testcontainers execution remains unverified because Maven Wrapper distribution download and Docker are unavailable in this environment.


## Registration and password-reset rate-limit transaction isolation — 2026-11-30

The latest macOS Testcontainers run exposed one remaining backend failure:
`MemberRegistrationIntegrationTest.registrationRateLimitUsesTheSameNormalizedEmailKey`
expected HTTP 429 but received HTTP 409. The root cause was that the registration endpoint wrapped both rate-limit accounting and member creation in one transaction. Duplicate-email conflicts rolled back the rate-limit bucket update, allowing repeated attempts to avoid accumulating the email-based limit. The same transaction-boundary coupling also affected password-reset request/confirmation attempts that ended in business validation failures.

Corrected by moving the transactional database work for registration and password-reset operations into the dedicated `MemberAuthService`. The controller now performs rate-limit checks before entering those business transactions. Each rate-limit update therefore commits independently and cannot be rolled back by a later duplicate-email conflict or invalid reset token. This avoids requiring a second database connection for nested `REQUIRES_NEW` transactions under load.

The existing registration normalization/rate-limit integration test is the regression test for the reported 409-vs-429 failure. Backend Maven/Testcontainers must be rerun on macOS to confirm the correction; this delivery environment does not provide Docker or Maven.


### Follow-up static verification — 2026-11-30

- Frontend Node tests: **66/66 PASS**.
- Security log scanner: **PASS** (1 file scanned in this clean delivery workspace).
- Shell parser check: **PASS** (`bash -n` for the two test scripts; the runner still needs to be executed with zsh on macOS).
- Modified Java files: `javac` syntax parsing found no syntax diagnostics. Full type checking and Spring/Testcontainers execution were not possible here because Maven, Docker, and the Maven Wrapper distribution are unavailable.


## Final automated verification and closure — 2026-11-30

**Initiative status: CLOSED — AUTOMATED TEST PASSED.**

The owner ran the delivered PRD-5 automation suite locally and provided this recorded summary (`test-results/automation/summary.txt`, 2026-11-30 12:24:11 CST):

| Check | Result |
|---|---|
| Frontend Node test suite | **PASS** |
| Frontend typecheck and production build | **PASS** |
| Focused backend tests — authentication/security, refresh rotation, registration, rate-limit service/concurrency, campaign email, database schema, password-reset outbox/delivery | **PASS** |
| Backend Maven `clean verify` | **PASS** |
| Security log scan | **PASS** |
| Live API suites | **SKIP** — opt-in; fixture-dependent suites require separate opt-ins |

**Overall result: 5 PASS · 0 FAIL · 0 BLOCKED · 1 SKIP.**

This successful owner-environment run supersedes the earlier delivery-environment notes in this report that said backend/Testcontainers execution was pending or blocked. Those notes are retained above as historical records of earlier attempts; they are not the final verification status.

### Closure boundaries

- The optional Live API suites were not run in this invocation.
- Fake SMTP tests validate application behavior using a controlled test sender; real SMTP-provider deliverability was not tested.
- Production provider configuration/deliverability, proxy topology/failover, and production readiness remain separate operational checks and are not claimed as passed by this automated test result.
