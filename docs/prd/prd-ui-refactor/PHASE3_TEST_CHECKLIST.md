# UI Refactor Phase 3 — Member Storefront QA Checklist

**Status:** PLANNING / NOT YET IN IMPLEMENTATION  
**Baseline:** Phase 2 approved ZIP; checklist applies after Phase 3 implementation is authorized.

## 3A — Member shell, Home and navigation

- [ ] Guest Home displays Member Storefront identity and member login CTA.
- [ ] Authenticated MEMBER sees welcome state and shortcuts.
- [ ] ADMIN does not see member-only personal data or claim controls.
- [ ] Header links route correctly; active/current page treatment is clear.
- [ ] Logout handles success and failure correctly; no false logged-out state.
- [ ] Footer Admin entry remains low-prominence and navigates to Admin login.
- [ ] No fake/public campaign discovery list.

## 3B — Overview and Profile

- [ ] Member Overview shortcuts work and display no invented profile/KPI values.
- [ ] Profile fields match API response; page remains read-only.
- [ ] Null/empty values render gracefully.
- [ ] Date and number formatting are understandable.
- [ ] Sensitive fields are not promoted to Home and follow the approved presentation decision.
- [ ] Loading/error/retry states are usable.

## 3C — Inbox

- [ ] Inbox displays API-delivered messages, campaign/title/body and delivery time.
- [ ] Empty, loading and API error states are distinct.
- [ ] IMPRESSION fires only under the existing visibility condition and is not accidentally duplicated.
- [ ] CLICK is sent before campaign navigation; double-click is guarded.
- [ ] Tracking API failure still allows navigation and does not falsely block the member.
- [ ] No read/unread or mark-as-read feature is introduced.

## 3D — Coupon Wallet

- [ ] Coupon name/campaign/discount/description/claimed date/validity match API values.
- [ ] Minimum order amount and dates are formatted consistently.
- [ ] Empty state links to existing messages route.
- [ ] API loading/error states work.
- [ ] Expired/not-started messaging is only based on supported data.
- [ ] No redeem/checkout/order/payment CTA is introduced.

## 3E — Campaign Landing Page

- [ ] Campaign load, not-found, error and retry states work.
- [ ] Campaign status, eligibility, coupon availability and unavailable reason match server response.
- [ ] Guest claim attempt routes to login with safe returnTo.
- [ ] Login returns to the campaign; does not automatically claim.
- [ ] MEMBER claim action uses existing idempotency key and prevents duplicate pending submissions.
- [ ] Success state and refresh reflect API state.
- [ ] Failure/retry does not create duplicate claims; server error is visible.
- [ ] ADMIN sees role warning and cannot claim.
- [ ] Paused/closed/expired/not-started states do not offer invalid claim action.
- [ ] Landing-page view and existing event tracking remain intact.

## 3F — Quality

- [ ] Desktop 1440px, tablet 768px, mobile 375px; no page-level horizontal overflow.
- [ ] Keyboard tab order and focus visibility.
- [ ] Form/control labels and live status announcements.
- [ ] Empty/loading/error/success states not color-only.
- [ ] Refresh/direct-link behavior and auth guard.
- [ ] Browser console/network errors reviewed.
- [ ] `npm test`, `npm run typecheck`, `npm run build` results captured.
- [ ] Manual/live API evidence captured; exceptions listed.

## Acceptance result

Use **PASS**, **FAIL**, or **NOT TESTED** per case. Overall approval requires owner/user acceptance after testing; it is not implied by a successful build or test suite.
