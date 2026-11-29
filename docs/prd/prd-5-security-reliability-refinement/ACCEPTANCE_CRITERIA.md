# Acceptance Criteria — Security & Reliability Refinement

**Status:** Proposed; not yet implemented or tested.

## A. Login rate limiting
- [ ] Under configured limits, valid credentials authenticate normally.
- [ ] Excessive attempts from a client/network key are throttled with HTTP 429.
- [ ] Excessive attempts for a normalized account key are throttled.
- [ ] Error body and timing behavior do not reveal whether account exists or is active.
- [ ] Rate-limit keys are normalized, hashed where identifiers are used, bounded and expiring.
- [ ] Concurrent attempts cannot bypass limits beyond documented tolerance.
- [ ] Client IP is derived only from trusted proxy configuration; spoofed forwarded headers are ignored.
- [ ] Backend outage behavior matches documented fail-open/fail-closed policy and is observable.

## B. Registration and reset endpoint throttling
- [ ] Existing registration and reset endpoint protections are migrated to selected shared/bounded infrastructure.
- [ ] Email normalization is consistent with identity lookup.
- [ ] Reset request responses remain identical for eligible and ineligible accounts.
- [ ] Restart/multi-instance tests cover the selected production enforcement mode.
- [ ] No unbounded attacker-controlled in-memory throttle map remains in production enforcement path.

## C. Asynchronous password-reset email
- [ ] Request endpoint creates a durable job for an eligible account without SMTP submission in request thread.
- [ ] Response remains generic and schema-compatible.
- [ ] Response time is not materially coupled to provider latency.
- [ ] Queue payload protects reset token; raw token is absent from logs, metrics and status APIs.
- [ ] Token hash, expiry, revocation and single-use behavior are preserved.
- [ ] New request revokes prior active tokens as current contract requires.
- [ ] Known transient failures retry within a configured bounded policy.
- [ ] Permanent failures become terminal; ambiguous outcomes follow documented safe policy.
- [ ] Completed/expired job payload is purged or retained only according to approved retention.
- [ ] Reset confirmation invalidates refresh sessions and old tokens.
- [ ] Fake SMTP tests cover success, transient failure, permanent failure, timeout/ambiguous result and restart recovery.

## D. Campaign marketing-email consent coordination
- [ ] Consent is checked at final submission checkpoint.
- [ ] Withdrawal committed before submission gate prevents provider submission.
- [ ] Withdrawal concurrent with already-started provider submission follows documented in-flight semantics.
- [ ] Worker retries do not bypass consent re-check.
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
