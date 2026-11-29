# Product Requirements Document — Campaign Email Push

**Status:** OWNER-APPROVED REQUIREMENTS — implementation evidence is tracked in IMPLEMENTATION_REPORT.md.  
**Version:** 1.0.0  
**Initiative:** PRD-4 — Campaign Email Push  
**Predecessors:** PRD-1 MVP, PRD-2 UI Refactor, PRD-3 Member Management.

## 1. Executive Summary

The platform currently delivers a campaign's configured message to each member's in-app inbox after publication. PRD-4 adds an optional marketing-email channel so eligible, explicitly opted-in campaign audience members can also receive a campaign-specific email with a direct link to the public campaign landing page.

The two channels are independently processed and independently observable. An SMTP failure must not prevent or roll back in-app inbox delivery, campaign publication, coupon claims, or password-reset email behavior.

## 2. Problem Statement

Members who do not open the platform may miss a campaign inbox message. Email provides an additional reach channel and a direct route back to the campaign page. The platform needs controlled composition, consent, delivery, retry, unsubscribe, and audit behavior without changing the existing in-app delivery contract.

## 3. Goals

1. Let Admin optionally enable and configure campaign email while a campaign is `DRAFT`.
2. Send to eligible members from the immutable publication-time audience snapshot.
3. Include a backend-generated link to the public campaign landing page.
4. Use separately authored marketing copy.
5. Process email asynchronously with durable progress, idempotency, bounded retries, and Admin-visible aggregate status.
6. Keep email delivery independent from Inbox delivery.
7. Require affirmative recorded marketing-email opt-in and provide secure unsubscribe.
8. Preserve password-reset behavior and all existing campaign, coupon, inbox, and analytics behavior.

## 4. Personas

| Persona | Need |
|---|---|
| Admin / Campaign Operator | Configure and preview campaign email, enable/disable the channel, publish, and monitor aggregate delivery status |
| Member | Receive campaign marketing email only after explicit opt-in and unsubscribe easily |
| Platform Operator | Configure provider safely, diagnose failures, retry eligible work, and reconcile ambiguous outcomes |

## 5. Approved User Journey

1. A member may explicitly opt in to marketing email through a clear, unchecked-by-default preference control. Registration does not require opt-in.
2. Admin creates or edits a `DRAFT` campaign and configures the existing Inbox message.
3. Admin optionally enables Email (default off) and authors the email subject, preheader, headline, body, and CTA label.
4. Admin uses an in-app preview. The first release does not send test emails and does not support personalization placeholders.
5. On Publish, the platform persists the immutable audience snapshot and creates the existing Inbox job. If Email is enabled and valid, it creates a separate Email job in the same database transaction.
6. Independent workers process Inbox and Email work.
7. Immediately before provider submission, Email processing checks current opt-in, unsubscribe/suppression state, and destination validity.
8. Admin sees aggregate Email progress separately from Inbox progress. Member unsubscribe takes effect for subsequent sends.

## 6. Functional Requirements

### 6.1 Campaign Email Configuration

- Email is optional per campaign and disabled by default.
- Email configuration can be created or updated only while the campaign is `DRAFT`.
- Required when enabled: subject, headline, and body. Optional: preheader and CTA label; use a standard CTA label if omitted.
- Recommended validation limits: subject 160 characters, preheader 200, headline 200, body 10,000. Limits must be enforced server-side and mirrored in UI validation.
- Email copy is independent of the Inbox title/body. No automatic copy inheritance is performed.
- First release supports no dynamic personalization placeholders. Arbitrary template expressions are prohibited.
- Admin preview is rendered in the UI and must not send an email. Test-send functionality is out of scope for v1.
- Backend generates the campaign URL from a trusted `CAMPAIGN_PUBLIC_BASE_URL` configuration and the canonical public campaign route. Do not accept arbitrary Admin-supplied destinations or use the request Host header.

### 6.2 Audience and Publication

- Reuse the exact immutable `campaign_audience_members` snapshot created at publication; do not re-evaluate segment rules during delivery.
- In the same publication transaction, create the existing Inbox job and, if Email is enabled and valid, a separate Email job. No SMTP call occurs in the transaction.
- Snapshot membership is not rewritten based on marketing consent. Current consent/suppression is evaluated at send time and the result/reason is recorded for audit.
- Only members with affirmative, recorded marketing-email opt-in are eligible. Existing members and new registrations default to unsubscribed/not opted in. Registration must not imply marketing consent; the opt-in control is optional and unchecked by default.
- Missing/invalid email, no opt-in, or unsubscribe suppression is recorded as `SKIPPED` with a reason; it does not fail the campaign job.
- Zero audience or zero eligible recipients completes cleanly with explanatory counts.
- A campaign pause after successful publication does not cancel already committed Inbox or Email jobs, matching existing Phase 7 semantics.

### 6.3 Email Delivery

- Delivery is asynchronous through a durable database-backed Email job and independent worker; never send in the Publish HTTP request.
- Use bounded batches, configurable rate limits, and a single-backend-instance worker model for the first release.
- Enforce one logical delivery per campaign/member/channel with a database uniqueness constraint.
- Recipient states: `PENDING`, `PROCESSING`, `ACCEPTED`, `SKIPPED`, `FAILED`, and `UNKNOWN` (ambiguous provider outcome requiring reconciliation). `ACCEPTED` means accepted by SMTP/provider, not inbox delivery.
- Retry transient, known-not-accepted errors up to five attempts by default with exponential backoff (nominal schedule: 1 minute, 5 minutes, 15 minutes, 1 hour, 6 hours; jitter may be applied). Values are configurable.
- Permanent errors are terminal. An ambiguous timeout/crash after a possible provider acceptance becomes `UNKNOWN` and is not automatically resent. Admin/operator reconciliation must explicitly resolve it; any manual resend must warn about duplicate risk and be audited.
- Manual retry is limited to known-not-accepted retryable failures. It must never resend `ACCEPTED` or automatically resend `UNKNOWN` records.
- Do not log full bodies, full recipient addresses, credentials, unsubscribe tokens, or secret-bearing personalized URLs.
- Admin sees aggregate status only in v1; no recipient-level delivery browsing.
- Do not claim delivery/read. Provider bounce/complaint webhooks are deferred.

### 6.4 Consent, Preferences, and Unsubscribe

- Marketing email requires affirmative, recorded opt-in. Absence of a record is treated as not opted in.
- Existing members and newly registered members default to not subscribed. Registration remains possible without opting in.
- Record consent state, purpose/channel, policy/notice version, capture timestamp, capture source, and subsequent withdrawal timestamp/source as applicable. Keep an auditable history; do not overwrite evidence without preserving the prior event.
- Provide a member-facing preference control and an unsubscribe action in every marketing email.
- Support provider-compatible one-click unsubscribe via an authenticated-by-opaque-token POST action (including the appropriate one-click headers). A normal visible unsubscribe link opens a preference/confirmation page; a GET by itself must not mutate subscription state because link scanners may prefetch URLs.
- Check suppression immediately before provider submission. A request already accepted by the provider cannot be recalled.
- Marketing preferences do not suppress password-reset or other strictly transactional email.
- Legal/compliance review for each target market, consent language, sender identity, footer/contact details, and retention schedule is mandatory before production sends.

### 6.5 Email Content and Rendering

- Send multipart `text/plain` and restricted safe HTML versions.
- Escape dynamic content for its output context; do not permit arbitrary raw HTML, scripting, remote form controls, or arbitrary destinations.
- Include sender identity, required business/contact information, campaign CTA/link, and unsubscribe/preference information in the footer.
- First release supports English content only. Additional locales are a later enhancement; no implicit translation or fallback is performed.
- Use a responsive, accessible template with meaningful CTA text and readable plain-text fallback.

### 6.6 Admin Operations

- Campaign workspace exposes Email enablement, content fields, and preview while `DRAFT`.
- After publication, show Email status separately from Inbox status.
- Show aggregate audience, eligible, skipped, accepted-by-provider, pending, failed, and unknown counts, last progress time, and sanitized error summaries.
- Campaign-level job completion is `COMPLETED` when all recipient rows are terminal without failures, `COMPLETED_WITH_ERRORS` when terminal failures/unknowns exist, and remains in progress while pending/processing rows remain. Skips are terminal and counted separately.
- Admin may retry only known-not-accepted retryable failures. `UNKNOWN` requires explicit reconciliation and duplicate-risk acknowledgement.
- Admin configuration/status endpoints require ADMIN authorization; writes require CSRF protection. Aggregate responses must not expose member names or email addresses.

## 7. Approved Non-Functional Requirements

- **Reliability:** durable jobs survive restart; committed progress is resumable.
- **Idempotency:** unique campaign/member/channel delivery record; accepted sends are never automatically resent.
- **Isolation:** Email provider outages do not block Inbox delivery, publication, claims, login, or password reset.
- **Security:** provider credentials remain environment-only; unsubscribe tokens are opaque/high entropy and stored safely; URLs use trusted configuration; HTML is restricted and escaped.
- **Privacy:** aggregate Admin reporting by default; minimize personal data in logs; maintain auditable consent/withdrawal evidence.
- **Performance:** bounded batches and configurable provider rate limits; no synchronous bulk sends. Load-test against an agreed production audience/rate before production enablement.
- **Observability:** queue depth, oldest pending age, accepted, skipped-by-reason, retry, unknown, terminal failure, and worker-health metrics.
- **Deployment:** first release assumes one backend instance. Multi-instance worker claiming is a later design change.
- **Retention:** consent evidence and delivery audit records follow a documented, jurisdiction-approved retention schedule; exact durations must be set before production launch, not guessed in code.

## 8. Out of Scope for v1

- SMS, mobile push, WhatsApp, social channels, and marketing automation journeys.
- Drag-and-drop email builder, A/B tests, scheduled campaigns, drip sequences, send-time optimization.
- Open pixels, click tracking, user-level engagement profiling.
- Provider bounce/complaint webhooks and automated suppression based on provider events.
- Test-email sending from the Admin UI.
- Personalization placeholders and multi-locale templates.
- Arbitrary HTML authoring.
- Multi-instance distributed worker ownership.

## 9. Release Gates

The design is owner-approved, but production sending is blocked until: (1) legal/compliance review confirms target-market consent/unsubscribe/footer requirements; (2) sender identity and contact details are approved; (3) retention durations are approved; (4) a production provider and rate limits are selected; (5) load/capacity tests pass; and (6) security, integration, restart-recovery, and end-to-end acceptance criteria pass.
