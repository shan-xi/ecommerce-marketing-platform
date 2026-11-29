# UI Refactor Phase 3 — Member Storefront QA Checklist

**Status:** USER APPROVED (2026-11-29); automated source regression checks recorded; manual QA evidence remains pending
**Date:** 2026-11-29  
**Baseline:** Phase 2 approved ZIP; checklist applies after Phase 3 implementation is authorized.

## 3A — Member shell, Home and navigation

- [x] Guest Home displays Member Storefront identity and member login CTA (source regression).
- [x] Authenticated MEMBER sees welcome state and shortcuts (source regression).
- [x] Admin role boundary remains enforced by existing route guard (source reviewed; manual verification pending).
- [x] Header links use existing routes; active/current page treatment is clear (source regression).
- [x] Logout handles success/failure with surfaced error; no false logged-out state (source regression).
- [x] Footer Admin entry remains low-prominence and navigates to Admin login (source regression).
- [x] No fake/public campaign discovery list.

## 3B — Overview and Profile

- [x] Member Overview shortcuts use existing routes and display no invented profile/KPI values (source regression).
- [x] Profile fields match API DTO; page remains read-only (source regression).
- [x] Null/empty values render gracefully (source regression).
- [x] Date and number formatting are localized and defensive (source regression).
- [x] Sensitive fields are not promoted to Home and are collapsed/secondary on Profile.
- [x] Loading/error/retry states implemented (source regression; live API test pending).

## 3C — Inbox

- [x] Inbox displays API-delivered messages, campaign/title/body and delivery time (source regression).
- [x] Empty, loading and API error states are distinct (source regression).
- [x] IMPRESSION retains 50% visibility condition and one-time guard (source regression).
- [x] CLICK is sent before campaign navigation; double-click is guarded (source regression).
- [x] Tracking API failure still allows navigation (source regression).
- [x] No read/unread or mark-as-read feature is introduced.

## 3D — Coupon Wallet

- [x] Coupon name/campaign/discount/description/claimed date/validity use API values (source regression).
- [x] Minimum order amount and dates are formatted consistently (source regression).
- [x] Empty state links to existing messages route.
- [x] API loading/error/retry states implemented (source regression; live API test pending).
- [x] Expired/not-started messaging is based on coupon validity dates.
- [x] No redeem/checkout/order/payment CTA is introduced.

## 3E — Campaign Landing Page

- [x] Campaign load, not-found, error and retry states implemented (source regression; live API test pending).
- [x] Campaign status, eligibility, coupon availability and unavailable reason use server response (source regression).
- [x] Guest claim attempt routes to login with campaign returnTo (existing flow retained).
- [x] Login return-to campaign flow remains; no automatic claim.
- [x] MEMBER claim uses existing idempotency key and prevents duplicate pending submissions (source regression).
- [x] Success state and refresh reflect API state (source regression).
- [x] Failure remains visible and reuses idempotency key on retry (source regression).
- [x] ADMIN sees role warning and cannot claim (source regression).
- [x] Campaign/coupon availability states control claim CTA (source regression).
- [x] Landing-page view and existing event tracking remain intact (source regression).

## 3F — Quality

- [ ] Desktop 1440px, tablet 768px, mobile 375px; no page-level horizontal overflow.
- [x] Focus-visible styling added; manual keyboard QA remains pending.
- [x] Live status/error announcements added; manual screen-reader QA remains pending.
- [x] States include text semantics, not color alone (source reviewed).
- [ ] Refresh/direct-link behavior and auth guard.
- [ ] Browser console/network errors reviewed.
- [x] `npm test`, `npm run typecheck`, `npm run build` results captured (pass/block/not-run status recorded below).
- [ ] Manual/live API evidence captured; exceptions listed.

## Automated implementation verification (2026-11-29)

- `npm test`: **PASS — 43/43**.
- `npm ci`: **TIMED OUT**; dependencies not installed in the execution environment.
- `npm run typecheck`: **BLOCKED** by missing React/Node/Vite dependency type definitions (1244 errors in this environment).
- `npm run build`: **NOT RUN** because dependencies are unavailable.
- Live API / browser manual QA: **NOT TESTED**.

## Acceptance result

Use **PASS**, **FAIL**, or **NOT TESTED** per case. Overall approval requires owner/user acceptance after testing; it is not implied by a successful build or test suite.


## User approval

- [x] Phase 3 UI refinement package approved by user on 2026-11-29 (baseline: `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase3-refinement-approved.zip`).
- [ ] Manual QA checklist items above are still not evidenced as completed.
