# Homepage Ecommerce Experience Refinement Plan

**Status:** APPROVED — implementation complete; manual QA and owner acceptance pending  
**Date:** 2026-11-29  
**Baseline:** `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase3-implementation-candidate.zip`  
**Initiative:** PRD-UI-Refactor; refinement of Member Storefront homepage `/`  

## 1. Purpose

The current Member homepage is functionally oriented and visually resembles a demo/feature entry page. Refine it into a credible, familiar ecommerce storefront inspired by the information hierarchy and shopping atmosphere of Taiwanese ecommerce sites such as momo, without copying its brand identity, proprietary assets, or exact layout.

The goal is **visual credibility, not a functional commerce expansion**. The homepage should look like a storefront—with merchandising, categories, promotional banners, product cards, and a shopping-oriented header—while the actual platform remains the campaign marketing and member engagement MVP defined by `PRD-1 (prd-1-mvp)` and `PRD-2 (prd-2-ui-refactor)`.

## 2. Product-priority rule

1. **Existing PRD-MVP and PRD-UI-Refactor features are the product's core and must remain implemented, reachable, and testable.**
2. Homepage ecommerce visual presentation is a supporting layer; it must not replace, obscure, or regress the core Admin and Member workflows.
3. No checkout or real product commerce capability is implied by the visual mock storefront.
4. This plan does not authorize backend/API, database/schema, authentication, campaign eligibility, coupon claim, analytics, or event-tracking changes.

## 3. User experience target

A visitor entering `/` should recognize the site as an ecommerce storefront within the first viewport. The design should include a clear shopping brand area, prominent search visual, category navigation, promotion/hero area, and product merchandising sections. The visual density should feel like a real online shopping homepage, while keeping legibility and responsive behavior.

### Reference direction

- Use momo-like ecommerce conventions as inspiration: strong promotional color accents, prominent search, category shortcuts, campaign banners, product shelves/cards, price hierarchy, discount badges, and dense but organized content.
- Do not copy momo logo, exact brand assets, copyrighted campaign artwork, or claim affiliation.
- Use project-owned placeholder brand styling/assets until official brand assets are supplied.
- Keep existing Admin entry separate and low prominence (footer or discreet utility link).

## 4. Homepage layout plan

### 4.1 Header and utility navigation

**Desktop:**
- Brand/logo placeholder area.
- Large, visually dominant search input with search icon and placeholder text. Search is display-only unless a supported search feature is separately approved.
- Utility links for member login/account, messages, coupons, and a cart icon/label presented as a visual-only placeholder.
- Secondary category/navigation strip.

**Member states:**
- Guest: login/register-style entry may only link to existing member login; do not add registration capability. Show an appropriate guest account label.
- Authenticated MEMBER: show member/account access and links to existing profile, messages, and coupon wallet.
- ADMIN: do not expose member PII; maintain current role boundary and offer appropriate portal entry/role-mismatch behavior.

**Mobile:** compact header, search prominent and easy to reach, utility items condensed, category navigation scrollable or otherwise contained; no horizontal page overflow.

**Route behavior baseline:** currently authenticated MEMBER visiting `/` is redirected to `/member`, and ADMIN to `/admin`. Preserve this behavior during visual refinement unless the owner separately approves a routing change. The public ecommerce storefront remains the guest entry point; member overview continues to expose the authenticated member features.

### 4.2 Hero / promotional banner

- Large visual campaign/promotional hero with title, supporting line, and CTA styling.
- Optional smaller side or secondary promotional tiles at desktop widths.
- Visual copy/artwork may be placeholder/demo content and must be clearly identified as showcase content in implementation/test notes.
- CTA behavior must not point to invented campaign IDs. It may link to an existing member route (e.g. Messages/Coupons) or a configured/owner-supplied campaign ID only.
- Do not present a mock promotion as an actual live campaign, eligibility offer, or claimable coupon.

### 4.3 Category shortcut strip

- Visual category tiles/icons such as 3C/digital, beauty, home/lifestyle, fashion, food, and other generic merchandising categories.
- These are presentation-only shortcuts unless an approved real destination exists; no fake category routes or product taxonomy API.
- Use generic, project-owned icons/illustrations or approved assets. Ensure labels remain clear without imagery.

### 4.4 Campaign / member-offer area (core-feature bridge)

- A visually prominent section connecting storefront users to the platform's actual marketing capabilities.
- Include clear entry points to existing Member Messages and Coupon Wallet routes.
- Campaign cards may be rendered from real campaign data only if an existing API or explicitly configured known campaign links provide it. Current documented capability does not include public campaign discovery/list API; do not fabricate a live list.
- If live campaigns cannot be listed, show a designed campaign/benefit introduction plus real route links, and optionally clearly marked visual sample cards that are not claimable.
- Existing campaign landing pages remain the only real claim flow and must preserve server-derived eligibility, claim status, idempotency, and engagement tracking.

### 4.5 Product showcase shelves (visual-only mock)

- Include one or more product shelves (e.g. Today's picks, Popular, Featured) to establish storefront credibility.
- Product data is local static mock content only; it is not a product catalog and must not be represented as real inventory.
- Mock cards may include image placeholder, product name, illustrative price, discount/label, and rating-like decoration only if clearly marked as mock; avoid fabricated review counts or claims that appear factual.
- Mark the shelf or page-level note such as **“Product showcase is illustrative UI content, not actual products, prices, or inventory.”** so users cannot mistake it for live commerce.
- Cards are non-purchasable and must not imply functional product detail, Add-to-cart, checkout, stock, or shipping. Avoid interactive purchase buttons; if CTA treatment is needed, use inert/non-action styling or a safe link to existing campaign/member features with explicit label.
- Placeholder imagery should be replaced by approved assets if available; do not require external image service at runtime.

### 4.6 Member benefit and quick-access section

- Keep the existing member benefit/quick access capability, but integrate it into storefront merchandising rather than making it the entire homepage.
- Guest CTA: existing Member Login.
- Member CTA cards: Messages, Coupon Wallet, Profile.
- Use existing routes and preserve authentication/returnTo rules.

### 4.7 Footer

- Brand/footer information, links to existing member routes as appropriate, and discreet Admin login entry.
- No unsupported policy, contact, service, or legal claims. Placeholder footer content should be identified as such until product content is supplied.

## 5. Visual system and responsive behavior

- Adopt a Taiwan ecommerce-inspired warm promotional accent (pink/red family) with white content surfaces and light neutral page background. Exact token values to be finalized during implementation and checked for contrast.
- Use clear visual hierarchy: header/search, hero, categories, promotion/member-offer area, product shelves, member shortcuts, footer.
- Product cards: consistent image ratio, text clamping, price emphasis, badge hierarchy, and spacing; avoid overly large empty cards.
- Desktop: storefront content centered with a reasonable max-width; dense merchandising layout without clutter.
- Tablet: reduce secondary promo tiles and adjust category/card columns.
- Mobile (375px target): stacked hero, horizontally scrollable category shelf where appropriate, 2-column product cards, compact utility header; no full-page horizontal overflow.
- Accessibility: semantic landmarks and headings, visible keyboard focus, accessible labels for search and icon controls, contrast, and reduced reliance on color alone.

## 6. Scope boundaries

### Included
- Homepage-only visual and content hierarchy refinement.
- Responsive header/search/category/hero/promo/product showcase/footer presentation.
- Clearly labelled static mock product presentation.
- Integration links to existing Member features and existing campaign URLs only.
- Preserve current guest/member role states, routes, auth, and logout behavior.
- Homepage visual QA and full core-feature regression against the existing PRDs.

### Explicitly excluded
- Product catalog/API/DB, real product search, product detail pages.
- Shopping cart functionality, checkout, order creation, payment, delivery, returns, inventory, product reviews.
- New campaign discovery/list API or fabricated live campaigns.
- Coupon redemption or checkout validation.
- New member registration, profile edit, read/unread features.
- Changes to campaign publishing, audience targeting, message delivery, coupon claims, claim eligibility/idempotency, analytics semantics, or event tracking.
- Changes to Admin UI features or backend behavior, except bug fixes discovered during regression must be separately scoped and approved.

## 7. Core-feature preservation matrix (must be regression tested)

The homepage refinement must not reduce coverage of any feature in the baseline PRDs.

### Admin Portal
- [ ] Separate Admin login and role enforcement; session restore, refresh, logout, CSRF behavior.
- [ ] Audience Segment list, create/edit, rule builder, preview, validation, loading/error/empty states.
- [ ] Campaign list/filter, create/edit/detail, audience preview, campaign lifecycle (publish/pause).
- [ ] Coupon create/list/edit with backend restrictions and validation.
- [ ] Campaign message read/edit/save.
- [ ] Delivery status, progress/error visibility, retry when allowed.
- [ ] Campaign analytics and all existing metric semantics.
- [ ] Admin navigation, route guards, responsive shell, 401/403/404 handling.

### Member Portal and public campaign
- [ ] Guest homepage and Member Login; role mismatch and safe returnTo behavior.
- [ ] Authenticated member homepage/account quick links and logout.
- [ ] Member profile (API-backed read-only, privacy minimization).
- [ ] Member inbox, pagination/available API behavior, IMPRESSION and CLICK tracking.
- [ ] Claimed Coupon Wallet (API-backed; accurate validity/status; no redemption claim).
- [ ] Public campaign landing page, guest login redirect, server eligibility/status, claim success/failure states.
- [ ] Coupon claim idempotency and duplicate-submit guard.
- [ ] Landing/impression/click event tracking semantics.
- [ ] Auth/session/CSRF/security contracts unchanged.

### Quality
- [ ] Direct routes and refresh work; no route destination is lost/hidden by homepage redesign.
- [ ] Desktop 1440px, tablet 768px, mobile 375px (and narrow 320/360px smoke test) without page-level overflow.
- [ ] Keyboard navigation, focus visibility, semantic heading order, labels, status announcements.
- [ ] Typecheck/build/test results recorded; browser console/network and API-backed regression recorded.

## 8. Implementation sequence

**H1 — Homepage information architecture and shared shell review**
- Inspect existing MemberLayout/Home implementation and tokens; map current links/states.
- Define header, content width, breakpoints, and section order; ensure existing Member routes remain accessible.

**H2 — Ecommerce storefront visual composition**
- Implement header/search/utility/category strip, hero/promotional modules, and footer.
- Establish reusable spacing, color, card, badge, typography, and responsive patterns.

**H3 — Campaign/member-benefit bridge**
- Connect only existing routes and approved campaign IDs.
- Clearly distinguish live API-backed data from static demo/showcase content.

**H4 — Mock product merchandising**
- Add labelled static mock product shelves/cards with non-functional purchase behavior.
- Verify no fake product action, inventory, review, or price claim can be mistaken for actual service.

**H5 — Responsive, accessibility and regression QA**
- Test homepage guest/member/admin states and viewports.
- Execute the core-feature preservation matrix and update acceptance evidence.
- Run automated tests/typecheck/build and browser/API QA; record blockers honestly.

## 9. Acceptance criteria / Definition of Done

- First viewport is recognizably an ecommerce storefront, not a bare member feature dashboard/demo.
- Header includes brand treatment, prominent search visual, member utility navigation, and category navigation; search/cart are explicitly visual-only unless separately supported.
- Hero and merchandising sections create a realistic ecommerce atmosphere and have clear visual hierarchy.
- Mock product content is clearly disclosed and non-purchasable; no real product data is fabricated or implied.
- Campaign/member benefit area prominently routes users to existing Messages, Coupon Wallet, and existing campaign URLs only; no unsupported campaign discovery.
- Guest and MEMBER states are correct; no PII exposure; Admin access remains discreet and role-safe.
- All core feature preservation matrix items are pass or individually documented as existing baseline blocker; no regressions introduced by this work.
- Existing API contracts, security, auth/session, claim eligibility/idempotency, and event semantics unchanged.
- Desktop/tablet/mobile layout and accessibility checks recorded.
- `npm run typecheck`, `npm run build`, `npm test` results documented; browser/manual evidence recorded.
- Owner reviews screenshots/behavior and explicitly approves before this refinement is marked complete.

## 10. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Storefront appearance implies real commerce | Persistent disclosure for mock product shelves; no cart/checkout actions |
| Mock offers appear live | Separate showcase labels from API-backed campaign/coupon states; no invented campaign IDs |
| Home becomes visually busy | Establish hierarchy, content max-width, spacing, and responsive simplification |
| Core member features are hidden by merchandising | Keep prominent existing-route links and regression checklist |
| UI work regresses campaign claim/tracking | Preserve component/API code where possible; dedicated claim/tracking regression |
| Search/cart affordances mislead | Explicitly visual-only; no action or use non-interactive treatment |
| External assets fail or licensing unclear | Prefer local placeholders/approved assets; no runtime dependency on external image hosting |

## 11. Approval and change record

- 2026-11-29: Owner agreed to ecommerce-inspired storefront direction and clarified that checkout is not required, while all features defined by `PRD-1 (prd-1-mvp)` and `PRD-2 (prd-2-ui-refactor)` remain the core and must be included.
- 2026-11-29: Owner explicitly approved the plan based on `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase3-refinement-plan-approved.zip` and authorized implementation strictly following this document.
- Implementation delivered and subsequently accepted as part of the Phase 3 UI Refactor refinement package. User approval record: 2026-11-29, baseline `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase3-refinement-approved.zip`. H1–H4 implementation and source checks are recorded; dependency-backed typecheck/build and browser/manual regression QA remain unverified. Product approval does not imply technical QA passed.
