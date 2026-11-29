# Technical Design Proposal — Campaign Email Push

**Status:** Proposed architecture; not approved and not implemented. Names and endpoints below are candidates.

## 1. Current Architecture Reuse

The current backend is a Spring Boot modular monolith using PostgreSQL, JDBC, Flyway, and an in-process Phase 7 message worker. Phase 7 persists the audience snapshot and in-app delivery job during publication. Phase 8 supplies the public campaign landing page. PRD-3 added Spring Mail configuration for password-reset emails.

Reuse the existing SMTP provider configuration and mail infrastructure where appropriate, but keep campaign email orchestration in the message/engagement boundary and keep password-reset use cases separate.

## 2. Proposed Components

```text
Admin Campaign Workspace
  └─ Campaign Email Settings API
       └─ Campaign Email Settings Service
            └─ campaign_email_settings

Campaign Publish (existing transaction)
  ├─ campaign_audience_members (existing immutable snapshot)
  ├─ campaign_delivery_jobs (existing in-app job)
  └─ campaign_email_delivery_jobs (new independent job, if enabled)

In-App Worker (existing)
  └─ member_messages

Campaign Email Worker (new independent worker)
  ├─ campaign_email_deliveries
  ├─ member marketing preferences / suppression
  └─ JavaMailSender / SMTP provider
       └─ Member email with campaign landing-page URL

Unsubscribe endpoint
  └─ member marketing preference / unsubscribe token state
```

## 3. Candidate Persistence Model

All names are illustrative pending schema review.

### `campaign_email_settings`

One row per campaign, unique campaign ID. Fields may include campaign ID, enabled flag, subject, preheader, headline, body, CTA label, content format/version, created/updated timestamps. Writes are allowed only while the campaign is `DRAFT`.

### `member_marketing_preferences`

A member/channel preference record with subscription state, consent source, consent timestamp, updated timestamp, and optional policy/version metadata. Do not infer consent from account creation or the existence of an email address. Exact consent evidence and default state require owner/legal approval.

### `campaign_email_delivery_jobs`

One job per campaign with status, cursor or batch progress, attempt metadata, aggregate counts, sanitized last error, created/updated/completed timestamps. Add database constraints and indexes for job uniqueness and efficient pending work selection.

### `campaign_email_deliveries`

One logical row per campaign/member with status, skip/failure reason code, attempt count, last attempt, SMTP-accepted timestamp, provider message ID (if available), sanitized error and timestamps. Enforce unique `(campaign_id, member_id)`.

### Unsubscribe token

Use a high-entropy opaque token stored hashed, or a carefully reviewed signed token design. It must be scoped to a member and marketing channel, revocable/rotatable as required, and never logged. Avoid embedding raw email or member identifiers in the URL.

## 4. Publication Transaction

Within the existing campaign publication transaction:

1. Lock and validate the DRAFT campaign as today.
2. Resolve the audience and insert the existing immutable snapshot as today.
3. Create the existing in-app delivery job as today.
4. If campaign email is enabled and its content is valid, create one independent email job.
5. Commit campaign activation, snapshot, and both job records atomically.

No SMTP calls occur in the transaction. A zero-member audience produces no outbound sends and a completed/zero-recipient email job (exact status convention to be finalized).

## 5. Recipient Resolution and Suppression

- Use `campaign_audience_members` as the only audience source.
- Join to current user/member data to obtain destination email and personalization fields.
- Re-check current marketing preference immediately before provider submission.
- Persist a `SKIPPED` outcome and reason for opt-out, no email, invalid email, or other policy suppression.
- If preference state changes after a provider call begins, the exact race guarantee must be documented. A database lock cannot recall a message already accepted by SMTP.

## 6. Worker, Idempotency and Retry

Prefer an independent email worker so slow SMTP does not occupy or block the existing inbox worker. It may be in-process for the single-instance MVP, but must have its own scheduling guard, job claim transaction and recovery protocol.

Recommended recipient processing:
1. Claim a bounded batch and mark recipient rows `PROCESSING`.
2. Re-check suppression immediately before send.
3. Render safe plain-text and HTML multipart content.
4. Submit through the configured provider adapter.
5. Persist SMTP acceptance and provider message ID where available.
6. On transient errors, apply bounded exponential backoff with jitter and a configurable maximum attempt count.
7. On permanent errors, mark the recipient failed without retry.
8. Recover interrupted work on restart according to the approved provider-acceptance ambiguity policy.

**Important delivery limitation:** SMTP does not provide a transaction coordinated with PostgreSQL. If SMTP accepts a message but the process crashes before the database records acceptance, the platform cannot know with certainty whether retrying will duplicate the email. The owner must choose and document the preferred trade-off (possible duplicate vs possible lost email), and implementation must make ambiguous outcomes visible for reconciliation rather than claiming exactly-once delivery.

## 7. Email Rendering and Link Safety

- Build campaign URL from a configured public frontend base URL plus the known campaign route and UUID.
- Do not use the browser request Host header or Admin-provided URL as the canonical destination.
- Escape all dynamic values for HTML context.
- Prefer plain-text plus restricted HTML templates. Do not permit arbitrary raw HTML unless a sanitizer and threat model are approved.
- Use a text alternative for every HTML email.
- Keep subject/preheader/header/body/CTA semantically separate.
- Personalization placeholders are allowlisted and encoded; no SpEL, scripting, reflection, or arbitrary template evaluation.
- Do not append tracking parameters or tracking pixels unless separately approved.

## 8. Candidate API Surface

Final paths and DTOs must be aligned with the existing API conventions and approved OpenAPI contract.

| Method | Candidate path | Purpose |
|---|---|---|
| GET | `/api/v1/admin/campaigns/{campaignId}/email` | Read DRAFT email settings |
| PUT | `/api/v1/admin/campaigns/{campaignId}/email` | Create/update DRAFT email settings |
| POST | `/api/v1/admin/campaigns/{campaignId}/email/preview` | Render preview without sending |
| GET | `/api/v1/admin/campaigns/{campaignId}/email-delivery` | Aggregate email delivery status |
| POST | `/api/v1/admin/campaigns/{campaignId}/email-delivery/retry` | Retry eligible failed work |
| GET/POST | `/api/v1/marketing-email/unsubscribe` | Resolve/confirm unsubscribe using opaque token; exact method/UX to be decided |

All Admin writes require ADMIN authorization and CSRF. Unsubscribe must be safe against token leakage, automated link scanners, CSRF and replay; a GET link should not silently mutate subscription state if provider scanners may prefetch it. Prefer a confirmation step or provider-compatible one-click mechanism designed and tested deliberately.

## 9. SMTP Configuration and Operations

Existing environment variables include `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, and `MAIL_FROM`, currently used by the PRD-3 password-reset flow. Do not change their semantics in a way that breaks reset email.

Potential additional settings: marketing sender display name, reply-to, public base URL, batch size, rate limit, retry limits/backoff, and worker enablement. Exact names/defaults are implementation decisions.

Gmail SMTP is suitable for local functional testing only after reviewing account/provider sending limits and sender policy. Production should use a sender domain and provider configuration appropriate to expected marketing volume. Credentials must remain outside source control.

## 10. Security, Privacy and Observability

- Never log SMTP credentials, full recipient addresses, full email body, unsubscribe token, or raw personalization URL.
- Admin status endpoints return aggregate counts by default; recipient-level inspection requires explicit privacy review and authorization.
- Keep reset-token and marketing-unsubscribe token domains separate.
- Audit Admin content changes and manual retry actions.
- Emit metrics for queue depth, oldest pending age, SMTP acceptance, skips by reason, retries, terminal failures and worker health.
- Define retention and deletion/anonymization policy for recipient delivery records.
- Keep existing Phase 7 one-backend-instance deployment constraint until both workers have an approved multi-instance ownership strategy.

## 11. Test Strategy

- Unit: content validation, URL generation, escaping, placeholder allowlist, MIME rendering, retry classification, consent evaluation.
- Integration: publish transaction creates both jobs atomically; email disabled creates no email job; immutable audience reuse; suppression; unsubscribe; unique delivery; restart recovery.
- Failure injection: SMTP connect timeout, auth failure, rate limit, provider rejection, timeout after possible acceptance, database failure after provider acceptance.
- Cross-channel: email failure does not delay or fail inbox delivery; inbox worker failure does not prevent email worker progress.
- Security: Admin authorization/CSRF, token entropy/hash, unsubscribe replay, log redaction, HTML injection, host-header poisoning.
- End-to-end: desktop/mobile email rendering and campaign destination.

