# Acceptance Criteria — Security & Reliability Refinement

**Status:** AUTOMATED TEST PASSED — CLOSED (2026-11-30)
**Recorded gate:** 5 PASS · 0 FAIL · 0 BLOCKED · 1 SKIP (optional Live API suites)

Checkboxes below retain the criterion-level verification record; the overall automated gate passed as recorded in the closure section. An unchecked criterion must not be interpreted as a failed automated test without checking its verification method and the test evidence.

## A. Login rate limiting
- [ ] Under configured limits, valid credentials authenticate normally.
- [x] Excessive attempts from a client/network key are throttled with HTTP 429.
- [x] Excessive attempts for a normalized account key are throttled.
- [ ] Error body and timing behavior do not reveal whether account exists or is active.
- [x] Rate-limit keys are normalized, hashed where identifiers are used, bounded and expiring.
- [ ] Concurrent attempts cannot bypass limits beyond documented tolerance.
- [x] Client IP is derived only from trusted proxy configuration; spoofed forwarded headers are ignored.
- [x] Backend outage behavior matches documented fail-closed policy (503).

## B. Registration and reset endpoint throttling
- [x] Existing registration and reset endpoint protections are migrated to selected shared/bounded infrastructure.
- [ ] Email normalization is consistent with identity lookup.
- [ ] Reset request responses remain identical for eligible and ineligible accounts.
- [ ] Restart/multi-instance tests cover the selected production enforcement mode.
- [x] No unbounded attacker-controlled in-memory throttle map remains in production enforcement path.

## C. Asynchronous password-reset email
- [x] Request endpoint creates a durable job for an eligible account without SMTP submission in request thread.
- [x] Response remains generic and schema-compatible.
- [ ] Response time is not materially coupled to provider latency.
- [x] Queue payload protects reset token; raw token is absent from logs, metrics and status APIs.
- [ ] Token hash, expiry, revocation and single-use behavior are preserved.
- [x] New request revokes prior active tokens as current contract requires.
- [x] Known transient failures retry within a configured bounded policy (five attempts).
- [ ] Permanent failures become terminal; ambiguous outcomes follow documented safe policy.
- [x] Terminal job payload is cleared.
- [ ] Reset confirmation invalidates refresh sessions and old tokens.
- [ ] Fake SMTP tests cover success, transient failure, permanent failure, timeout/ambiguous result and restart recovery.
- [ ] Outbox lifecycle integration tests verify SENT/FAILED terminal timestamps and payload cleanup, plus PENDING retry timestamp value and payload retention (latest retry-delay assertion correction applied; awaiting rerun).
- [ ] Runtime log scanner fails on password-reset outbox SQL grammar/type errors (including `completed_at` timestamp CASE inference).

## D. Campaign marketing-email consent coordination
- [x] Consent is checked at final submission checkpoint.
- [x] Withdrawal committed before submission gate prevents provider submission.
- [x] Withdrawal concurrent with already-started provider submission follows documented in-flight semantics.
- [x] Worker retries do not bypass consent re-check.
- [ ] Accepted and UNKNOWN outcomes are not automatically resent.
- [ ] Delivery is marked skipped with sanitized reason when consent is withdrawn.
- [ ] Tests deterministically cover withdrawal/send ordering and concurrency.
- [ ] Unsubscribe behavior and transactional email isolation remain intact.

## E. Security/privacy and regression
- [ ] No raw passwords, reset/unsubscribe tokens, message bodies, full email addresses or secret URLs in logs.
- [ ] Metric labels have bounded cardinality and exclude raw identifiers.
- [ ] Admin/member authorization, CSRF, CORS, cookie flags and refresh-token security regressions pass.
- [ ] Registration, login, password-reset, campaign publish, Inbox delivery, email delivery, unsubscribe, analytics and coupon tests pass.
- [ ] Frontend checks, backend test suite and migrations are run and results recorded.
- [ ] Implementation report lists actual tests, limitations and release gates.

## F. Owner acceptance
- [ ] Phase deliverables and implementation report reviewed.
- [ ] No unrelated changes included.
- [ ] Owner approval recorded before marking initiative accepted.


## Automated verification map

| Concern | Automated coverage |
|---|---|
| Shared fixed-window concurrency across application instances | `RateLimitConcurrencyIntegrationTest` (client-IP threshold, persisted bucket across service recreation, concurrent shared-store limit, fixed-window rollover and expiry cleanup) |
| Rate-limit backend outage / fail-closed response and bounded metric labels | `RateLimitServiceTest` |
| Login account-key throttling and normalized registration/reset email keys | `AuthFlowIntegrationTest`, `MemberRegistrationIntegrationTest` |
| Email normalization and generic reset response | `MemberRegistrationIntegrationTest` |
| Reset-token single use and session invalidation | `MemberRegistrationIntegrationTest` |
| Reset request does not synchronously call SMTP; a newer request revokes the previous token | `PasswordResetEmailOutboxDeliveryIntegrationTest` |
| Fake SMTP success, connection/SMTP 4xx retry, SMTP 5xx/auth permanent failure, ambiguous timeout, retry exhaustion and restart recovery | `PasswordResetEmailOutboxDeliveryIntegrationTest` |
| Outbox terminal timestamps, retry scheduling and payload cleanup | `PasswordResetEmailOutboxIntegrationTest` and `PasswordResetEmailOutboxDeliveryIntegrationTest` |
| Consent withdrawal/checkpoint concurrency, skipped reason and interrupted-send recovery | `CampaignEmailIntegrationTest` |
| Authentication, CSRF, CORS, role boundary and refresh rotation | `AuthSecurityIntegrationTest`, `RefreshRotationIntegrationTest`, `MemberRegistrationIntegrationTest` |
| Sensitive-data and SQL-error log scanning | `scripts/test/scan-logs.zsh` |

Run the full PRD-5 gate from the repository root on macOS with Docker Desktop and Java 21:

```zsh
zsh scripts/test/prd-5.zsh
```

The script runs frontend Node tests and the production typecheck/build (when dependencies are installed), focused PRD-5 backend tests, the complete backend `clean verify` suite (including Flyway migrations and PostgreSQL Testcontainers), and the security log scan. Build/typecheck also requires `npm ci` in `frontend`; SMTP provider E2E remains a separate environment-specific check.


## Automated gate closure record — 2026-11-30

The owner ran the PRD-5 automation suite and supplied the following result:

| Automated step | Result |
|---|---|
| Frontend Node test suite | PASS |
| Frontend typecheck and production build | PASS |
| Focused backend tests (authentication/security, refresh rotation, registration, rate limiting/concurrency, campaign email, database schema, password-reset outbox/delivery) | PASS |
| Backend Maven `clean verify` | PASS |
| Security log scan | PASS |
| Live API suites | SKIP — opt-in; fixture-dependent suites require separate opt-ins |

**Overall: 5 PASS, 0 FAIL, 0 BLOCKED, 1 SKIP.** PRD-5's automated test gate is passed and the initiative is closed for its approved scope.

### Explicit verification boundaries

- Live API suites were not run in this recorded invocation.
- Fake SMTP tests are controlled application tests; they do not establish real SMTP-provider deliverability.
- Production deployment readiness, provider configuration/deliverability, and production proxy/failover behavior are separate operational gates.
