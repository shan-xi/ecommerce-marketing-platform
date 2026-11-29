# Implementation Plan — Campaign Email Push

**Status:** IMPLEMENTED — OWNER-APPROVED. Email Push tests passed; evidence is tracked in IMPLEMENTATION_REPORT.md.  
**Scope:** Implementation delivery sequence and recorded phase completion. Production release gates remain outstanding.

**Accepted delivery:** Phases 1–4 implemented and owner-approved after Email Push tests passed. Phase 5 production-readiness and environment-dependent end-to-end gates are not claimed complete.

## Phase 0 — Pre-implementation readiness

- Complete target-market legal/compliance review.
- Approve sender identity, contact/footer details, and retention schedule.
- Select production provider and verify sender domain, quotas, and rate limits.
- Define audience/throughput target and test environment.
- Confirm current Phase 7 single-backend-instance deployment constraint.

**Exit criteria:** All production-readiness decisions are documented. Local-only implementation may proceed earlier with test recipients and explicit test opt-in fixtures, but production sending remains disabled.

## Phase 1 — Consent and member preferences — IMPLEMENTED / ACCEPTED

- Add marketing-email preference/consent history with explicit opt-in and withdrawal evidence.
- Existing members and new registrations default to not opted in.
- Add member-facing preference controls; registration remains independent of opt-in.
- Implement opaque unsubscribe tokens, preference page, and one-click POST endpoint/headers.
- Ensure password-reset and transactional email remain independent.

**Exit criteria:** Consent audit, default suppression, opt-in, withdrawal, unsubscribe, replay/scanner safety, and transactional-email isolation tests pass.

## Phase 2 — Campaign email authoring — IMPLEMENTED / ACCEPTED

- Add DRAFT-only email enablement (default off).
- Add separately authored subject, preheader, headline, body, and CTA label.
- Validate lengths and restricted-safe content; no personalization placeholders.
- Generate campaign link from trusted `CAMPAIGN_PUBLIC_BASE_URL`.
- Add in-app preview only; no test-send action in v1.

**Exit criteria:** Admin can save, edit, validate, and preview email settings without changing existing Inbox content or sending mail.

## Phase 3 — Durable email delivery — IMPLEMENTED / ACCEPTED

- Add independent campaign Email job and recipient-delivery persistence.
- Create Email job in the publication transaction only when enabled; reuse the immutable audience snapshot.
- Add independent single-instance worker, bounded batches, configurable rate limit, idempotency, and restart recovery.
- Re-check consent immediately before provider submission.
- Implement five-attempt default backoff for known transient failures and `UNKNOWN` reconciliation for ambiguous provider outcomes.
- Reuse provider adapter infrastructure without changing password-reset semantics.

**Exit criteria:** Publish transaction, disabled-channel behavior, isolation, retry, idempotency, restart recovery, skip reasons, and ambiguous outcome tests pass.

## Phase 4 — Admin operations and observability — IMPLEMENTED / ACCEPTED

- Display aggregate Email delivery status separately from Inbox status.
- Include audience/eligible/skipped/accepted/pending/failed/unknown counts and sanitized errors.
- Support retry only for known-not-accepted retryable failures; require explicit reconciliation for `UNKNOWN`.
- Add queue, age, accepted, skipped, retry, unknown, failure, and worker-health metrics.

**Exit criteria:** Admin authorization/CSRF, aggregate privacy, manual retry audit, and operational alert tests pass.

## Phase 5 — End-to-end and production readiness — RELEASE GATES OPEN

- Test desktop/mobile multipart rendering, campaign destination, unsubscribe, suppression races, provider failures, and cross-channel isolation.
- Run security checks for HTML injection, token leakage/replay, Host-header poisoning, log redaction, and authorization.
- Complete provider capacity/load test against the approved numeric target.
- Verify production sender configuration and legal/compliance release evidence.

**Exit criteria:** All [acceptance criteria](ACCEPTANCE_CRITERIA.md) pass and every production release gate in [Remaining Release Gates](OPEN_DESIGN_QUESTIONS.md) is closed.

## Implementation guardrails

- Do not change the existing Inbox job/state machine unless a separately reviewed compatibility requirement demands it.
- Do not call SMTP inside the Publish HTTP request or database transaction.
- Do not automatically resend `ACCEPTED` or `UNKNOWN` records.
- Do not enable production marketing sends without affirmative consent and completed release gates.
- Keep the first release single-backend-instance; multi-instance worker coordination is out of scope.
