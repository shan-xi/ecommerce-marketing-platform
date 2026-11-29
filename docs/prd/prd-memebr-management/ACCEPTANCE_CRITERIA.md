# Acceptance Criteria — Member Registration & Management

Status: **Owner-approved and implementation delivered; technical acceptance remains partially verified**. The frontend static suite passes 57/57. End-to-end, backend runtime, typecheck/build, browser QA and Gmail delivery evidence remain pending.

## Registration
- [ ] Guest can reach register from storefront and member login.
- [ ] Required fields, format, length and password policy are validated on client and server.
- [ ] Valid registration creates one ACTIVE MEMBER identity and one profile in one transaction.
- [ ] Profile defaults tier STANDARD, counters 0; optional fields null.
- [ ] Duplicate email (including case variant) rejected safely; concurrent requests cannot create duplicates.
- [ ] Client cannot set ADMIN role/status or user/member IDs.
- [ ] Registration success can proceed to existing member login.
- [ ] Existing seeded ADMIN and MEMBER login still works.

## Forgot/reset password
- [ ] Forgot-password response does not reveal whether account exists.
- [ ] Reset email link uses configured public origin and expires at configured time.
- [ ] Token stored hashed, single use, expiry enforced; invalid/reused token rejected.
- [ ] Reset succeeds with policy-compliant password; old password no longer works.
- [ ] Refresh sessions revoked; sign-in required after reset.
- [ ] Rate limiting and CSRF are enforced as designed.
- [ ] SMTP failure is handled without exposing account existence or secrets.
- [ ] Gmail SMTP delivery is manually verified in a test environment.

## Admin member management
- [ ] ADMIN can list members with pagination and search email/name.
- [ ] Status filter works and default sorting is newest registered.
- [ ] Detail shows only approved non-sensitive fields.
- [ ] ADMIN can disable/enable MEMBER with confirmation.
- [ ] Disabled member cannot login, refresh, or access protected API; sessions invalidated.
- [ ] Admin endpoints reject MEMBER/anonymous.
- [ ] APIs cannot modify ADMIN accounts or change member role.

## Compatibility & quality
- [ ] Existing profile/messages/coupons/claim/campaign audience/analytics behavior unaffected.
- [ ] Newly registered member appears in audience evaluation according to default attributes.
- [x] `node --test scripts/*.test.mjs` passes (57/57 static frontend tests).
- [ ] `npm run typecheck` and `npm run build` pass.
- [ ] Backend tests pass.
- [ ] Responsive, keyboard, focus and error-state QA recorded.
- [ ] No secrets or real credentials included in source, docs, test fixtures, or delivery ZIP.
