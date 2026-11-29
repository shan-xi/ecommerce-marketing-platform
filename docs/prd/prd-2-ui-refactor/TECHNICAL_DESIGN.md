# Technical Design — UI Refactor

**Status:** Proposed  
**Principle:** Refactor UI architecture and routing first; do not change backend API contracts.

## 1. Frontend Structure

Keep feature boundaries and introduce clear application, layout, feature, and shared-component responsibilities. The router should own route matching and navigation. Shared API clients remain under `shared/lib`; feature components should not embed duplicated request logic.

Move existing feature components incrementally to avoid large, risky changes. Do not combine file moves, API changes, and domain changes in one commit.

## 2. Routing

`App.tsx` currently reads `pathname` directly. Centralize these responsibilities:

- `navigate(path)`: call `pushState` and update route state.
- `popstate`: synchronize browser back/forward navigation.
- Route table: exactly match static paths and UUID paths.
- Unknown path: display a 404 page.
- Route guards: render according to AuthProvider states (`loading`, `authenticated`, `anonymous`, `error`).
- `returnTo`: allow only `/campaigns/:uuid` or explicitly allowlisted member routes. Reject protocol-relative URLs, external URLs, backslashes, and unknown paths.

React Router remains an explicit design decision. If introduced, evaluate package-lock changes, bundle size, and tests. If the lightweight router is retained, avoid scattered `window.location` and pathname checks across components.

## 3. Authentication

- Reuse the shared AuthProvider and `authApi`; do not create a second token/session manager.
- AdminLoginPage and MemberLoginPage may share LoginForm logic, but their entry points, titles, descriptions, and expected roles differ.
- Validate role immediately after sign-in. On mismatch, show a clear error and prevent entry into the wrong portal. If logout is used to clear the mismatched session, handle logout failure explicitly.
- If a signed-in user visits the other role's portal, show access denied and account-switch guidance. Never silently treat a different role as valid.
- Auth state `error` (backend unavailable) must not be treated as anonymous; provide retry.
- Change to anonymous only after the server logout API succeeds, preserving existing AuthProvider semantics.

## 4. Portal Layouts

### Admin Portal

- Sidebar: brand, Overview, Audience Segments, Campaigns, and Member Management.
- Topbar: page context and user menu containing role, user ID, and logout.
- Do not apply AdminLayout to the login page.
- Desktop sidebar is fixed or collapsible; narrow screens use a drawer.

### Member Storefront

- Header: brand, campaign entry, messages, coupons, and sign-in/member menu.
- Footer: standard member links and a discreet Admin Login link.
- Do not reuse the Admin sidebar.
- Campaign pages reuse the Member/Public shell to avoid reloads that could lose tracking or claim state.

## 5. Design Tokens

Centralize design tokens using CSS custom properties. These are design directions, not approved brand colors. Admin should feel like a neutral workspace. Member pages may share foundational tokens while using different brand presentation and spacing. Final colors require owner approval and status colors must meet contrast requirements.

## 6. API Client Rules

- Preserve `apiRequest` credentials, CSRF, refresh retry, and error-envelope handling.
- Do not scatter direct `fetch` calls inside components.
- Add typed API clients for member profile and coupon wallet using the actual controller/service response DTOs.
- Keep existing campaign, audience, analytics, and engagement API clients compatible.
- Distinguish 401, 403, 404, 409, and 5xx failures. Never swallow an error and display success.
- Prevent duplicate mutation submissions for Publish, Pause, Retry, and Claim. Preserve claim idempotency keys.

## 7. Page Data States

Every API-driven page defines at least:

- `loading`: skeleton or explicit loading indicator.
- `success with data`: real API data.
- `success empty`: empty state with a useful next step.
- `error`: error message and retry.
- `submitting`: prevent duplicate submissions.
- `success feedback`: toast or inline message, refreshing data when needed.

Avoid `useEffect` races. When a route/entity ID changes, an older request must not overwrite the new page's data. Use AbortController or a request sequence.

## 8. Admin Feature Composition

- Audience Segments: list and editor may remain in one feature route initially; split components later if needed.
- Campaign list: listing, filtering, and creation.
- Campaign workspace: details, audience, coupons, message, lifecycle, and delivery.
- Analytics: retain a separate `/admin/campaigns/:id/analytics` route.
- Overview: show recent campaigns and shortcuts available from the existing Campaign API. Do not create KPIs without an aggregate API.

## 9. Member Feature Composition

- Home: static brand entry and signed-in shortcuts; do not claim to list every campaign.
- Profile: read `GET /member/profile`.
- Messages: preserve impression and click events.
- Coupons: read `GET /member/coupons`.
- Campaign landing: preserve public viewing, member eligibility, claim flow, and event tracking.

## 10. Non-Goals

Do not change backend domain logic, API response shapes, security cookies, CSRF behavior, coupon claim idempotency, or delivery semantics as part of this UI refactor.
