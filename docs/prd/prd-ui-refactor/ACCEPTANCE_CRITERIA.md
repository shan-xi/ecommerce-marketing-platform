# Acceptance Criteria — UI Refactor

## A. Authentication and Routing

| ID | Scenario | Expected Result |
|---|---|---|
| AUTH-01 | Anonymous visitor opens `/admin` | Redirect to `/admin/login` and preserve a safe `returnTo`. |
| AUTH-02 | ADMIN signs in through `/admin/login` | Navigate to `/admin`. |
| AUTH-03 | MEMBER submits valid credentials on `/admin/login` | Show a role-mismatch message; do not enter Admin. |
| AUTH-04 | Anonymous visitor opens `/member/messages` | Redirect to `/member/login?returnTo=...`. |
| AUTH-05 | MEMBER signs in through `/member/login` | Return to a valid `returnTo`; otherwise remain on Storefront `/`. |
| AUTH-05A | Signed-in MEMBER opens `/` | Remain on Storefront; do not force navigation to `/member`. |
| AUTH-05B | Storefront member selects the brand/home link | Navigate to `/` regardless of sign-in state. |
| AUTH-06 | ADMIN submits valid credentials on `/member/login` | Show a role-mismatch message; do not enter Member pages. |
| AUTH-07 | Page is refreshed while signed in | `/auth/me` restores the correct role and session. |
| AUTH-08 | Access token expires | Use the existing refresh flow and retry the original request once after success. |
| AUTH-09 | Logout API succeeds | Clear user state and return to the public portal entry. |
| AUTH-10 | Logout API fails | Do not claim logout succeeded; retain authenticated state and show an error. |
| AUTH-11 | `returnTo` contains an external URL, `//host`, or disallowed path | Ignore it and navigate to the default page. |
| AUTH-12 | MEMBER directly calls an Admin API | Backend returns 403 and the UI displays an authorization error. |

## B. Admin Portal

| ID | Scenario | Expected Result |
|---|---|---|
| ADM-01 | Admin login page | No Admin sidebar or Admin topbar. |
| ADM-02 | Signed-in Admin opens `/admin` | Display sidebar, topbar, and user menu. |
| ADM-03 | Topbar identity | Display `ADMIN` and the API-provided `userId`; do not invent a name. |
| ADM-04 | Select Audience in sidebar | Display Audience Segments. |
| ADM-05 | Audience CRUD and Preview | Use existing APIs and show accurate success/failure states. |
| ADM-06 | Campaign list and workspace | Support existing campaign create, edit, audience, coupon, message, lifecycle, and delivery operations. |
| ADM-07 | Member Management | List, search, inspect, enable, and disable MEMBER accounts only. |
| ADM-08 | Analytics | Open the campaign analytics route and render API-backed metrics. |
| ADM-09 | Logout | Call the server logout API and return to the Admin public entry. |

## C. Member Storefront

| ID | Scenario | Expected Result |
|---|---|---|
| MEM-01 | Open `/` | Display the independent Member Storefront without Admin navigation. |
| MEM-02 | Open `/member/login` | Accept MEMBER only; reject ADMIN role mismatch. |
| MEM-03 | MEMBER signs in and refreshes | Logout remains available and `/auth/me` restores the session. |
| MEM-04 | Open `/member/profile` | Display actual API profile data as read-only information. |
| MEM-05 | Open `/member/messages` | Display delivered messages; preserve IMPRESSION and CLICK tracking. |
| MEM-06 | Open `/member/coupons` | Display successfully claimed coupons only. |
| MEM-07 | Open a public campaign page anonymously | Allow viewing; require MEMBER sign-in before claiming. Sign-in returns to the campaign but does not claim automatically. |
| MEM-08 | Claim coupon | Correctly display success, failure, already-claimed, ineligible, and sold-out states. |
| MEM-09 | Member navigation | Provide clear Storefront, messages, coupons, profile, and logout links. |

## D. Responsive, Accessibility, and Quality

- Desktop: Admin sidebar and topbar are visible; data tables are prioritized.
- Tablet: Sidebar becomes a drawer; tables can scroll horizontally.
- Mobile: Member experience remains complete; Admin core browsing and forms remain usable.
- Interactive targets should be at least 44×44 CSS pixels where practical.
- Use semantic landmarks, correct heading hierarchy, and associated labels/inputs.
- Drawers and modals support keyboard interaction, Escape to close, and focus management.
- Do not communicate status by color alone. Errors use `role="alert"`; loading states use `aria-live`.
- Tables have column headers and icon-only controls have accessible names.
- Contrast targets WCAG 2.1 AA.
- Run `npm run typecheck`, `npm run build`, and `npm test`; manually verify primary desktop/mobile flows.
- Do not regress API contracts, security cookies, CSRF, or claim idempotency. Do not add unapproved APIs or fabricated data.
