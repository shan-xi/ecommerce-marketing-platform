# Implementation Plan — UI Refactor

**Status:** Phase 1 **APPROVED**; Phase 2 **APPROVED by user testing**; Phase 3 Member UX + Phase 3R Storefront refinements **USER APPROVED (2026-11-29)**; remaining technical/manual verification tracked separately. **Updated:** 2026-11-29

## Phase 0 — Decisions / Baseline (complete)

- CSS tokens + self-built shared components approved; no UI library.
- Lightweight routing retained; no React Router.
- Security/API behavior and scope boundaries documented.

**Exit:** Decisions recorded.

## Phase 1 — Portal Foundation / Routing / Auth / Shell (APPROVED)

Delivered in the Phase 1 approved ZIP and accepted by user after their testing. Includes: separate Admin/Member login
entry, role-aware routing and guards, compatibility `/login`, Admin shell and navigation, Member storefront shell and
core member entry views, responsive foundation, shared tokens, and preserved existing feature integrations.

**Approval record:** User statement on 2026-11-28: “I completed testing and approved UI Refactor Phase 1.”

**Exit:** User approval recorded. This is acceptance of Phase 1 as a milestone; it is not a claim that every page
feature-level UX is fully refactored or that all QA evidence is reproduced in this workspace.

## Phase 2 — Admin Feature UX Refactor (APPROVED)

Proposed scope and acceptance criteria: [`PHASE2_PLAN.md`](PHASE2_PLAN.md). Proposed sub-stages:

1. **2A — Shared Admin UI primitives and Audience workflow.**
2. **2B — Campaign list/create/edit and Campaign workspace information architecture.**
3. **2C — Coupon, Message, Lifecycle/Delivery interactions and state feedback.**
4. **2D — Analytics page polish and Admin regression/accessibility/responsive QA.**

**Approval record:** User approved the changes in `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase2-approved.zip` on 2026-11-29 after testing. This milestone approval does not imply typecheck/build or every manual acceptance item has independent evidence in the archive.

**Exit:** Phase 2 user acceptance recorded; remaining technical verification is tracked separately.

## Phase 3 — Member Storefront UX refinement (IMPLEMENTATION COMPLETE; QA pending)

The user authorized implementation on 2026-11-29. Scope from [`PHASE3_PLAN.md`](PHASE3_PLAN.md) was implemented across Member Home/navigation, Profile, Inbox, Coupon Wallet, Campaign Landing Page, and cross-page responsive/accessibility polish. Candidate code and QA evidence are in `PHASE3_IMPLEMENTATION_REPORT.md` and `PHASE3_TEST_CHECKLIST.md`. Automated tests pass 43/43; npm dependency install timed out, Typecheck is blocked by missing packages, Build not run, and manual/browser/live API QA is pending. This is not yet Phase 3 user acceptance.

## Cross-phase verification gates

For each phase, record separately:

- automated: `npm run typecheck`, `npm run build`, `npm test`;
- manual: routes, API-backed loading/empty/error/success, responsive breakpoints, keyboard/focus/accessibility;
- acceptance: pass/fail/not tested and exceptions.

Do not mark a check verified unless test output or manual evidence is recorded.

## Phase 3R — Homepage Ecommerce Experience Refinement (IMPLEMENTATION COMPLETE; QA pending)

Owner feedback: the Member homepage currently feels too much like a demo/feature page. Plan to give `/` a recognizable ecommerce storefront hierarchy inspired by momo-like Taiwanese ecommerce conventions (brand/search header, categories, promotion hero, campaign/member-benefit area, mock product shelves, and footer). Product cards, prices, search, and cart are presentation-only and must be clearly disclosed as mock/not functional. No product catalog, campaign discovery API, checkout, cart, order, payment, or inventory capabilities are added.

**Critical rule:** PRD-MVP and PRD-UI-Refactor core capabilities remain the main product and cannot be omitted, hidden, or regressed by homepage styling. The complete scope, stage sequence, preservation matrix, and DoD are in [`HOMEPAGE_ECOMMERCE_REFINEMENT_PLAN.md`](HOMEPAGE_ECOMMERCE_REFINEMENT_PLAN.md). **Approval record:** User approved the plan and authorized implementation on 2026-11-29 using the approved-plan baseline ZIP. Plan approval is recorded in `HOMEPAGE_ECOMMERCE_REFINEMENT_PLAN.md`.

**Implementation status:**
- H1 — Shell/route review: complete; `/` remains Storefront for guests and MEMBER; ADMIN root redirects to `/admin`. Post-login default for MEMBER is `/`, with safe `returnTo` honored.
- H2 — Storefront composition: complete; shopping header, display-only search, category navigation, hero/promotional tiles and footer implemented.
- H3 — Campaign/member bridge: complete; links point only to existing Member login/messages/coupons/profile routes. No public campaign discovery list or fabricated campaign IDs.
- H4 — Mock merchandising: complete; static showcase products use local CSS/emoji visuals, with clear disclosure and no purchase/cart action.
- H5 — Responsive/accessibility/regression QA: source checks and automated tests added; manual viewport/browser/API regression remains pending.

Candidate delivery was initially implementation-complete pending QA/UAT; user approval for the Phase 3 UI refinement package is now recorded (2026-11-29). `npm test` passed 52/52 after the Member login destination correction; Typecheck is blocked by missing dependency declarations and Build was not run. See `PHASE3R_IMPLEMENTATION_REPORT.md` and `PHASE3R_TEST_CHECKLIST.md`.

## Member post-login destination refinement (2026-11-29)

Owner feedback clarified that authenticated MEMBER users must remain able to browse the public Storefront. Implementation changed the MEMBER login default from `/member` to `/`, and removed the authenticated MEMBER root redirect. The `/member` overview remains accessible through explicit member navigation. Acceptance criteria and regression tests were updated.
\n## Coupon Wallet UI Refinement (follow-up)\n\nStatus: **Implementation complete; manual QA pending**. Compact ticket-style coupon cards, responsive layouts, and preserved coupon data/status display. See `COUPON_WALLET_REFINEMENT_IMPLEMENTATION_REPORT.md` and its checklist. No commerce/redemption scope added.\n

### Logout Destination Refinement — Implementation Complete

- Admin successful logout now routes to `/admin/login`.
- Member successful logout remains routed to storefront `/`.
- Logout failures are surfaced in the respective layout and do not navigate.
- Automated regression test added; browser QA remains pending.


## Phase 3 UI Refactor Refinement — User Approval Record (2026-11-29)

**Approved baseline:** `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase3-refinement-approved.zip`

User approved the delivered refinement package. Approval includes the ecommerce-inspired storefront/homepage presentation, MEMBER login default destination and root behavior, compact ticket-style Coupon Wallet, and role-specific logout destinations (ADMIN → `/admin/login`; MEMBER → `/`). The package milestone is **APPROVED**. Outstanding dependency-backed typecheck/build and browser/live API checks remain explicitly unverified; acceptance does not retroactively create evidence for those checks.
