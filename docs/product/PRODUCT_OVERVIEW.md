# Product Overview

## Product

**E-commerce Marketing Platform**

The platform demonstrates an end-to-end campaign engagement workflow:

**Audience → Campaign → Publication → In-App Message / Optional Email → Member Engagement → Landing Page → Coupon Claim → Analytics**

The platform includes both operational and member-facing capabilities:

- **Admin Portal:** audience segments, campaign and coupon configuration, campaign publication and pause, message and email operations, member management, and campaign analytics.
- **Member Storefront:** registration and authentication, password recovery, profile, inbox, public campaign landing pages, coupon claims, claim history, and marketing-email preferences.
- **Delivery and engagement:** database-backed asynchronous delivery, retryable jobs, event recording, idempotent coupon claims, and reporting.
- **Security and operations:** role separation, cookie-based authentication, CSRF protection, rate limiting, health endpoints, and integrated local Docker runtime.

Campaign marketing email is implemented as an optional channel independent of Inbox delivery. It is disabled by default, and production sending remains subject to the release gates recorded in [PRD-4](../prd/prd-4-email-push/README.md).

## Product requirements history

The product evolved through the numbered initiatives:

1. [PRD-1 — MVP](../prd/prd-1-mvp/README.md): campaign, audience, message, coupon, engagement, and analytics foundation.
2. [PRD-2 — UI Refactor](../prd/prd-2-ui-refactor/README.md): distinct Admin Portal and Member Storefront experiences.
3. [PRD-3 — Member Management](../prd/prd-3-memebr-management/README.md): member registration, password recovery, profile, and Admin account management.
4. [PRD-4 — Campaign Email Push](../prd/prd-4-email-push/README.md): optional campaign marketing email with consent and independent delivery.
5. [PRD-5 — Security & Reliability Refinement](../prd/prd-5-security-reliability-refinement/README.md): targeted rate limiting, asynchronous password-reset email, and campaign-email consent/send coordination. Automated test gate passed on 2026-11-30 (5 PASS, 0 FAIL, 0 BLOCKED, 1 optional Live API SKIP); see the implementation report for verification boundaries.
6. [PRD-6 — Project Refactoring](../prd/prd-6-project-refactor/README.md): integrated local Docker runtime, Nginx routing, documentation, and isolated runtime smoke automation; owner-approved and accepted.

See the [Product Roadmap](PRODUCT_ROADMAP.md) for initiative status.

## Documentation responsibility

- `prd/prd-<number>-<initiative>/` contains the historical lifecycle record for an initiative: requirements, analysis, decisions, implementation, testing, and acceptance.
- Shared `architecture/`, `database/`, and `api/` documents describe the currently effective system contract.
- Update current specifications when an accepted implementation changes the system. An approved design alone does not change implemented API, schema, or runtime behavior.
