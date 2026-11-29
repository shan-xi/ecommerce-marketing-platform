# ADR-EMAIL-001: Independent Campaign Email Delivery Channel

- **Status:** ACCEPTED — owner-approved design; implementation not started.
- **Date:** 2026-11-29
- **Related initiative:** [PRD-4 — Campaign Email Push](../README.md)
- **Decision register:** [Approved Decisions](../APPROVED_DECISIONS.md)

## Context

The platform currently publishes a campaign by persisting an immutable audience snapshot and an in-app delivery job in one transaction. A single in-process worker later creates member inbox records in bounded batches. SMTP configuration exists for password-reset email, but no campaign marketing-email channel exists.

Campaign email should extend reach without making SMTP availability a prerequisite for campaign publication or Inbox delivery. Marketing consent must be explicit and must not be inferred from registration or an existing email address.

## Accepted Decision

1. Add campaign email as a separate, optional per-campaign delivery channel, disabled by default.
2. Store campaign-specific email content separately from the existing in-app message: subject, preheader, headline, body, and CTA label.
3. Provide in-app preview only in v1; no test-send action, personalization placeholders, or arbitrary HTML.
4. During publication, create an independent Email job in the same transaction as the immutable audience snapshot and existing Inbox job when Email is enabled.
5. Use the same immutable audience snapshot; re-check current affirmative opt-in and unsubscribe suppression immediately before provider submission.
6. Existing and newly registered members default to not opted in. Registration is independent of marketing opt-in. Consent/withdrawal evidence is auditable.
7. Include unsubscribe in every marketing email. Use one-click POST; GET renders a preference/confirmation page and does not mutate state.
8. Process Email in an independent worker with recipient idempotency, bounded retries, and restart recovery. First release assumes one backend instance.
9. Retry known transient failures up to five attempts by default. Ambiguous provider acceptance becomes `UNKNOWN`, is not automatically retried, and requires audited reconciliation.
10. Report provider acceptance, not inbox delivery/read. Aggregate-only Admin reporting; no open/click tracking or bounce/complaint webhooks in v1.
11. Use multipart plain text plus restricted safe HTML, English-only content, and a backend-generated trusted campaign URL.
12. Preserve password-reset email semantics and keep marketing preferences separate from transactional email.
13. Gmail SMTP is local development/testing only; production requires an approved provider, sender identity, compliance, retention, and capacity readiness.

## Alternatives Considered

- **Send SMTP inside Publish:** rejected; creates request timeouts and couples campaign activation to provider availability.
- **Send email from the existing Inbox worker:** rejected; slow SMTP/provider throttling could delay Inbox delivery.
- **Reuse Inbox body as email body:** rejected; channel copy and formatting differ and require explicit authoring.
- **Allow implicit consent from registration or existing address:** rejected; marketing eligibility requires affirmative recorded opt-in.
- **Automatically retry ambiguous SMTP outcomes:** rejected; risks duplicate marketing emails when provider may already have accepted the message.
- **External queue/provider marketing platform:** deferred until scale/provider requirements justify it.

## Consequences

- Requires new persistence, API, Admin UI, member preference UI, unsubscribe flow, worker, operational controls, and tests.
- SMTP and PostgreSQL cannot participate in one atomic transaction; exactly-once delivery cannot be promised. `UNKNOWN` reconciliation is required for ambiguous outcomes.
- Production sending remains blocked until target-market legal review, sender identity/contact details, retention schedule, production provider, capacity target, and release tests are complete.
- Existing Phase 7 single-backend-instance deployment constraint remains for v1.
- This ADR records an approved design only. It does not indicate that any code, schema, API, or UI has been implemented.
