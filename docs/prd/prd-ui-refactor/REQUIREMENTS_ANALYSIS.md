# Requirements Analysis — UI Refactor

**Baseline:** `ecommerce-marketing-platform-v0.1.0-ui.zip`  
**Date:** 2026-11-28

## 1. Current-State Inventory

| Area | Actual ZIP Contents | Refactoring Implication |
|---|---|---|
| Frontend | React 19 + TypeScript + Vite | Retain the existing stack. |
| Routing | `App.tsx` matches pathname and listens to `popstate`. | Centralize route and navigation logic; React Router remains an explicit dependency decision. |
| Authentication | `AuthProvider` + `authApi`; HttpOnly cookies, CSRF, refresh | Reuse the existing implementation; avoid rewriting authentication. |
| Admin UI | Audience, Campaign, Coupon, Lifecycle, and Analytics components exist. | Focus on layout, navigation, and page composition. |
| Member UI | Campaign landing and Inbox exist. | Add Storefront, Profile, and Coupon Wallet experiences. |
| Styling | One `styles.css` file | Introduce portal scopes and design tokens. |
| UI library | `package.json` does not list Ant Design, MUI, or Tailwind. | Do not assume a component library is installed. |

## 2. Existing Admin API Capabilities

- Authentication: `/api/v1/auth/{csrf,login,refresh,logout,me}`
- Audience: `/api/v1/admin/audience-segments` (GET/POST), `/{segmentId}` (GET/PUT), `/preview` (POST)
- Campaign: `/api/v1/admin/campaigns` (GET/POST), `/{campaignId}` (GET/PUT), `/{campaignId}/audience-preview` (POST)
- Coupon: `/api/v1/admin/campaigns/{campaignId}/coupons` (GET/POST), `/{couponId}` (PUT)
- Message: `/api/v1/admin/campaigns/{campaignId}/message` (GET/PUT)
- Lifecycle: `/{campaignId}/publish` and `/{campaignId}/pause` (POST)
- Delivery: `/{campaignId}/delivery-status` (GET), `/{campaignId}/delivery/retry` (POST)
- Analytics: `/api/v1/admin/campaigns/{campaignId}/analytics` (GET)

All Admin routes require the ADMIN role. Sources are the presentation controllers in the ZIP and `docs/api/API_SPECIFICATION.md`.

## 3. Main Findings

- The existing API and feature modules are sufficient for the current Admin workflows; the main gap is presentation and navigation consistency.
- Member-facing campaign landing and inbox behavior should be preserved while adding a Storefront shell, read-only profile summary, and claimed-coupon wallet.
- The homepage must not imply that a public campaign discovery API exists when none is available.
- Admin and Member must use separate layout shells and role-aware route guards.
- API response DTOs, authentication semantics, and backend domain behavior must remain unchanged during UI refactoring.
