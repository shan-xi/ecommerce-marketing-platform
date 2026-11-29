# PRD-UI-Refactor

**Initiative status:** Phase 1 — **APPROVED**; Phase 2 — **APPROVED by user testing**; Phase 3 — **PLANNING**. **Version:** 0.4.0 **Updated:** 2026-11-29

This initiative refactors the existing SPA into separate Admin Portal and Member Storefront experiences. The Phase 1
approved baseline is the user-provided `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase1-approved.zip`. Phase
1 approval is based on the user's completed testing and explicit approval; it does not imply that every technical QA
command or every feature page has been independently verified in this environment.

## Documents

- [PRD.md](PRD.md) — overall product requirements and scope
- [REQUIREMENTS_ANALYSIS.md](REQUIREMENTS_ANALYSIS.md) — current features, APIs, capability boundaries
- [TECHNICAL_DESIGN.md](TECHNICAL_DESIGN.md) — architecture, routing, auth, design system
- [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) — phase plan and status
- [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md) — acceptance cases and evidence status
- [PHASE2_PLAN.md](PHASE2_PLAN.md) — Phase 2 Admin feature-level UX refactor scope, sequence, implementation status, and
  acceptance
- [PHASE2_TEST_CHECKLIST.md](PHASE2_TEST_CHECKLIST.md) — Phase 2 user testing checklist and approval record
- [PHASE3_PLAN.md](PHASE3_PLAN.md) — Member Storefront UX refinement scope, sequencing, and acceptance plan
- [PHASE3_TEST_CHECKLIST.md](PHASE3_TEST_CHECKLIST.md) — Phase 3 manual QA checklist
- [OPEN_DESIGN_QUESTIONS.md](OPEN_DESIGN_QUESTIONS.md) — decisions and unresolved constraints
- [decisions/](decisions/) — ADRs
- [implementation/IMPLEMENTATION_REPORT.md](implementation/IMPLEMENTATION_REPORT.md) — delivery/verification record

## Approved decisions

1. Separate Admin and Member entry points and layouts.
2. Preserve backend API/security contracts; frontend route guards are not server authorization.
3. Do not invent KPI metrics or public campaign discovery data.
4. Preserve JWT/HttpOnly cookie session, refresh, CSRF, claim idempotency, and engagement tracking.
5. Use CSS tokens and self-built shared components; no new UI library.
6. Keep lightweight routing; no React Router added.

## Status definitions

- **Approved:** user has tested and explicitly accepted the phase.
- **Implemented:** code is present, but may not have complete test evidence.
- **Verified:** evidence exists for the named automated/manual checks.
- **Planning:** scope and acceptance are being prepared; not yet authorized as implementation-complete.

## Current milestone

Phase 2 Admin Feature UX refactor was explicitly approved by the user on 2026-11-29 based on `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase2-approved.zip`. Phase 3 Member Storefront UX refinement is planned only; implementation has not started or been approved. Automated tests were rerun against this baseline and passed 36/36. Typecheck/build remain unverified in this environment.
