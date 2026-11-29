# Implementation Plan — Security & Reliability Refinement

**Status:** PROPOSED — pending owner approval  
**Scope:** Targeted remediation of code-review findings. No implementation is represented as complete.

## Phase 0 — Decisions & technical baseline

- Confirm baseline code paths, current configuration, and test architecture.
- Select rate-limit implementation (gateway or shared backend) and deployment assumptions.
- Define login/register/reset-request/reset-confirm limits, normalization, TTLs, response contract, and dependency outage policy.
- Decide trusted-proxy handling for client IP extraction.
- Design reset-email queue schema and protected token delivery payload; define retention and retry policy.
- Define consent withdrawal/send coordination and in-flight semantics.
- Review migrations, API compatibility, operational metrics, and security logging.

**Exit criteria:** decisions are documented and owner-approved; implementation can proceed without unresolved security-critical design choices.

## Phase 1 — Rate-limit foundation and login protection

- Introduce a rate-limit service/interface and bounded implementation.
- Implement IP/network and normalized-account dimensions for login.
- Apply limit before expensive authentication work where safe.
- Return a stable 429 response and retry metadata.
- Configure trusted proxy handling and privacy-safe hashed account keys.
- Add tests for limits, concurrency, expiry, normalization, spoofed headers, and backend failure policy.

**Exit criteria:** login abuse controls are effective under tests; response does not reveal account existence; production deployment mode is documented.

## Phase 2 — Registration and password-reset throttling migration

- Replace JVM-local `ConcurrentHashMap` throttles in registration/password-reset endpoints.
- Preserve or deliberately tune existing policy baselines with approval.
- Use bounded/expiring keys and shared enforcement in supported deployment mode.
- Add coverage for IP/email/token dimensions, concurrent attempts, expiry, restarts and multi-instance behavior (where applicable).
- Ensure throttle storage/metrics do not retain sensitive identifiers.

**Exit criteria:** no endpoint relies on an unbounded process-local throttle map for production enforcement; regression tests confirm generic reset response.

## Phase 3 — Durable asynchronous password-reset email

- Add durable reset-email job/outbox storage and worker.
- Persist reset token hash and protected delivery material according to Phase 0 decision.
- Enqueue eligible reset email inside the request transaction; do not send SMTP in controller request.
- Implement bounded retries for known transient errors, terminal failure handling, and safe ambiguous-outcome behavior.
- Ensure job payload and logs never expose reset token; delete/expire protected payload on completion/expiry.
- Preserve revocation of prior active reset tokens and single-use confirmation semantics.
- Add queue health and delivery metrics; no member-facing recipient status API.

**Exit criteria:** request response timing is independent of SMTP; job lifecycle/retry tests pass; token security and reset flow regression tests pass.

## Phase 4 — Campaign consent checkpoint coordination

- Review existing preference/unsubscribe schema and worker claim flow.
- Implement a consistent coordination mechanism between unsubscribe/withdrawal and the final send checkpoint.
- Establish the ordering contract: withdrawal committed before provider submission prevents submission; a submission already in-flight may complete and is not automatically resent.
- Keep SMTP outside database transactions/locks unless approved design explicitly justifies otherwise.
- Record skip reason and audit/metric signals for consent suppression.
- Add deterministic concurrency tests for withdrawal-before-checkpoint, withdrawal-after-checkpoint/in-flight, worker retry, and restart recovery.

**Exit criteria:** consent behavior is deterministic and documented; no send occurs after a withdrawal that precedes the final submission gate; PRD-4 `UNKNOWN` and accepted states remain unchanged.

## Phase 5 — Regression, operational readiness & documentation

- Run frontend tests/typecheck/build.
- Run backend unit/integration tests and migration verification.
- Test rate-limit behavior in configured deployment mode; test reset queue with fake SMTP and controlled provider failures.
- Verify campaign consent concurrency, unsubscribe behavior, Inbox isolation, campaign state and analytics regression.
- Review logs/metrics for sensitive data and bounded cardinality.
- Update shared security/API/database/operations docs only where accepted implementation changes alter the current contract.
- Produce implementation report, acceptance checklist, and delivery ZIP.

**Exit criteria:** acceptance criteria met; results and environment limitations recorded; owner accepts implementation.

## Guardrails

- No auth architecture changes, role changes, MFA, CAPTCHA, or unrelated refactors.
- Preserve cookie security, CSRF, CORS, refresh rotation/reuse detection and token invalidation.
- Reset request response remains generic; do not expose account eligibility.
- Marketing consent remains affirmative opt-in; production marketing sends remain gated by PRD-4.
- No automatic resend of accepted or ambiguous campaign-email submissions.
- No secrets or raw tokens in repository, ZIP, logs, metrics, or public API.
- Avoid DB locks across SMTP calls unless the approved design demonstrates necessity and safe behavior.
