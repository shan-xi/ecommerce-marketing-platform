# PRD-4 Approved Decisions Register

**Status:** OWNER-APPROVED DESIGN BASELINE  
**Approval scope:** Product behavior and proposed architecture. No implementation has started or is included in this ZIP.

| ID | Topic | Approved decision |
|---|---|---|
| D-01 | Channel enablement | Optional per campaign; disabled by default. |
| D-02 | Email copy | Separately authored subject, preheader, headline, body, and CTA label; no silent Inbox-copy reuse. |
| D-03 | Personalization | No personalization placeholders in v1. |
| D-04 | Preview/test send | In-app preview only; no test-email send action in v1. |
| D-05 | Campaign URL | Backend-generated from trusted `CAMPAIGN_PUBLIC_BASE_URL` and canonical campaign route; never from request Host or arbitrary Admin URL. |
| D-06 | Pause semantics | Jobs committed at publication continue after campaign pause, matching current Phase 7 semantics. |
| D-07 | Legal basis | Require affirmative recorded opt-in for marketing email; applicable-market legal review remains a production release gate. |
| D-08 | Default preference | Existing and newly registered members default to not opted in. Registration is not conditional on opt-in. |
| D-09 | Consent evidence | Record state, purpose/channel, notice version, timestamp, source, and withdrawal events; preserve audit history. |
| D-10 | Unsubscribe | Every email includes unsubscribe. Support one-click POST; visible link opens preference/confirmation page; GET alone never changes preference. |
| D-11 | Sender/footer | Configured sender identity, reply-to where applicable, approved business/contact details, and preference/unsubscribe footer. Production values require compliance approval. |
| D-12 | Retention | Retain only as required under a documented jurisdiction-approved schedule; exact periods must be approved before production launch. |
| D-13 | Compliance | Legal/compliance review is mandatory before production marketing sends. |
| D-14 | Provider | Gmail SMTP is local development/testing only. Select and approve a production provider/sender domain before production. |
| D-15 | Audience/throughput | Use bounded batches and configurable rate limits; establish numeric capacity target and load-test before production. |
| D-16 | Retry | Five attempts by default for known transient failures; nominal exponential schedule 1m, 5m, 15m, 1h, 6h with configurable values/jitter. |
| D-17 | Ambiguous provider outcome | Mark `UNKNOWN`; do not auto-retry. Require reconciliation and explicit duplicate-risk acknowledgement before any manual resend. This favors duplicate avoidance. |
| D-18 | Admin visibility | Aggregate-only status in v1; no recipient-level delivery browser. |
| D-19 | Provider webhooks | Bounce/complaint webhooks deferred from v1. |
| D-20 | Worker topology | One backend instance for v1, matching current Phase 7 deployment assumptions. Multi-instance ownership is future work. |
| D-21 | Engagement tracking | No open or click tracking in v1. |
| D-22 | MIME/rendering | Multipart plain text plus restricted safe HTML; no arbitrary HTML. |
| D-23 | Locale | English-only templates in v1; additional locales are future scope. |
| D-24 | Partial completion | Job completes as `COMPLETED` if all rows are terminal with no failed/unknown outcomes; `COMPLETED_WITH_ERRORS` if any terminal failed/unknown rows remain. Skips are terminal and separately counted. |
| D-25 | Channel isolation | Independent Email job/worker/status; Email failure never blocks Inbox, publish, coupon claims, login, or password reset. |
| D-26 | Consent timing | Re-check current opt-in/suppression immediately before provider submission; snapshot audience membership remains immutable. |

## Items deliberately retained as production release gates

These are not unresolved product-direction questions; they require environment- and jurisdiction-specific evidence that cannot responsibly be invented in a generic PRD:

- Applicable legal review and final consent/unsubscribe wording for every target market.
- Approved sender name/address, reply-to, business/contact/postal details, and footer text.
- Exact retention durations for consent and delivery evidence.
- Production provider, verified sender domain, quotas, and rate limits.
- Numeric audience/throughput target and capacity-test results.

Until these gates are satisfied, production marketing sends must remain disabled. Local development/testing must use test recipients and explicit test opt-in fixtures.
