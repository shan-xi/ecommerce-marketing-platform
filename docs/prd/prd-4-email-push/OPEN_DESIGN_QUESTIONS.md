# Remaining Release Gates — Campaign Email Push

**Status:** Product and architecture decisions are approved. No open product-direction decisions remain for the v1 design. The items below require external/legal or deployment-specific evidence before production sending.

## 1. Legal and Compliance Gate

- Obtain jurisdiction-specific legal/compliance review for each target market.
- Approve consent wording, lawful basis, evidence requirements, one-click unsubscribe behavior, sender identity, business/contact details, and footer wording.
- Approve the retention schedule for consent evidence, unsubscribe history, and delivery records.
- Confirm any applicable sender authentication and marketing-email requirements.

## 2. Provider and Operations Gate

- Select the production email provider; Gmail SMTP is limited to local development/testing.
- Verify sender domain, SPF/DKIM/DMARC alignment as applicable, provider quotas, rate limits, and operational support.
- Set the numeric audience and throughput target, configure bounded batch/rate settings, and complete capacity/load testing.
- Confirm alerting and operator procedures for `UNKNOWN` ambiguous outcomes and terminal failures.

## 3. Implementation-time Technical Details

The following values may be finalized during implementation without reopening the approved product direction, provided they remain within the decisions register:

- Concrete database table/column names and migration sequence.
- Exact API route/DTO naming consistent with the current API conventions.
- Exact HTML template markup and responsive styling within the restricted-safe-HTML policy.
- Concrete batch size and rate-limit defaults based on provider limits and load tests.
- Exact retention durations after legal/compliance approval.

## 4. Release Rule

The owner-approved design does not authorize production sends by itself. Production email enablement is blocked until all gates in sections 1 and 2 are documented as complete and the implementation passes the approved acceptance criteria.
