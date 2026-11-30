# Product Requirements Document — Security & Reliability Refinement

**Status:** OWNER-APPROVED — IMPLEMENTED; AUTOMATED TEST PASSED; CLOSED (2026-11-30)
**Verification result:** 5 PASS · 0 FAIL · 0 BLOCKED · 1 SKIP (optional Live API suites)  
**Version:** 0.1.0  
**Initiative:** PRD-5 — Security & Reliability Refinement  
**Predecessors:** PRD-1 MVP, PRD-2 UI Refactor, PRD-3 Member Management, PRD-4 Campaign Email Push.

## 1. Executive Summary

This initiative addresses focused findings from a code review of the current project baseline. It improves abuse resistance for authentication and password-reset endpoints, removes SMTP delivery from the password-reset HTTP request path, and strengthens the consent checkpoint for campaign marketing email. It also adds targeted regression and integration tests.

The work is a security/reliability refinement, not a redesign of authentication, member registration, campaign delivery, or email marketing.

## 2. Problem Statement

The review identified:
- Login has no visible endpoint rate limit, leaving password guessing and credential-stuffing attempts insufficiently throttled.
- Registration and password-reset throttles are held in JVM-local maps; limits do not coordinate across instances, are reset on restart, and can grow with attacker-controlled keys.
- Password-reset requests synchronously perform SMTP work, creating response-time differences and tying API latency to mail-provider availability.
- Campaign-email consent is checked again before provider submission, but a withdrawal can race with the final check and submission; the exact in-flight send semantics need a deliberate, testable contract.

## 3. Goals

1. Apply effective rate limits to login, registration, password-reset request, and password-reset confirmation endpoints.
2. Provide a bounded, safe rate-limit implementation with a documented deployment mode and clear fail-open/fail-closed policy.
3. Queue password-reset email for asynchronous delivery; keep the request response generic and independent of SMTP timing.
4. Preserve token lifecycle security, expiry, single-use semantics, session revocation, and password policy.
5. Make campaign marketing-email consent withdrawal effective for deliveries that have not begun provider submission, and document behavior for sends already in-flight.
6. Add automated tests for rate-limit boundaries, generic reset responses, queue behavior, and concurrent consent withdrawal.
7. Improve operational visibility without exposing credentials, tokens, full recipient addresses, or sensitive request data.

## 4. Non-goals

- Authentication redesign, replacing JWT/cookie/CSRF behavior, or changing role authorization.
- Adding MFA, CAPTCHA, identity verification, or new account recovery channels.
- Changing registration requirements or member lifecycle behavior.
- Changing campaign audience snapshots, Inbox delivery, email content authoring, unsubscribe UI, or production enablement gates.
- Automatically retrying ambiguous SMTP outcomes or changing PRD-4's `UNKNOWN` reconciliation policy.
- Multi-backend campaign-email worker coordination unless required by the selected rate-limit architecture; PRD-4's single-instance worker constraint remains.
- General UI redesign or unrelated cleanup.

## 5. Personas

| Persona | Need |
|---|---|
| Member | Login and recovery endpoints remain usable without revealing account existence or being abused. |
| Admin / Operator | Understand and tune limits, observe throttling and reset-email queue health without exposing sensitive data. |
| Platform Operator | Deploy consistent limits across application instances and handle dependency outages deliberately. |
| Marketing recipient | Consent withdrawal is honored before a delivery enters provider submission; concurrent/in-flight behavior is transparent and auditable. |

## 6. Requirements

### 6.1 Authentication Rate Limiting
- Apply rate limiting to `POST /api/v1/auth/login`.
- Use at least IP/network-keyed and normalized-account-keyed dimensions, with privacy-safe hashing of account keys.
- Return a stable throttling response (`429`) with a generic message and appropriate retry guidance; do not disclose whether an account exists or is active.
- Apply limits before expensive password-hash verification where appropriate, while preserving safe validation and account-enumeration behavior.
- Limit key cardinality and expiration; avoid unbounded attacker-controlled memory structures.
- Limits are configurable and documented. Initial defaults must be chosen during Phase 0 and reviewed before acceptance.
- Define and test behavior if the shared rate-limit backend is unavailable (explicit policy, not accidental behavior).

### 6.2 Registration and Password-Reset Throttling
- Preserve existing endpoint limits as policy baselines, but migrate them away from unbounded JVM-local maps.
- Apply independent IP and normalized-email/token dimensions where appropriate; store hashed identifiers.
- Avoid throttle-key memory leaks and restart/multi-instance inconsistencies.
- Ensure rate-limit errors do not reveal whether a member account exists.

### 6.3 Shared Rate-Limit Infrastructure
- Introduce a rate-limit abstraction so controllers are not coupled to implementation details.
- Phase 0 will decide the backend based on current deployment constraints and dependencies (e.g. gateway-level limiter or shared datastore such as Redis); the plan does not mandate a new infrastructure dependency without approval.
- Provide a local/dev fallback only if its limitations are explicit and it cannot be mistaken for production-grade distributed enforcement.
- Define time-window algorithm, key normalization, TTL, response contract, metrics, and outage behavior.
- Protect against spoofed forwarded IP headers: trust proxy headers only from configured trusted proxies.

### 6.4 Asynchronous Password-Reset Email
- The request endpoint must persist the reset-token lifecycle and enqueue an email job rather than synchronously invoking SMTP.
- HTTP response remains generic and does not reveal account eligibility.
- Response latency must not depend on SMTP response time.
- Token remains opaque, high entropy, stored as a hash, expiring, single-use, and revocable; raw token is only available to the email job payload/secure delivery mechanism and must not be logged.
- Queue records must avoid storing raw token in plaintext unless an approved protected design is documented. Phase 0 must choose a safe payload strategy (e.g. encrypted payload with managed key, or a short-lived protected delivery record) and define deletion/retention.
- Queue worker must handle known transient failures with bounded retries and terminal failures; ambiguous provider outcomes must not cause unsafe duplicate sends.
- A reset request for an eligible account should enqueue a delivery; ineligible accounts should return the same response without queueing.
- Ensure multiple reset requests revoke older active tokens according to current behavior.
- Password reset confirmation continues revoking refresh sessions and invalidating prior tokens.

### 6.5 Campaign Email Consent Checkpoint
- Re-check current consent/suppression and recipient validity at a clearly defined final checkpoint immediately before provider submission.
- Withdrawal that is committed before the delivery enters provider-submission must prevent the send.
- Define concurrent semantics: if provider submission has already begun when withdrawal occurs, the send is considered in-flight and may complete; withdrawal applies to all subsequent submissions. This limitation must be explicit and observable.
- Make the final-checkpoint and withdrawal operations use a consistent coordination mechanism so tests can establish ordering (e.g. transactional state/claim coordination or another approved approach).
- Record the outcome/reason in the existing delivery state/audit fields where possible; do not introduce recipient-level UI exposure.
- Do not hold database locks across provider calls unless the technical design justifies it, documents impact, and tests contention/deadlock behavior.
- Do not automatically resend accepted or ambiguous (`UNKNOWN`) provider submissions.

### 6.6 Observability and Privacy
- Add metrics for rate-limit decisions, queue depth/age, reset email delivery outcomes, consent-suppressed deliveries, and worker health.
- Metrics/logs must not contain raw password, reset token, unsubscribe token, full recipient email, or message body.
- Use bounded labels; do not use raw IP, email, or token as metric labels.
- Sanitized errors only.

## 7. Success Criteria

- Rate limits are enforced consistently under concurrent requests and, for the selected production mode, across application instances.
- Limits are configurable and key storage is bounded/expiring.
- Login throttling tests cover correct credentials under limit, excessive attempts, key normalization, and generic response behavior.
- Password-reset request returns consistently without waiting for SMTP; queue worker can send, retry and terminally fail safely.
- No reset token is logged or exposed through queue/status APIs; tokens remain single-use and expire.
- Consent withdrawal committed before provider submission blocks the email; concurrent in-flight semantics are documented and tested.
- Existing authentication, registration, reset confirmation, PRD-4 campaign/inbox behavior and unsubscribe regressions pass.
- Implementation report records test evidence and any environment verification gaps.

## 8. Constraints & Guardrails

- Preserve HttpOnly cookies, refresh rotation, token-family reuse detection, CSRF, CORS allowlist, role boundaries and token-version invalidation.
- Preserve generic password-reset response and existing password policy.
- Keep production marketing sends disabled until PRD-4 release gates close.
- Avoid breaking existing API clients; use documented 429 response contract and maintain reset request response schema.
- Do not introduce new infrastructure as an implicit requirement; infrastructure decision is an explicit Phase 0 output.
- Changes must be scoped to findings, with no unrelated refactoring.

## 9. Dependencies / Decisions Required

Phase 0 must document:
- Rate-limiting implementation/backend and trusted proxy configuration.
- Per-endpoint default limits, windows, normalization and response behavior.
- Rate-limit dependency outage policy.
- Password-reset queue persistence and protected token payload approach.
- Retry/backoff and ambiguous SMTP outcome policy.
- Consent-send coordination mechanism and exact in-flight definition.
- Metrics and retention policy for queue records.

## 10. Delivery

Implementation is split into phases in [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md). Acceptance is measured against [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md). Owner approval was recorded on 2026-11-30. The approved scope has been implemented and its automated test gate passed on 2026-11-30; see [README](README.md) and [Implementation Report](IMPLEMENTATION_REPORT.md) for closure evidence and verification boundaries.
