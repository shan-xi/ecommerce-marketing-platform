# PRD-4 Campaign Email Push — Local Operations

## Configuration

The existing `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, and `MAIL_FROM` remain the SMTP transport configuration used by password-reset email. Campaign marketing email can override the From address with `CAMPAIGN_EMAIL_FROM` and set a separate `CAMPAIGN_EMAIL_REPLY_TO`, sender name, and contact footer.

Required trusted URL:

```dotenv
CAMPAIGN_PUBLIC_BASE_URL=http://localhost:5173
```

This value is used to build `/campaigns/{campaignId}` links. It is not derived from the inbound request Host header. Local HTTP is accepted only for `localhost` and `127.0.0.1`; non-local URLs must use HTTPS.

Marketing sends are disabled by default:

```dotenv
CAMPAIGN_EMAIL_SENDING_ENABLED=false
```

For an explicitly opted-in local test member using Gmail SMTP, configure `MAIL_HOST=smtp.gmail.com`, `MAIL_PORT=587`, `MAIL_USERNAME`, `MAIL_PASSWORD` (Google App Password), `MAIL_FROM`, `CAMPAIGN_PUBLIC_BASE_URL`, then explicitly set `CAMPAIGN_EMAIL_SENDING_ENABLED=true`. The application still requires the `local` Spring profile for this local-only override. Do not use an ordinary Google account password. Never commit credentials.

For non-local environments, the worker additionally requires `CAMPAIGN_EMAIL_PRODUCTION_READY=true`, a non-Gmail provider host, a configured From address, Reply-To, and contact footer. This variable is an operator attestation, not a substitute for completing the release gates below. Do not set it until all market-specific legal/compliance, sender, retention, provider, rate-limit, load, and operational approvals are documented.

Other controls:

| Variable | Default | Purpose |
|---|---:|---|
| `CAMPAIGN_EMAIL_BATCH_SIZE` | `20` | Maximum recipient rows claimed per worker batch (capped at 100) |
| `CAMPAIGN_EMAIL_SEND_DELAY_MS` | `1000` | Delay between provider submissions |
| `CAMPAIGN_EMAIL_POLL_DELAY_MS` | `1000` | Worker polling delay |
| `CAMPAIGN_EMAIL_BACKOFF_SECONDS` | `60,300,900,3600,21600` | Nominal PRD delay schedule; with the five-total-attempt cap, at most four automatic delays are used |
| `CAMPAIGN_EMAIL_BACKOFF_JITTER_PERCENT` | `20` | Bounded random jitter percentage (0–50) applied to retry delays |
| `CAMPAIGN_EMAIL_SENDER_NAME` | `MarketFlow` | Display sender name |
| `CAMPAIGN_EMAIL_CONTACT_FOOTER` | empty | Required business/contact footer for production readiness |
| `CAMPAIGN_EMAIL_REPLY_TO` | empty | Campaign email Reply-To address |

## Member consent test

1. Sign in as a member and open **Member Profile → Marketing Email Preferences**.
2. Confirm the preference is initially **Not subscribed**.
3. Explicitly check the opt-in control. This creates an `OPT_IN` consent event with policy version, source, and timestamp.
4. Uncheck it to create a `WITHDRAW` event. Registration never opts a member in automatically.
5. Only members who remain opted in immediately before provider submission are eligible. Missing consent is treated as suppression.

## Campaign authoring and delivery

1. Open a DRAFT campaign and select **Email Push**.
2. Enable the optional channel and author Subject, Preheader, Headline, Body, and CTA label. Subject, Headline, and Body are required. Do not enter template placeholders, HTML, or arbitrary URLs.
3. Save and use **Preview Email**. Preview is local UI rendering only; it does not send a test email.
4. Publish the campaign. The immutable audience snapshot, existing Inbox job, and optional Email job are committed in the same database transaction. SMTP is never called by the Publish request.
5. The Email worker is independent of Inbox delivery. A campaign pause does not cancel committed work.
6. The Admin Email Push tab displays aggregate audience, eligible, skipped, accepted-by-provider, pending, failed, and unknown counts. It never lists recipient identities.

`ACCEPTED` means the SMTP/provider accepted the message; it does not mean delivered or read. No open/click tracking or bounce/complaint webhooks are implemented in v1.

## Retry and UNKNOWN reconciliation

- Known-not-accepted transient connection failures may be retried with bounded backoff, up to five provider attempts total, including the initial submission.
- Permanent failures are terminal. Manual retry is available only for rows explicitly marked retryable and known not to have been accepted.
- A provider exception with an ambiguous outcome, or a worker restart while a row is `PROCESSING`, becomes `UNKNOWN`. It is never automatically resent.
- Admin can reconcile `UNKNOWN` as accepted after checking provider evidence, or explicitly authorize a resend after acknowledging duplicate risk. Both actions are audited with the Admin actor. Resend is refused after the five-attempt limit.
- `ACCEPTED` and `UNKNOWN` are never included in the ordinary retry action.

## Observability

The Actuator metrics endpoint exposes aggregate metrics including `campaign.email.queue.depth`, `campaign.email.queue.oldest.pending.seconds`, `campaign.email.worker.running`, and counters for accepted, skipped-by-reason, retry, unknown, and failed outcomes. These metrics contain no member identity or address. Protect Actuator metrics access at the deployment boundary.

## Production release gates

Production sending remains blocked until target-market legal/compliance review; sender identity, Reply-To, and contact/footer approval; consent/delivery retention durations; selected production provider, verified domain, quotas and rate limits; numeric throughput target and capacity/load evidence; and security, restart-recovery, cross-channel isolation, desktop/mobile, unsubscribe, and `UNKNOWN` runbook tests are complete.


## Recipient eligibility and delivery outcomes

The Email worker evaluates each recipient independently from the immutable publication-time audience snapshot. One invalid address does not stop the batch: that recipient is marked `SKIPPED`, and the worker continues with the remaining recipients.

A recipient is submitted only when both conditions are true at send time:

1. The member has a syntactically valid email address. Leading/trailing whitespace is trimmed; missing and malformed addresses are skipped.
2. The member has current affirmative marketing-email opt-in. Missing consent, withdrawn consent, or unsubscribe suppresses the send even when the address is valid.

The Admin Email Delivery panel lists each recipient with a masked email address, delivery status, and a human-readable reason. Common skip reasons include `MISSING_EMAIL`, `INVALID_EMAIL`, `NO_MARKETING_OPT_IN`, and `UNSUBSCRIBED_OR_WITHDRAWN`. Provider/configuration failures are shown separately from recipient eligibility skips. A skipped recipient does not block valid, opted-in recipients.
