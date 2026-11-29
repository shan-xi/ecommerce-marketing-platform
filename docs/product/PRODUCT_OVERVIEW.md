# Product Overview

## Product

E-commerce Campaign & Coupon Engagement Platform.

The currently implemented campaign engagement journey is:

**Campaign → Audience → In-App Message → Engagement → Landing Page → Coupon Claim → Analytics**

PRD-4 adds an owner-approved design for an optional campaign marketing-email channel alongside the in-app message. The email feature is **not implemented** and is not part of the current live journey.

## Product documentation

- [PRD-1 — MVP](../prd/prd-1-mvp/README.md) — approved MVP scope and product behavior.
- [PRD-2 — UI Refactor](../prd/prd-2-ui-refactor/README.md) — Admin Portal and Member Storefront experience evolution.
- [PRD-3 — Member Management](../prd/prd-3-memebr-management/README.md) — owner-approved member registration, password recovery, and Admin account management; implementation delivered with verification follow-ups.
- [PRD-4 — Campaign Email Push](../prd/prd-4-email-push/README.md) — owner-approved design for optional campaign marketing email; implementation not started and production release gates remain.
- [Product Roadmap](PRODUCT_ROADMAP.md) — product evolution and initiative status.
- [Change Process](CHANGE_PROCESS.md) — how product changes are proposed and approved.

## Documentation responsibility

- `prd/prd-<number>-<initiative>/` contains the numbered historical lifecycle record for an initiative.
- Shared `architecture/`, `database/`, and `api/` documents describe the currently effective system.
- Update current specifications only when a delivered and accepted change alters the current system. An approved design does not by itself change the implemented API, schema, or runtime behavior.
