# Acceptance Criteria — Campaign Email Push

**Status:** Proposed; acceptance criteria are not yet approved.

## A. Campaign Configuration

- [ ] An Admin can enable or disable the email channel for a DRAFT campaign.
- [ ] Email subject and required marketing copy are validated when the channel is enabled.
- [ ] Optional preheader and CTA label follow approved defaults and length limits.
- [ ] The campaign link is generated from trusted public URL configuration and points to the matching campaign landing page.
- [ ] Preview renders the email content and campaign link without sending an email.
- [ ] Email settings cannot be modified after publication.
- [ ] Existing in-app message configuration remains unchanged.

## B. Publication and Audience

- [ ] Publishing continues to create the existing immutable audience snapshot.
- [ ] When email is enabled, the same publication transaction creates an independent email delivery job.
- [ ] When email is disabled, no email job is created.
- [ ] An empty audience results in a completed email job or an explicit zero-recipient terminal result, without errors.
- [ ] Email delivery never re-evaluates audience rules.
- [ ] Campaign pause behavior is consistent with the approved committed-job policy.

## C. Consent, Suppression and Unsubscribe

- [ ] Members who are not eligible under the approved consent policy are not sent marketing email.
- [ ] Every campaign email contains an unsubscribe mechanism.
- [ ] Unsubscribe is authenticated or protected by an opaque unguessable token and does not expose member identity.
- [ ] Unsubscribe takes effect before subsequent provider submissions.
- [ ] Marketing preferences do not suppress password-reset or other approved transactional emails.
- [ ] Consent source, state and change timestamp are auditable according to the approved retention policy.

## D. Delivery Reliability

- [ ] Email processing is asynchronous; Publish does not wait for SMTP.
- [ ] Email worker failure does not prevent or roll back in-app inbox delivery.
- [ ] Each campaign/member pair has at most one logical email delivery record.
- [ ] Transient failures follow bounded retry/backoff policy.
- [ ] Successful SMTP-accepted sends are not retried as ordinary failures.
- [ ] A process restart resumes safe pending work from persisted progress.
- [ ] Ambiguous provider-acceptance outcomes follow the documented recovery policy.
- [ ] Invalid/missing email and consent suppression are recorded as skipped with reason codes.
- [ ] SMTP acceptance is not represented as guaranteed inbox delivery.

## E. Admin Operations and Security

- [ ] Admin can view email job status and aggregate counts separately from in-app delivery status.
- [ ] Status distinguishes pending, processing, SMTP accepted, skipped and failed outcomes.
- [ ] Sanitized error information is available for diagnosis.
- [ ] Admin can manually retry only eligible failed deliveries/jobs; already accepted sends are not duplicated.
- [ ] Email configuration and retry mutations enforce ADMIN authorization and CSRF.
- [ ] SMTP credentials, message secrets and unsubscribe tokens are never exposed in API responses or logs.
- [ ] Member-level recipient data is not exposed in aggregate campaign status.

## F. Regression

- [ ] Existing Phase 7 inbox delivery behavior and retry semantics remain unchanged.
- [ ] Existing publish/pause/coupon claim behavior remains unchanged.
- [ ] Existing Phase 8 campaign landing page remains the email destination.
- [ ] Existing PRD-3 password-reset email behavior remains unchanged.
- [ ] Existing registration, member login, member inbox, coupon claim and analytics flows remain unchanged.
