# PRD-UI-Refactor

**Initiative status:** Phase 1 — **APPROVED**; Phase 2 — **APPROVED by user testing**; Phase 3 + Phase 3R UI refinements — **USER APPROVED (2026-11-29)**; remaining technical/manual verification tracked separately. **Version:** 0.6.0 **Updated:** 2026-11-29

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
- [HOMEPAGE_ECOMMERCE_REFINEMENT_PLAN.md](HOMEPAGE_ECOMMERCE_REFINEMENT_PLAN.md) — approved and implemented ecommerce-inspired homepage refinement; visual-only mock merchandise; preserves all MVP/UI-refactor core features
- [PHASE3R_IMPLEMENTATION_REPORT.md](PHASE3R_IMPLEMENTATION_REPORT.md) — Phase 3R implementation summary and verification limitations
- [PHASE3R_TEST_CHECKLIST.md](PHASE3R_TEST_CHECKLIST.md) — Phase 3R visual, responsive, accessibility and core regression QA checklist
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

Phase 3 UI Refactor refinements (Member UX, ecommerce-inspired Storefront, MEMBER login routing, Coupon Wallet ticket UI, and role-specific logout routing) were explicitly approved by the user on 2026-11-29 based on `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase3-refinement-approved.zip`. This is product acceptance. Technical typecheck/build and browser/live API QA remain unverified and are tracked separately.


Phase 2 Admin Feature UX refactor was explicitly approved by the user on 2026-11-29 based on `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase2-approved.zip`. The user authorized Phase 3 implementation on 2026-11-29. Phase 3 implementation was delivered and is now included in the user-approved refinement package; remaining QA evidence is tracked separately. Automated tests pass 43/43. Typecheck is blocked by missing dependencies after `npm ci` timed out; production build was not run.


Phase 3R plan and implementation were approved/delivered; user acceptance of the combined Phase 3 UI refinement package is recorded on 2026-11-29. See the Phase 3R report/checklist for outstanding technical/manual verification.

### Member login landing refinement (2026-11-29)

- MEMBER login defaults to Storefront `/` (unless a safe `returnTo` exists).
- Authenticated MEMBER can stay on `/`; `/member` is an optional member hub.
- ADMIN routing is unchanged.
- Added login-home routing regression checks.

### Coupon Wallet UI Refinement
The member coupon wallet received a compact ticket-style UI refinement. See `COUPON_WALLET_REFINEMENT_IMPLEMENTATION_REPORT.md` and `COUPON_WALLET_REFINEMENT_TEST_CHECKLIST.md`. Implementation is complete; manual browser QA and acceptance remain pending.


**Latest refinement:** Admin logout returns to `/admin/login`; Member logout returns to storefront `/`. Logout failures remain visible and do not redirect. Automated verification is complete; browser QA/UAT is pending.


### Phase 3 UI Refactor Refinement — Approval (2026-11-29)

User approved the refinement package ZIP. Approved scope: Member UX refinement; ecommerce-style homepage; MEMBER login landing/root routing; compact Coupon Wallet cards; Admin logout to `/admin/login` and Member logout to `/`. Automated-test history and remaining QA limitations are recorded in the reports/checklists; approval does not imply unrun checks passed.

## Automated regression testing

Project-wide test coverage and commands are maintained in [`docs/testing/AUTOMATION_TEST_STRATEGY.md`](../../testing/AUTOMATION_TEST_STRATEGY.md). Run the corresponding scope from `scripts/test/` before acceptance.
