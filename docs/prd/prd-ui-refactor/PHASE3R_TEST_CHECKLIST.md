# UI Refactor Phase 3R — Homepage Ecommerce Refinement QA Checklist

**Status:** IMPLEMENTATION COMPLETE — source/automated verification recorded; visual QA, core regression and UAT pending  
**Date:** 2026-11-29

## H1 — Route and shell behavior

- [x] Guest `/` renders ecommerce storefront.
- [x] Authenticated MEMBER stays on Storefront `/`; ADMIN root redirect to `/admin` remains.
- [x] MEMBER login without returnTo defaults to `/`; safe returnTo routes remain honored.
- [ ] Browser verify login from homepage remains on storefront and can navigate to member pages and return home.
- [ ] Test guest, MEMBER and ADMIN behavior in browser after login/session restore.
- [ ] Refresh root and check browser history behavior.

## H2 — Storefront composition

- [x] Brand/header and utility strip.
- [x] Prominent visual-only search (read-only; disclosure).
- [x] Member utility links and category nav.
- [x] Hero and secondary promotion tiles; placeholder content disclosed.
- [x] Category shortcut shelf (non-interactive, presentation only).
- [x] Footer includes low-prominence Admin Portal route.

## H3 — Core-feature bridge

- [x] Messages, coupons and member profile links point to existing routes.
- [x] Guest links route to existing Member Login.
- [x] No new campaign discovery or fake campaign ID.
- [ ] Browser check of each route/return behavior.

## H4 — Mock merchandise boundary

- [x] Showcase shelves and mock product cards.
- [x] Explicit disclosure that product name/visual/price/labels are illustrative, not live product data.
- [x] Cards are non-purchasable; no product detail, add-to-cart or checkout action.
- [x] No runtime external image dependency; visuals are CSS/emoji-style decorations.
- [ ] Confirm disclosure is legible on desktop/mobile.

## H5 — Responsive / Accessibility

- [x] Responsive CSS targets desktop, tablet, mobile and <=375px.
- [x] Semantically structured header, navigation, main, section headings and footer.
- [x] Search visual has accessible label and read-only disclosure.
- [x] Focus-visible rules implemented.
- [ ] 1440px desktop: visual hierarchy, spacing, no overflow.
- [ ] 768px tablet: category/search/header layout, no overflow.
- [ ] 375px mobile: two-column product shelf, touch links, no overflow.
- [ ] 320px/360px narrow smoke test.
- [ ] Keyboard tab order and focus visibility.
- [ ] Contrast and screen-reader spot check.

## Core-feature preservation regression (manual)

- [ ] Admin login, role guard, refresh/session restore, logout and CSRF behavior.
- [ ] Audience list/create/edit/rule builder/preview.
- [ ] Campaign list/create/edit/preview and lifecycle publish/pause.
- [ ] Coupon configuration restrictions.
- [ ] Message editing/save.
- [ ] Delivery status/retry eligibility.
- [ ] Analytics metric semantics.
- [ ] Member Profile read-only API view.
- [ ] Inbox list and IMPRESSION/CLICK tracking.
- [ ] Coupon wallet API state.
- [ ] Campaign landing page guest redirect, eligibility, claim idempotency, duplicate-submit guard, tracking.
- [ ] Direct routes, refresh and 401/403/404 states.
- [ ] Browser console/network review.

## Automated verification

- [x] `npm test`: **PASS — 52/52** (6 homepage source regression tests + 3 login/storefront routing tests).
- [ ] `npm run typecheck`: **BLOCKED** — dependency packages/type declarations unavailable.
- [ ] `npm run build`: **NOT RUN** — dependencies unavailable.

## Owner acceptance

- [ ] Owner reviewed homepage and confirms storefront appearance meets expectation.
- [ ] Owner confirms no core PRD-MVP / PRD-UI-Refactor feature was lost.
- [ ] Phase 3R marked **APPROVED** only after acceptance.


## Logout destination regression

- [ ] Admin logout succeeds and routes to `/admin/login`.
- [ ] Member logout succeeds and routes to storefront `/`.
- [ ] Logout failure displays an error and leaves the current route/auth state intact.


## User approval record
- [x] Homepage refinement included in Phase 3 UI Refactor refinement package approved 2026-11-29.
- [ ] Manual responsive/browser/API QA evidence remains outstanding.
