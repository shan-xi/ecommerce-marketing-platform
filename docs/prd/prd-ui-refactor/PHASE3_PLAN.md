# UI Refactor Phase 3 — Member Storefront UX Refinement

**Status:** IMPLEMENTATION COMPLETE — manual QA and user acceptance pending
**Implementation ZIP baseline:** `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase3-read-to-develop.zip`
**Implementation completion:** 2026-11-29  
**Planning date:** 2026-11-29  
**Baseline:** Phase 2 user-approved ZIP `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase2-approved.zip`

## 1. Objective

Refine the Member-facing storefront and member workflows so a customer can understand their account, find delivered campaign messages, review coupons they have claimed, and safely interact with an eligible campaign. Phase 1 established portal separation and connected the existing pages; Phase 3 focuses on feature-level presentation, usability, and states—not new product capability.

**Success:** Members can use existing pages with a clear hierarchy, consistent navigation, responsive layouts, accessible controls, and reliable feedback while API, claim eligibility, tracking, and auth contracts remain unchanged.

## 2. Current baseline (observed in the approved ZIP)

- `MemberLayout.tsx`: storefront header/nav, account identity/logout or login link, footer/Admin link.
- `App.tsx` `MemberHome`: static hero, shortcuts to profile/messages/coupons, and a note that public campaign discovery is not available.
- `ProfilePage`: read-only profile API fields presented in a grid.
- `CouponsPage`: API-backed claimed coupon cards and loading/error/empty states; no redemption or checkout.
- `MemberInbox.tsx`: API-backed message list, impression event when a card is at least 50% visible, and click event before campaign navigation; tracking failure must not block navigation.
- `CampaignLandingPage.tsx`: existing public campaign lookup, backend-derived member/coupon status, claim flow with idempotency key, success/error/reload, and landing-view event.

These observations are a baseline, not a presumption that every behavior needs replacement. Prefer small targeted improvements.

## 3. Scope and staged work

### 3A — Member shell, Home and navigation

- Audit header/nav/account/logout layout and selected/active route affordance.
- Refine the Home hero and shortcut cards; prioritize Messages and Coupon Wallet without inventing campaign listings.
- Clearly distinguish guest CTA from authenticated member welcome state.
- Preserve Admin entry as a low-prominence footer link and portal separation.
- Add mobile nav treatment if existing header overflows; keep routes and link destinations unchanged.

**Exit:** Home/navigation is understandable at desktop, tablet and mobile; guest/member states are correct; no new discovery data or routes.

### 3B — Member Overview and Profile

- Improve overview/profile hierarchy, spacing, typography, field grouping, date/number presentation, and responsive grid.
- Use only actual Profile DTO values; keep the page read-only.
- Review sensitive profile fields (birth date, age, gender) for minimization and secondary presentation; do not expose them on Home or add new collection/use. Any removal/visibility policy beyond presentation requires owner decision.
- Show explicit loading, error, and retry states where appropriate; avoid false success.

**Exit:** Profile data remains API-backed/read-only; useful account summary is easy to scan; errors and empty/null values are handled.

### 3C — Member Inbox

- Improve message card readability, metadata, spacing, CTA placement and responsive layout.
- Keep delivered messages and existing pagination/response semantics.
- Preserve IMPRESSION behavior and its current visibility threshold unless a tracking change is separately approved.
- Preserve CLICK event completion before navigation; tracking failure must not block the campaign destination. Guard duplicate clicks while opening.
- Do not add read/unread or mark-as-read controls because the current documented API does not provide that capability.

**Exit:** Message content is scannable; loading/empty/error states are clear; event tracking semantics and navigation remain regression-tested.

### 3D — Coupon Wallet

- Improve coupon card hierarchy: coupon/campaign name, discount, minimum order amount, validity period, claimed time, and available status fields.
- Improve date and monetary formatting and mobile card readability.
- Clarify expired/not-yet-valid information only if the API response or dates support it; do not invent redemption state or “usable now” claims.
- Keep empty state helpful and linked to existing messages route.
- No redeem, checkout, order, payment, product, or wallet balance features.

**Exit:** All visible fields come from MemberClaim/API response; empty/error states work; no false redemption promise.

### 3E — Public Campaign Landing Page

- Improve campaign header, period, landing copy and coupon grouping; strengthen readability and action/status hierarchy.
- Make claimability states (available, already claimed, not eligible, sold out, not started, expired, paused/closed) understandable based on server-provided status.
- Keep guest login returnTo behavior; after login the member must deliberately press Claim (no automatic claim).
- Preserve claim idempotency key, pending button state, duplicate-submit prevention, success/error feedback and refresh behavior.
- Preserve landing-page and campaign click event tracking; do not alter backend member eligibility.

**Exit:** Member/guest/Admin states and claim outcomes remain correct; no UI inference overrides server status.

### 3F — Cross-page polish and QA

- Shared Member styles/components only where repeated patterns are clear; avoid over-generalization.
- Test loading/empty/error/success states, direct route entry, refresh, auth/role boundaries, keyboard focus and responsive breakpoints.
- Run frontend tests and technical checks; record evidence separately from user acceptance.

## 4. Explicit non-goals / constraints

- No backend API, database, schema, DTO, auth/session, cookie, CSRF or refresh changes.
- No public campaign discovery/list API or fabricated campaign content.
- No profile edit, read/unread, mark-as-read, coupon redemption, checkout, payments, orders, products, cart, or inventory.
- No change to claim eligibility, idempotency, event types/meaning, tracking rules, or API request/response semantics.
- No new UI framework/router. Continue using current React SPA, CSS tokens and lightweight routing.
- Do not expose member PII in Home, browser logs, or event payloads.

## 5. Suggested implementation order

1. 3A Member shell/Home/navigation (establish visual patterns).
2. 3B Overview/Profile (summary and sensitive-field presentation).
3. 3C Inbox (event tracking regression is critical).
4. 3D Coupon Wallet.
5. 3E Campaign Landing Page (claim flow is highest risk; polish carefully).
6. 3F cross-page responsive/accessibility/regression QA.

## 6. Acceptance / Definition of Done

- Member pages retain the same route and documented API contracts.
- Guest, MEMBER and ADMIN access/role states remain correct.
- Existing API-backed fields only; no fabricated campaign lists, member data, coupon status or metrics.
- Loading, empty, error, retry, submitting and success states are explicit.
- Inbox impression/click events and public landing/claim events remain semantically unchanged.
- Claim API retains idempotency and server-derived status/eligibility; duplicate claims are prevented at UI and server levels as already implemented.
- Desktop 1440px, tablet 768px and mobile 375px: no page-level overflow; tables/cards/nav usable.
- Keyboard navigation, visible focus, labels, status announcements and dialogs are checked.
- `npm test`, `npm run typecheck`, and `npm run build` results are recorded. Live API/manual checks are recorded with pass/fail/not tested.
- User approval is separately recorded after testing; it is not inferred from automated checks.

## 7. Risks and mitigations

| Risk | Mitigation |
|---|---|
| UI implies unsupported campaign discovery | Keep explicit message and only show owner-approved static links if later authorized |
| Tracking is lost during navigation | Keep click event awaited before navigation; test analytics failure path |
| Claim duplicated or eligibility misrepresented | Preserve idempotency and server response; lock pending CTA; test retries |
| Sensitive profile details overexposed | Keep profile-only, low prominence, no Home/logging; obtain decision before broader policy changes |
| Coupon card implies redemption | Label as claimed coupon; state platform does not support redemption/checkout |
| Responsive layout breaks | Test agreed viewport matrix; use contained overflow for long content |

## 8. Implementation decisions and status

User approved the Phase 3 plan and strict document-based implementation on 2026-11-29.

1. Scope/order: implemented in the planned order 3A→3F.
2. Birth date/age/gender: retained API-backed on Profile only, placed in a collapsed secondary disclosure; not shown on Home.
3. Public campaign discovery and profile editing: remain out of scope.
4. Backend/API changes: none authorized or made.

**Implementation exit:** Frontend changes and automated regression checks are complete in this candidate ZIP. Manual/live API QA and owner acceptance remain pending; completion of implementation is not Phase 3 approval.
