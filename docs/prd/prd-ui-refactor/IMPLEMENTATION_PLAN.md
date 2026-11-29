# Implementation Plan — UI Refactor

**Status:** Phase 1 **APPROVED**; Phase 2 **APPROVED by user testing**; Phase 3 **PLANNING**. **Updated:** 2026-11-29

## Phase 0 — Decisions / Baseline (complete)

- CSS tokens + self-built shared components approved; no UI library.
- Lightweight routing retained; no React Router.
- Security/API behavior and scope boundaries documented.

**Exit:** Decisions recorded.

## Phase 1 — Portal Foundation / Routing / Auth / Shell (APPROVED)

Delivered in the Phase 1 approved ZIP and accepted by user after their testing. Includes: separate Admin/Member login
entry, role-aware routing and guards, compatibility `/login`, Admin shell and navigation, Member storefront shell and
core member entry views, responsive foundation, shared tokens, and preserved existing feature integrations.

**Approval record:** User statement on 2026-11-28: “我測完了 ui refactor phase1 approved.”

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

## Phase 3 — Member Storefront UX refinement (PLANNING)

Detailed scope, sequence, non-goals, and acceptance criteria are in [`PHASE3_PLAN.md`](PHASE3_PLAN.md). The phase targets the Member Home/Overview, Profile presentation, Inbox, Coupon Wallet, and public Campaign Landing Page UX. It is planning only; implementation is not authorized by this document. Preserve actual API limitations, personal-data minimization, claim idempotency, and event semantics.

## Cross-phase verification gates

For each phase, record separately:

- automated: `npm run typecheck`, `npm run build`, `npm test`;
- manual: routes, API-backed loading/empty/error/success, responsive breakpoints, keyboard/focus/accessibility;
- acceptance: pass/fail/not tested and exceptions.

Do not mark a check verified unless test output or manual evidence is recorded.
