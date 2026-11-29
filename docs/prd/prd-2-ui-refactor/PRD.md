# Product Requirements Document — Frontend UI Refactor (Admin Portal + Member Storefront)

**Document status:** Phase 1, Phase 2, Phase 3 Member UX Refinement, Phase 3R Homepage Refinement, and related UI refinements have been approved by the user. Technical verification and some manual QA evidence remain tracked separately.  
**Version:** 0.4.0  
**Created:** 2026-11-28  
**Baseline:** `ecommerce-marketing-platform-v0.1.0-ui.zip` (React 19 + TypeScript + Vite; Backend v1.5.0 / Phase 9)  
**Document language:** English. API names, code identifiers, and enum values remain unchanged.

## 1. Executive Summary and Recommendation

This effort does not rewrite business features. It organizes the existing single-page frontend into two clearly separated experiences:

1. **Admin Portal:** a dedicated Admin sign-in entry. After sign-in, use a familiar SaaS administration layout with a fixed/collapsible left navigation, top toolbar, signed-in user menu, and a content area for existing management features.
2. **Member Storefront:** a dedicated member-facing entry with a simplified ecommerce campaign homepage. It is not a full shopping cart, product catalog, or checkout implementation. Members can sign in/out, view personal messages and claimed coupons, and open public campaign pages to claim coupons.

### 1.1 UI Technology and Visual Direction

Use an enterprise administration information architecture inspired by established component systems. Confirm dependencies before introducing a UI library. The project currently includes React and React DOM but no installed UI component library.

- If new dependencies are approved, evaluate Ant Design for tables, forms, sidebars, pagination, status tags, modals, and notifications.
- To minimize dependencies, use CSS variables and a small set of reusable custom components to achieve the same visual language. Wrapping existing pages in a sidebar alone is not a completed refactor.
- Admin uses a light workspace, low-saturation sidebar, clear page headings/actions, cards, and tables. Avoid excessive decoration, oversized hero areas, gradients, and large blocks of saturated color.
- Member uses independent brand navigation and a concise campaign-oriented homepage. It does not share the Admin navigation shell.
- Do not invent official brand colors, logos, fonts, or copy before brand assets are confirmed.

**Approved direction:** use CSS variables and reusable custom components; do not add Ant Design or another UI library. This avoids a large dependency before the design system is confirmed. The page information architecture and API contracts must remain stable if a UI library is considered later.

## 2. Goals

- Separate Admin and Member entry points, layouts, navigation, and route guards.
- Preserve all existing backend APIs and business behavior.
- Make existing Admin workflows consistent and discoverable.
- Provide a usable Member Storefront, profile summary, inbox, coupon wallet, and public campaign experience.
- Improve responsive behavior, accessibility, loading/empty/error states, and interaction feedback.
- Avoid fake dashboard metrics, fake campaign discovery, or unsupported commerce functionality.

## 3. Application Architecture

### 3.1 Admin Portal

- `/admin/login` is a standalone Admin login page.
- `/admin` is the overview page.
- Sidebar links include Overview, Audience, Campaigns, and Member Management.
- The topbar shows the signed-in role and API-provided user ID, plus logout.
- Admin pages use a shared shell and consistent headings, panels, tables, forms, status badges, pagination, and feedback states.

### 3.2 Member Storefront

- `/` is an independent Storefront homepage and remains the post-login destination for a Member unless a safe `returnTo` takes priority.
- `/member/login` accepts MEMBER only.
- `/member/profile` shows a read-only summary from the actual profile API.
- `/member/messages` displays delivered messages and preserves impression/click tracking.
- `/member/coupons` displays successfully claimed coupons only.
- Public campaign pages remain accessible to anonymous visitors; claiming requires a MEMBER session.
- The homepage may use illustrative merchandise and category shelves for visual presentation, but must disclose that they are not a real catalog and provide no purchase/cart actions.
- Do not show fabricated public campaign cards because the current platform has no public campaign discovery-list API.

## 4. Routing and Authentication Requirements

- Use the existing AuthProvider, API client, HttpOnly cookies, CSRF handling, refresh flow, and logout API.
- Do not store JWTs in browser storage.
- Enforce role-aware routes: ADMIN cannot enter Member-only pages; MEMBER cannot enter Admin pages.
- Preserve a safe `returnTo` for protected member pages and public campaign pages. Reject external URLs and unsafe paths.
- A Member signing in from the Storefront remains on `/` unless a valid `returnTo` exists.
- A logout is successful only after the server logout API succeeds. On failure, retain the authenticated state and show an error.
- Keep `/login` compatibility if required by existing links.

## 5. Existing API Integration

The refactor must use existing APIs and must not change backend response shapes.

| Feature | API | Notes |
|---|---|---|
| Auth | `/api/v1/auth/{csrf,login,refresh,logout,me}` | Existing cookie/CSRF/session flow |
| Audience | `/api/v1/admin/audience-segments` | GET/POST; item GET/PUT; preview POST |
| Campaign | `/api/v1/admin/campaigns` | GET/POST; item GET/PUT; audience preview |
| Coupon | `/api/v1/admin/campaigns/{campaignId}/coupons` | GET/POST; update existing coupon |
| Message | `/api/v1/admin/campaigns/{campaignId}/message` | GET/PUT |
| Lifecycle | Campaign publish and pause endpoints | POST; preserve current lifecycle rules |
| Delivery | Delivery status and retry endpoints | GET/POST; preserve retry semantics |
| Analytics | `/api/v1/admin/campaigns/{campaignId}/analytics` | Admin-only report |
| Member Profile | `/api/v1/member/profile` or the existing member profile route | Read-only actual profile data |
| Member Inbox | `/api/v1/member/messages` | Paginated delivered messages |
| Member Coupons | `/api/v1/member/coupons` | Successfully claimed coupons |
| Public Campaign | `/api/v1/campaigns/{campaignId}` | Public campaign information |
| Public Coupons | `/api/v1/campaigns/{campaignId}/coupons` | Public coupon details and member claim state |
| Claim | `/api/v1/campaigns/{campaignId}/coupons/{couponId}/claims` | MEMBER role and idempotency key |
| Engagement | `/api/v1/campaigns/{campaignId}/events` | Preserve existing event types |

Verify exact request/response DTOs against the presentation controllers and `docs/api/API_SPECIFICATION.md`. All paths are prefixed with `/api/v1` where applicable.

## 6. Responsive and Accessibility Requirements

- Desktop: complete Admin sidebar and topbar; prioritize readable tables.
- Tablet: sidebar drawer; tables may scroll horizontally.
- Mobile: complete Member experience; Admin supports core browsing and form operations, with local horizontal scrolling for complex tables.
- Recommended minimum touch target is 44×44 CSS pixels.
- Use semantic landmarks, correct heading hierarchy, and associated labels/inputs.
- Drawers and modals support keyboard interaction, Escape to close, and focus trap/return.
- Do not convey state by color alone. Errors use `role="alert"`; loading states use `aria-live`.
- Tables have column headers; icon-only controls have accessible names.
- Target WCAG 2.1 AA contrast.

## 7. Shared UI Components and Engineering Constraints

- Reuse Portal Shell, Button, Form Field, Status Badge, Data Table, Empty State, Error State, and Confirm Dialog patterns.
- Keep feature pages separate from API clients. Do not put API calls in layout components.
- Centralize route matching, navigation, browser history, and 404 behavior in the lightweight router.
- UI refactoring must not change backend domain logic or API response shapes.
- Every asynchronous page must define loading, empty, error, and success feedback.

## 8. Out of Scope

- Full ecommerce: real products, cart, orders, checkout, payment, shipping, and returns.
- Registration, password recovery, social sign-in, OAuth, and SSO were outside the original UI-refactor scope; member registration/password recovery are covered by the separate Member Management PRD.
- Member profile editing, message read/unread state, and message deletion.
- Admin user/role management and system settings.
- New dashboard aggregate APIs, report exports, and scheduled campaigns.
- Localization management, dark mode, and brand customization tools.
- Backend API or database schema changes. If implementation proves one necessary, raise a separate change proposal and API PRD.

## 9. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| UI routes are separated but backend role authorization is not verified | Authorization exposure | Retain backend security and test 401/403 behavior. |
| Shared login changes regress refresh/CSRF | Users cannot sign in/out | Preserve AuthProvider/apiRequest and test sign-in, refresh, and logout. |
| Campaign pages omit existing operations | Admin workflow interruption | Verify each operation against the API coverage matrix and existing components. |
| Member homepage has no public campaign-list API | No dynamic campaign cards | Do not fabricate a list; provide brand entry and member shortcuts, with campaigns reached through messages/explicit links. |
| Profile/Coupon DTO differs from assumptions | Incorrect display | Follow actual DTO/JSON contracts. |
| Large UI library increases bundle/version risk | Higher maintenance cost | Use CSS tokens and custom shared components by default; reconsider only with approval. |

## 10. Deliverables

1. Separate Admin and Member shells and route guards.
2. Admin overview, Audience, Campaign workspace, Member Management, and Analytics integration.
3. Member Storefront homepage, profile summary, inbox, and coupon wallet.
4. Public Campaign Landing Page visual integration while preserving claim and tracking logic.
5. Route guards, role mismatch, 401/403/404, and logout-state handling.
6. Responsive behavior and accessible interaction states.
7. Automated tests and manual acceptance records.

## 11. Definition of Done

- `/admin/login` does not display Member Storefront header/sidebar.
- ADMIN sign-in enters `/admin`; MEMBER cannot enter Admin and receives a clear message.
- Sidebar links navigate to Overview, Audience Segments, Campaigns, and Member Management.
- Topbar displays the current role and API-provided user ID; logout works.
- Audience CRUD/Preview, Campaign CRUD, Coupon CRUD, Message, Publish/Pause, Delivery/Retry, and Analytics use real APIs.
- Every asynchronous page has loading, empty, error, and success feedback.
- Mobile sidebar can open/close and primary forms remain usable.
- `/` displays an independent Member Storefront without Admin sidebar.
- `/member/login` accepts MEMBER only; ADMIN cannot enter Member pages.
- MEMBER can log out; after refresh, `/auth/me` restores the session.
- `/member/profile` displays actual API response data.
- `/member/messages` displays messages and opens campaigns while preserving CLICK/IMPRESSION tracking.
- `/member/coupons` displays claimed coupons.
- Anonymous visitors can browse public campaigns; claiming requires MEMBER sign-in; sign-in returns to the campaign without automatic claim.
- Claim success/failure/already-claimed/ineligible/sold-out states are displayed correctly.
- `npm run typecheck`, `npm run build`, and `npm test` pass.
- Primary flows are manually tested at desktop and mobile viewports.
- No API contract, security-cookie, CSRF, or claim-idempotency regression.
- No unapproved APIs or fabricated data are introduced.

## 12. Open Questions

Before authorizing further implementation, review `OPEN_DESIGN_QUESTIONS.md`. This PRD began as a draft and does not imply that every design choice was approved.

## 13. Approval Record

The user explicitly approved the refinement based on `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase3-refinement-approved.zip`. The approved scope covers Member Storefront/homepage ecommerce refinement, routing that keeps a signed-in Member on the homepage, compact Coupon Wallet ticket UI, and separate Admin/Member logout destinations. This approval is a product acceptance record; it does not mean that unexecuted typecheck, production build, browser QA, or live API regression tests have passed.
