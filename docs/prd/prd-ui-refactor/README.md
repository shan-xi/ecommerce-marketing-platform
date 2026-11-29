# PRD-UI-Refactor

**Initiative status:** Phase 1 — **APPROVED**; Phase 2 — **APPROVED by user testing**; Phase 3 — **IMPLEMENTATION COMPLETE (QA pending)**. **Version:** 0.6.0 **Updated:** 2026-11-29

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
- [PHASE3_TEST_CHECKLIST.md](PHASE3_TEST_CHECKLIST.md) — Phase 3 QA checklist and test evidence
- [PHASE3_IMPLEMENTATION_REPORT.md](PHASE3_IMPLEMENTATION_REPORT.md) — Phase 3 implementation summary and verification caveats
- [HOMEPAGE_ECOMMERCE_REFINEMENT_PLAN.md](HOMEPAGE_ECOMMERCE_REFINEMENT_PLAN.md) — proposed ecommerce-inspired homepage refinement; visual-only mock merchandise; preserves all MVP/UI-refactor core features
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

The owner agreed to plan a storefront homepage refinement inspired by Taiwan ecommerce conventions (momo-like visual atmosphere), with no real shopping/checkout. All PRD-MVP and PRD-UI-Refactor features remain the core product. The plan is documented in `HOMEPAGE_ECOMMERCE_REFINEMENT_PLAN.md`; implementation is not yet authorized.


Phase 2 Admin Feature UX refactor was explicitly approved by the user on 2026-11-29 based on `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase2-approved.zip`. The user authorized Phase 3 implementation on 2026-11-29. Phase 3 implementation is complete in a candidate ZIP; manual QA and user acceptance remain pending. Automated tests pass 43/43. Typecheck is blocked by missing dependencies after `npm ci` timed out; production build was not run.
