# ADR-EMAIL-001: Independent Campaign Email Delivery Channel

- **Status:** PROPOSED — not accepted; requires owner approval.
- **Date:** 2026-11-29
- **Related initiative:** [PRD-4 — Campaign Email Push](../README.md)

## Context

The platform currently publishes a campaign by persisting an immutable audience snapshot and an in-app delivery job in one transaction. A single in-process worker later creates member inbox records in bounded batches. The platform also has SMTP configuration for password-reset email, but no campaign marketing-email channel.

Campaign email should extend reach without making SMTP availability a prerequisite for campaign publication or inbox delivery.

## Proposed Decision

Add campaign email as a separate, optional delivery channel:

1. Store campaign-specific email content separately from the existing in-app message.
2. During publication, create an independent email job in the same transaction as the existing audience snapshot and in-app job when email is enabled.
3. Use the same immutable audience snapshot; do not re-evaluate audience rules.
4. Process email in an independent asynchronous worker with recipient-level idempotency, bounded retry and restart recovery.
5. Re-check marketing-email suppression immediately before sending and provide a secure unsubscribe path.
6. Keep password-reset email semantics and preference behavior separate.
7. Report SMTP acceptance distinctly from confirmed inbox delivery.

## Alternatives

- **Send SMTP inside Publish:** rejected; creates request timeouts and couples campaign activation to provider availability.
- **Send email from the existing inbox worker:** not preferred; slow SMTP and provider throttling could delay inbox delivery.
- **Reuse in-app body as email body:** not preferred; copy and formatting needs differ and should be explicit.
- **External queue/provider marketing platform:** deferred until scale/provider requirements justify it.

## Consequences and Open Risks

- Requires new persistence, API, Admin UI, unsubscribe/preference handling, operational controls and tests.
- SMTP and PostgreSQL cannot participate in one atomic transaction. A crash after SMTP acceptance but before recording acceptance creates an ambiguous duplicate/loss trade-off; exactly-once delivery must not be promised.
- Marketing consent, default preferences, unsubscribe requirements, sender identity and retention are release blockers pending owner/legal review.
- Existing Phase 7 single-backend-instance constraint remains unless a separate worker ownership design is approved.
