# Acceptance Criteria — Campaign Email Push

**Status:** Owner-approved implementation accepted after Email Push testing. The frontend regression suite passed 62/62 tests. These results do not constitute full backend/provider end-to-end or production-readiness evidence; see IMPLEMENTATION_REPORT.md. Criteria are not individually checked off without mapped evidence.

## A. Campaign authoring

- [ ] Email channel is optional and defaults to disabled for every new campaign.
- [ ] Email settings can be edited only while campaign status is `DRAFT`.
- [ ] Subject, headline, and body are required when enabled; preheader and CTA label are optional.
- [ ] Server-side length/content validation is enforced and consistent with UI validation.
- [ ] Email copy is separate from Inbox title/body; saving email content does not overwrite Inbox content.
- [ ] No personalization placeholders or arbitrary template expressions are accepted.
- [ ] Admin preview renders subject, preheader, content, CTA, footer, and trusted campaign URL without sending email.
- [ ] Campaign URL uses configured `CAMPAIGN_PUBLIC_BASE_URL`; request Host and arbitrary Admin-provided destinations are ignored.

## B. Consent and unsubscribe

- [ ] Existing members and newly registered members are not opted in by default.
- [ ] Registration succeeds without marketing opt-in; opt-in is a separate, unchecked-by-default action.
- [ ] Opt-in and withdrawal create auditable evidence including policy/notice version, timestamp, and source.
- [ ] Absence of affirmative opt-in is treated as suppression.
- [ ] Every marketing email includes a visible unsubscribe/preference link and provider-compatible one-click unsubscribe headers/action.
- [ ] GET link scanning cannot unsubscribe a member; one-click mutation uses the designed POST action.
- [ ] Unsubscribe immediately suppresses subsequent sends; suppression is checked immediately before provider submission.
- [ ] Password-reset/transactional email remains unaffected by marketing preferences.
- [ ] Tokens are opaque, high entropy, safely stored, scoped, revocable as required, and never logged.

## C. Publication and delivery

- [ ] Email-enabled publication creates the immutable audience snapshot, Inbox job, and independent Email job atomically in the database.
- [ ] Email-disabled publication creates no Email job and preserves current Inbox behavior.
- [ ] Email delivery uses only the publication-time audience snapshot; segment rules are not re-evaluated.
- [ ] SMTP/provider calls never occur inside the Publish request or publication transaction.
- [ ] Email worker and job state are independent from Inbox worker/job state.
- [ ] Email provider failure does not delay or fail Inbox delivery, publication, coupon claims, login, or password reset.
- [ ] Missing/invalid email, no opt-in, and unsubscribe suppression produce `SKIPPED` with reason and do not fail the whole job.
- [ ] Pause after publication does not cancel already committed Email or Inbox work.
- [ ] Unique campaign/member/channel constraint prevents duplicate logical delivery records.
- [ ] Known transient failures retry at most five times by default using bounded exponential backoff.
- [ ] Confirmed provider acceptance is never automatically resent.
- [ ] Ambiguous provider outcome becomes `UNKNOWN`, is not automatically retried, and requires audited reconciliation/duplicate-risk acknowledgement.
- [ ] Restart recovery resumes safe pending work and does not blindly resend `UNKNOWN` work.

## D. Content, reporting, and operations

- [ ] Email is multipart plain text plus restricted safe HTML; dynamic values are escaped.
- [ ] Arbitrary HTML, scripts, forms, arbitrary links, and unapproved placeholders are rejected.
- [ ] English-only templates are used in v1.
- [ ] Admin status is aggregate-only and separately displayed from Inbox status.
- [ ] Aggregate counts include audience, eligible, skipped, accepted-by-provider, pending, failed, and unknown.
- [ ] `ACCEPTED` is never labeled Delivered or Read.
- [ ] Job is `COMPLETED` only when all recipients are terminal without failed/unknown outcomes; otherwise terminal mixed/error outcomes are `COMPLETED_WITH_ERRORS`.
- [ ] Admin retry applies only to known-not-accepted retryable failures; `UNKNOWN` requires reconciliation.
- [ ] Admin writes enforce ADMIN authorization and CSRF; aggregate endpoints do not expose member identities or addresses.
- [ ] Logs and metrics redact credentials, full addresses, bodies, and unsubscribe tokens.

## E. Production release gates

- [ ] Legal/compliance review and market-specific consent/unsubscribe/footer wording are approved.
- [ ] Sender identity, reply-to, and required business/contact details are approved and configured.
- [ ] Consent/delivery retention durations are approved and documented.
- [ ] Production provider, sender domain, quotas, and rate limits are verified; Gmail is used only for local development/testing.
- [ ] Numeric audience/throughput target is defined and capacity/load tests pass.
- [ ] Single-backend-instance worker operations, alerting, and `UNKNOWN` reconciliation runbook are verified.
- [ ] Security, integration, restart-recovery, cross-channel isolation, and desktop/mobile end-to-end tests pass.

All checkboxes remain unchecked until implementation and evidence exist. Approval of this document is not evidence that the feature has shipped or passed tests.
