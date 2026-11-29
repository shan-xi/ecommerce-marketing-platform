# PRD-Member-Management — Member Registration & Admin Management

**Initiative status:** Approved for implementation; implementation delivered with verification pending  
**Version:** 0.1.0  
**Created:** 2026-11-29  
**Baseline:** `ecommerce-marketing-platform-v0.1.0-prd-memebr.zip`

This initiative adds self-service email registration for MEMBER accounts and member administration in Admin Portal. ADMIN account creation/login remains unchanged.

## Documents
- [PRD](PRD.md) — goals, scope, flows, requirements, success criteria
- [Requirements Analysis](REQUIREMENTS_ANALYSIS.md) — current state, gaps, constraints
- [Technical Design](TECHNICAL_DESIGN.md) — application, security, email, UI/API approach
- [Implementation Plan](IMPLEMENTATION_PLAN.md) — proposed phases, dependencies, scope guardrails
- [Acceptance Criteria](ACCEPTANCE_CRITERIA.md) — testable acceptance scenarios
- [Open Design Questions](OPEN_DESIGN_QUESTIONS.md) — assumptions and decisions requiring owner approval
- [API Proposal](api/API_PROPOSAL.md) — proposed endpoints and contracts
- [Database Proposal](database/DATABASE_PROPOSAL.md) — proposed schema changes
- [ADR](decisions/ADR/ADR-MEMBER-001-registration-and-password-reset.md) — initial product/security decisions
- [Development](development/README.md) — implementation/verification record template

## Scope Summary
- Public Storefront `/` provides member registration entry and `/member/register` registration page.
- Registration uses email + password + display name; newly registered users receive MEMBER role only.
- Forgot/reset password uses email delivery configured by environment variables, with Gmail SMTP as the first supported setup.
- Admin Portal adds Member Management: list/search/filter, detail, and enable/disable account.
- Existing ADMIN account provisioning, login route, and seed account behavior are not redesigned.

## Status Rules
Owner approval received on 2026-11-29. Implementation is recorded in `development/IMPLEMENTATION_REPORT.md`; automated and manual verification remains pending as documented there.
