# PRD-4 — Campaign Email Push

**Status:** PROPOSED — planning baseline only; not owner-approved and not implemented.  
**Initiative type:** New outbound engagement channel  
**Predecessor:** [PRD-1 — MVP](../prd-1-mvp/README.md), [PRD-2 — UI Refactor](../prd-2-ui-refactor/README.md), and [PRD-3 — Member Management](../prd-3-memebr-management/README.md).

## Purpose

Extend the existing campaign publication flow so that a campaign can reach eligible members through both the existing in-app inbox and an optional marketing email. The email should contain campaign-specific marketing wording and a direct link to the public campaign landing page.

This folder is a proposal. It does not change the current implementation, API contract, database schema, or operational behavior.

## Document map

- [Product Requirements](PRD.md)
- [Requirements Analysis](REQUIREMENTS_ANALYSIS.md)
- [Acceptance Criteria](ACCEPTANCE_CRITERIA.md)
- [Implementation Plan](IMPLEMENTATION_PLAN.md)
- [Technical Design Proposal](TECHNICAL_DESIGN.md)
- [Open Design Questions](OPEN_DESIGN_QUESTIONS.md)
- [ADR-EMAIL-001 — Independent email delivery channel](decisions/ADR-EMAIL-001-independent-email-delivery.md)

## Current behavior and proposed evolution

Today, successful campaign publication creates an immutable audience snapshot and a database-backed in-app delivery job. The existing worker creates member inbox records asynchronously. PRD-4 proposes a second, independently observable email-delivery channel that uses the same publication-time audience snapshot.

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

The existing Gmail SMTP configuration was introduced for password-reset emails. PRD-4 proposes reusing the configured SMTP infrastructure/provider adapter where appropriate, but marketing email requires separate content, consent/preference, unsubscribe, delivery tracking, retry, and operational controls. Password-reset email behavior must remain unchanged.

## Approval gate

Before implementation, the owner must resolve the questions in [Open Design Questions](OPEN_DESIGN_QUESTIONS.md), especially marketing-email consent/unsubscribe policy, whether email is enabled per campaign or globally, and the exact campaign email content fields. Until then, treat this initiative as a proposal only.
