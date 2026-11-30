# PRD-Member-Management — Member Registration & Admin Management

**Initiative status:** Owner-approved; implementation delivered; environment-dependent acceptance verification remains open  
**Version:** 0.1.0  
**Created:** 2026-11-29  
**Baseline:** `ecommerce-marketing-platform-v0.1.0-prd-memebr.zip`

This initiative adds self-service email registration for MEMBER accounts and member administration in Admin Portal. ADMIN account creation/login remains unchanged.

## Documents
- [PRD](PRD.md) — goals, scope, flows, requirements, success criteria
- [Requirements Analysis](REQUIREMENTS_ANALYSIS.md) — current state, gaps, constraints
- [Technical Design](TECHNICAL_DESIGN.md) — application, security, email, UI/API approach
- [Implementation Plan](IMPLEMENTATION_PLAN.md) — approved implementation phases, dependencies, scope guardrails
- [Acceptance Criteria](ACCEPTANCE_CRITERIA.md) — testable acceptance scenarios
- [Open Design Questions](OPEN_DESIGN_QUESTIONS.md) — owner-approved assumptions and decisions
- [API Proposal](api/API_PROPOSAL.md) — implemented endpoints and contracts
- [Database Proposal](database/DATABASE_PROPOSAL.md) — implemented schema changes
- [ADR](decisions/ADR/ADR-MEMBER-001-registration-and-password-reset.md) — accepted product/security decisions
- [Development](development/README.md) — implementation and verification record

## Scope Summary
- Public Storefront `/` provides member registration entry and `/member/register` registration page.
- Registration uses email + password + display name; newly registered users receive MEMBER role only.
- Forgot/reset password uses email delivery configured by environment variables, with Gmail SMTP as the first supported setup.
- Admin Portal adds Member Management: list/search/filter, detail, and enable/disable account.
- Existing ADMIN account provisioning, login route, and seed account behavior are not redesigned.

## Delivery status

- Owner approved the initiative and its documented decisions on 2026-11-29.
- The implementation is present in the supplied approved-baseline project: Flyway V3, registration and password-reset endpoints/pages, Admin Member Management APIs/page, and OpenAPI updates.
- Frontend static tests were rerun while preparing this documentation update: **57 passed, 0 failed**.
- Typecheck, production build, backend Maven/integration tests, browser QA, and live Gmail delivery have not been verified in this documentation pass. See `development/IMPLEMENTATION_REPORT.md` and `ACCEPTANCE_CRITERIA.md`.

The initiative is therefore **implemented, with runtime/acceptance evidence still pending**; owner approval of the PRD is not represented as proof that all operational checks passed.

## Automated regression testing

Project-wide test coverage and commands are maintained in [`docs/testing/AUTOMATION_TEST_STRATEGY.md`](../../testing/AUTOMATION_TEST_STRATEGY.md). Run the corresponding scope from `scripts/test/` before acceptance.
