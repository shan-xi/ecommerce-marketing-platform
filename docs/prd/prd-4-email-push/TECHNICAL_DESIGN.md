# Technical Design — Campaign Email Push

**Status:** Owner-approved architecture baseline; implementation evidence and verification limits are tracked in IMPLEMENTATION_REPORT.md. Concrete schema/API names may be finalized during implementation without changing the decisions in [Approved Decisions](APPROVED_DECISIONS.md).

## 1. Architecture

Add an independent campaign Email delivery path beside the existing Phase 7 Inbox path. Both jobs use the immutable `campaign_audience_members` publication snapshot. The Email worker is isolated from the Inbox worker and never sends synchronously from Publish.

```text
Publish transaction
  ├── campaign activation
  ├── immutable audience snapshot
  ├── existing Inbox job ──> Inbox worker ──> member inbox
  └── optional Email job ──> Email worker ──> SMTP/provider ──> member email
```

## 2. Persistence Concepts

Implementation should introduce equivalent structures for:

- DRAFT-only campaign email settings: enabled flag, subject, preheader, headline, body, CTA label, version/audit timestamps.
- Campaign email job: campaign ID, state, progress/cursor, counts, retry metadata, timestamps.
- Recipient delivery: campaign ID, member ID, state, skip/failure reason, attempts, next-attempt time, provider-accepted time, provider message ID if available, sanitized error, timestamps. Unique `(campaign_id, member_id, channel)` (or equivalent) is required.
- Marketing consent history/preference: member, purpose/channel, current state, notice/policy version, captured/withdrawn timestamps and sources.
- Unsubscribe credential: opaque high-entropy token stored safely (prefer hash at rest), scoped to marketing email and revocable/rotatable.

These are domain requirements, not mandated physical table names.

## 3. Publication Transaction

Within the existing publication transaction:

1. Lock and validate the DRAFT campaign.
2. Resolve and persist the existing immutable audience snapshot.
3. Create the existing Inbox delivery job unchanged.
4. If Email is enabled and content validates, create one independent Email job.
5. Commit campaign activation, snapshot, and jobs atomically.

No SMTP/provider call occurs inside the transaction. If Email is disabled, no Email job is created. Pausing after successful publication does not cancel committed jobs.

## 4. Consent and Recipient Suppression

- The snapshot defines the campaign audience only; it does not imply email consent.
- Existing members and new registrations default to not opted in. Missing consent evidence is suppression.
- Join snapshot members to current member/user records to obtain destination email.
- Re-check opt-in and unsubscribe state immediately before provider submission.
- Record `SKIPPED` with reason for no opt-in, withdrawal, missing/invalid email, or policy suppression.
- Consent changes after provider submission begins cannot recall a message already accepted. Define the transaction boundary so suppression is checked as late as practical and audit the decision.
- Marketing preference storage and unsubscribe credentials remain separate from password-reset tokens and semantics.

## 5. Worker, Idempotency, Retry, and Ambiguous Outcomes

First release assumes a single backend instance, consistent with the current Phase 7 deployment model. Email worker has its own schedule/guard, bounded batch, durable state, and restart recovery.

Recipient processing:

1. Claim a bounded batch and mark rows `PROCESSING`.
2. Re-check suppression immediately before send.
3. Render plain-text and restricted HTML multipart content.
4. Submit through the provider adapter.
5. On confirmed acceptance, persist `ACCEPTED` and provider message ID if available.
6. Retry known transient errors up to five attempts by default, nominally after 1m, 5m, 15m, 1h, and 6h (configurable with jitter).
7. Mark permanent errors `FAILED`; do not retry indefinitely.
8. If provider acceptance is ambiguous due to timeout/crash, mark `UNKNOWN` and do not automatically resend. Require audited operator reconciliation and explicit duplicate-risk acknowledgement before a manual resend.

SMTP and PostgreSQL cannot participate in one atomic transaction. Exactly-once delivery is not promised. The approved default favors avoiding duplicate marketing emails over automatic resend when provider acceptance is uncertain.

## 6. Email Rendering and URL Safety

- Build URL from trusted `CAMPAIGN_PUBLIC_BASE_URL` plus canonical public campaign route/ID.
- Never use request Host or arbitrary Admin-provided destination.
- Escape all dynamic values for HTML context.
- Use multipart plain text + restricted safe HTML; arbitrary raw HTML, scripts, forms, and unapproved external destinations are prohibited.
- No personalization placeholders, open pixels, click tracking, or tracking parameters in v1.
- English-only content in v1.
- Footer includes approved sender identity, required business/contact information, and unsubscribe/preference path.

## 7. Candidate API Surface

Final paths/DTOs must follow current API conventions and be added to the OpenAPI contract only during implementation.

| Method | Candidate path | Purpose |
|---|---|---|
| GET | `/api/v1/admin/campaigns/{campaignId}/email` | Read DRAFT email settings |
| PUT | `/api/v1/admin/campaigns/{campaignId}/email` | Create/update DRAFT email settings |
| POST | `/api/v1/admin/campaigns/{campaignId}/email/preview` | Render preview without sending |
| GET | `/api/v1/admin/campaigns/{campaignId}/email-delivery` | Aggregate Email status |
| POST | `/api/v1/admin/campaigns/{campaignId}/email-delivery/retry` | Retry known-not-accepted eligible failures |
| GET | `/api/v1/member/marketing-email/preferences` | Read member marketing preference |
| PUT | `/api/v1/member/marketing-email/preferences` | Record opt-in/withdrawal with audit evidence |
| GET | `/marketing-email/unsubscribe` | Render preference/confirmation page; no mutation |
| POST | `/marketing-email/unsubscribe` | One-click unsubscribe using opaque token |

Admin writes require ADMIN authorization and CSRF. Member preference changes require authenticated member authorization and CSRF. One-click unsubscribe POST uses an opaque scoped token and must be safe against replay. Do not mutate preference on GET because mail scanners may prefetch links.

## 8. Provider and Configuration

- Preserve existing `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, and `MAIL_FROM` behavior for password-reset email.
- Marketing sending uses a provider adapter with separate sender/reply-to/footer configuration and operational limits. It may reuse underlying SMTP connectivity but must not change password-reset semantics.
- `CAMPAIGN_PUBLIC_BASE_URL` is a trusted backend configuration value.
- Gmail SMTP is for local development/testing only. Production requires a selected provider, verified sender domain, approved identity, quotas, and rate limits.
- Secrets remain environment/secret-manager values and are never committed.

## 9. Admin Reporting and Observability

- Aggregate-only reporting in v1; no recipient-level delivery browser.
- Counts: audience, eligible, skipped, accepted-by-provider, pending, failed, unknown; include last progress timestamp and sanitized error summary.
- Job states: `PENDING`, `PROCESSING`, `COMPLETED`, `COMPLETED_WITH_ERRORS`.
- A job is complete only when all recipient rows are terminal. Failed or unknown rows yield `COMPLETED_WITH_ERRORS`; skipped rows are terminal and separately counted.
- Metrics: queue depth, oldest pending age, accepted, skip reason, retry, unknown, terminal failure, worker health.
- Never log credentials, full addresses, bodies, tokens, or secret-bearing URLs.

## 10. Retention, Deployment, and Release

- Consent and delivery evidence follow a documented jurisdiction-approved retention schedule. Exact durations are configuration/policy decisions to be finalized before production launch.
- Single backend instance for v1; do not assume safe multi-instance claiming. A later scale-out requires a separate worker ownership/locking design.
- Production sending remains disabled until legal/compliance, sender identity, retention, provider, capacity, and acceptance gates are complete.

## 11. Test Strategy

- Unit: consent evaluation, preference history, content validation, URL generation, HTML escaping, MIME rendering, retry classification, `UNKNOWN` behavior.
- Integration: publish transaction creates both jobs atomically; disabled Email creates no Email job; immutable audience reuse; suppression at send time; unsubscribe; uniqueness; restart recovery.
- Failure injection: SMTP connect timeout, authentication failure, rate limit, provider rejection, timeout after possible acceptance, database failure after provider acceptance.
- Cross-channel: Email failure does not delay/fail Inbox; Inbox failure does not prevent Email worker progress.
- Security: Admin/member authorization and CSRF, token entropy/hash/replay, scanner-safe GET, log redaction, HTML injection, Host-header poisoning.
- End-to-end: desktop/mobile email rendering and campaign destination; unsubscribe and preference update.
