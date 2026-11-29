# Open Design Questions

The product owner must confirm these items before implementation begins. Suggested defaults are not considered approved unless explicitly marked as approved.

| ID | Question | Default / Decision | Impact |
|---|---|---|---|
| Q-01 | Add Ant Design? | **Approved:** CSS tokens and custom shared components; no UI library. | Dependencies, bundle size, form/table components |
| Q-02 | Are official brand assets available? | Use a neutral placeholder; do not invent an official identity. | Member header, Admin sidebar |
| Q-03 | What should the Admin user menu display? | The current API exposes only `userId` and `role`; display those values. | Topbar identity |
| Q-04 | Should the Member homepage feature selected campaigns? | Without a public campaign-list API, require a fixed campaign UUID from the owner or do not show fake campaigns. | Homepage content |
| Q-05 | Which fields belong on Member coupon cards? | Follow the actual response DTO from `GET /member/coupons`. | Coupon wallet |
| Q-06 | Where should a Member land after sign-in? | Storefront `/`; a safe `returnTo` from a campaign or protected member page takes priority. Member Center remains an optional entry. Resolved 2026-11-29. | Routing |
| Q-07 | Introduce React Router? | **Approved:** Keep the lightweight router and centralize route table, navigation, history, and guards. | Dependencies, route guards |
| Q-08 | Tabs or separate pages for the Admin Campaign workspace? | Tabs: Overview / Audience / Coupons / Message & Delivery; Analytics uses a separate route. | Campaign information architecture |
| Q-09 | Show demo credentials or prefilled account values on login? | Do not prefill Admin email/password in production UI. Permit only in an explicitly enabled local development mode. | Credential safety |

## Known Capability Gaps Not Solvable by the Frontend Alone

- Public campaign discovery requires a public campaign discovery API or a static campaign ID supplied by the owner.
- Admin dashboard aggregate metrics require a dedicated API; do not fabricate metrics.
- Message read/unread state requires a read-state field and mark-read API.
- Profile updates require an update API and field-validation specification.
- Coupon redemption and checkout are outside the capabilities of the current platform APIs.
