# Implementation Plan — Security & Reliability Refinement

**Status:** CLOSED — implementation complete; automated test gate passed (2026-11-30)
**Verification result:** 5 PASS · 0 FAIL · 0 BLOCKED · 1 SKIP (optional Live API suites)  
**Scope:** Targeted remediation of code-review findings.

## Phase 0 — Approved technical decisions
- Rate limiting is database-backed PostgreSQL with expiring, hashed bucket keys and scheduled cleanup. Storage failure is fail-closed (HTTP 503).
- Login limits: 30/IP and 10/normalized-account per 15 minutes. Registration: 10/IP and 5/email per hour. Reset request: 5/IP and 3/email per hour. Reset confirmation: 10/IP and 5/token per hour.
- Client IP trusts forwarded headers only when the immediate remote address matches configured `TRUSTED_PROXY_CIDRS`; the chain is parsed from the trusted side; the proxy must sanitize/append the client address.
- Password-reset email is a durable outbox. Reset-token material is AES-GCM encrypted in the database; configure a high-entropy `PASSWORD_RESET_EMAIL_ENCRYPTION_KEY` (32+ characters) for production. Known transient SMTP rejections are retried with exponential delay up to five total attempts; the same reset token/link is reused only when non-acceptance is known. Permanent failures become `FAILED`; ambiguous provider outcomes and interrupted `PROCESSING` jobs become terminal `UNKNOWN` and are never automatically resent.
- Consent checkpoint serializes against preference withdrawal via the preference-row lock. A withdrawal committed before the checkpoint suppresses send; after checkpoint the provider submission is defined as in-flight and may complete. SMTP remains outside the database lock/transaction.
- Production marketing email gates and PRD-4 delivery reconciliation behavior remain unchanged.

**Implementation status:** expanded automated coverage and the ambiguous-outcome safety correction have been added. Full backend execution remains pending until Java/Maven dependencies and Docker/Testcontainers are available.

| Phase | Status |
|---|---|
| Phase 0 — Decisions | Approved and documented |
| Phase 1 — Login rate limiting | Implemented; focused and shared-store concurrency tests passed |
| Phase 2 — Registration/reset throttling | Implemented; normalized-key and fail-closed tests passed |
| Phase 3 — Async reset email | Implemented; fake SMTP success/retry/permanent/ambiguous/recovery tests passed |
| Phase 4 — Consent checkpoint | Implemented; concurrent withdrawal/checkpoint and skip-state tests passed |
| Phase 5 — Verification/docs | Completed; frontend, focused backend, full Maven verification, and security log scan passed |


## Phase 0 — Decisions & technical baseline (completed)

- Confirmed baseline code paths, current configuration, and test architecture.
- Selected PostgreSQL-backed shared rate-limit storage for the current deployment architecture.
- Defined login/register/reset-request/reset-confirm limits, normalization, TTLs, response contract, and fail-closed outage policy.
- Defined trusted-proxy handling for client IP extraction.
- Designed durable reset-email queue schema, AES-GCM token delivery payload, retention and retry policy.
- Defined consent withdrawal/send checkpoint and in-flight semantics.
- Reviewed migration/API compatibility and operational configuration.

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
- No automatic resend of accepted or ambiguous campaign-email submissions. Password-reset SMTP ambiguity follows the same conservative rule: mark `UNKNOWN` and require a fresh user request rather than automatically resend.
- No secrets or raw tokens in repository, ZIP, logs, metrics, or public API.
- Avoid DB locks across SMTP calls unless the approved design demonstrates necessity and safe behavior.


## Closure record — 2026-11-30

The owner-provided PRD-5 automation summary records **5 PASS, 0 FAIL, 0 BLOCKED, and 1 SKIP**. The five passing steps are frontend Node tests, frontend typecheck/production build, focused backend tests, backend Maven `clean verify`, and security log scan. The optional Live API suites were skipped by their opt-in configuration. PRD-5 is therefore closed with the status **Automated Test Passed**.

This closure does not claim live SMTP-provider deliverability or production deployment readiness; those remain separate environment-specific verification activities.
