# PRD-4 — Campaign Email Push

**Status:** IMPLEMENTED — OWNER-APPROVED. Email Push tests passed and implementation changes are accepted. Production marketing sends remain disabled pending release gates.  
**Version:** 1.0.0  
**Initiative:** PRD-4 — Campaign Email Push  
**Predecessors:** [PRD-1 — MVP](../prd-1-mvp/README.md), [PRD-2 — UI Refactor](../prd-2-ui-refactor/README.md), and [PRD-3 — Member Management](../prd-3-memebr-management/README.md).

## Purpose

Add an optional campaign marketing-email channel alongside the existing in-app campaign inbox delivery. When enabled for a campaign, eligible and explicitly opted-in members receive a campaign-specific marketing email containing a link to the public campaign landing page.

PRD-4 design and implementation are owner-approved. The implementation and test evidence are recorded in [Implementation Report](IMPLEMENTATION_REPORT.md). Production sending remains blocked by the release gates below.

## Approved product decisions

- Email is optional per campaign and disabled by default.
- Admin authors email-specific subject, preheader, headline, body, and CTA label; in-app copy is not silently reused.
- First release has no member/campaign personalization placeholders and no test-email send action; Admin receives an in-app preview only.
- Email uses the same immutable publication-time audience snapshot as Inbox delivery. Current consent is rechecked immediately before each send.
- Only members with an affirmative, recorded marketing-email opt-in may receive campaign email. Existing members and newly registered members start unsubscribed unless they explicitly opt in.
- Every marketing email includes an unsubscribe mechanism. One-click unsubscribe is supported through a deliberate POST action; ordinary link scanners must not unsubscribe a member merely by fetching a URL.
- Email and Inbox use independent jobs/workers/status. Email failure never blocks Inbox delivery, publication, coupon claims, or password reset.
- SMTP acceptance is reported as **Accepted by email provider**, not delivered or read. No open/click tracking or provider bounce/complaint webhooks in the first release.
- Email is plain-text plus restricted, safely rendered HTML. Arbitrary HTML and general-purpose template expressions are prohibited.
- Local Gmail SMTP is for development/testing only. Production requires an approved provider/sender configuration and legal/compliance readiness.
- The first release assumes one backend instance, matching the current Phase 7 worker deployment constraint.
- An SMTP outcome that is ambiguous after a timeout/crash is held for reconciliation and is not automatically resent; this favors avoiding duplicate marketing email over automatic recovery from possible loss.

See [Approved Decisions](APPROVED_DECISIONS.md) for the complete decision register and [ADR-EMAIL-001](decisions/ADR-EMAIL-001-independent-email-delivery.md) for the architecture decision.

## Document map

- [Product Requirements](PRD.md)
- [Requirements Analysis](REQUIREMENTS_ANALYSIS.md)
- [Acceptance Criteria](ACCEPTANCE_CRITERIA.md)
- [Implementation Plan](IMPLEMENTATION_PLAN.md)
- [Implementation Report](IMPLEMENTATION_REPORT.md)
- [Local Operations](OPERATIONS.md)
- [Technical Design](TECHNICAL_DESIGN.md)
- [Approved Decisions](APPROVED_DECISIONS.md)
- [Remaining Release Gates](OPEN_DESIGN_QUESTIONS.md)
- [ADR-EMAIL-001 — Independent email delivery](decisions/ADR-EMAIL-001-independent-email-delivery.md)

## Implemented behavior

Successful campaign publication creates an immutable audience snapshot and an independent database-backed delivery job for each enabled channel. The in-app worker creates member inbox records asynchronously. When campaign email is enabled, the email worker uses the same publication-time audience snapshot while applying its own current-consent check, unsubscribe rules, delivery records, and provider outcome handling.

```text
Campaign configured
       |
       v
     Publish
       |
       +---- immutable audience snapshot
       |
       +---- In-app delivery job ---> Member Inbox
       |
       +---- Email delivery job ----> Member email
                                      with campaign link
```

Email delivery must not delay, block, or roll back successful in-app delivery.

## Important boundary

The existing Gmail SMTP configuration was introduced for password-reset emails. The implementation may reuse the configured SMTP infrastructure/provider adapter, but marketing email has separate content, consent/preferences, unsubscribe, delivery tracking, retry, and operational controls. Password-reset email behavior and eligibility must remain unchanged by marketing preferences.

## Approval and implementation boundary

The owner has approved the product design and implemented changes after Email Push testing passed. The implementation report records code changes and verification evidence/limits. The following remain mandatory before production marketing sends: jurisdiction-specific legal/compliance review; approved sender identity/contact details; retention schedule; production email provider and sending limits; and operational capacity/load validation. Those release gates do not reverse the design approval, but they must be satisfied before production enablement.

## Automated regression testing

Project-wide test coverage and commands are maintained in [`docs/testing/AUTOMATION_TEST_STRATEGY.md`](../../testing/AUTOMATION_TEST_STRATEGY.md). Run the corresponding scope from `scripts/test/` before acceptance.
