# Product Requirements Document — Member Registration & Management

**Document status:** Owner-approved; implementation delivered. Environment-dependent acceptance verification remains open; see `development/IMPLEMENTATION_REPORT.md`.  
**Version:** 0.1.0  
**Created:** 2026-11-29  
**Basis:** `ecommerce-marketing-platform-v0.1.0-prd-memebr.zip` (MVP v1.5.0, UI Refactor 0.6.0)  
**Document language:** English. API names, code identifiers, and enum values remain unchanged.

## 1. Executive Summary

Member accounts and profiles were previously created through Flyway seed migrations, so visitors could not register independently. This initiative allows visitors to register from the Storefront using an email address and password, become a `MEMBER`, and lets `ADMIN` users manage member account status from the existing Admin Portal.

The scope is intentionally limited. It does not add social sign-in, phone verification, third-party membership integrations, member tier or order data entry, complex approval workflows, or Admin account management. Password recovery uses SMTP email. The initial deployment target is Gmail SMTP configured through `.env` variables.

## 2. Product Goals

1. Visitors can open registration from the homepage and sign in as a member after registration.
2. Newly registered accounts always receive the `MEMBER` role. The frontend and public API cannot choose a role.
3. Members can reset their own passwords through the forgot-password workflow without Admin intervention.
4. Admins can search, inspect, enable, and disable member accounts.
5. Existing member sign-in, profile, inbox, coupon wallet, campaign audience, coupon claim, and analytics behavior remains compatible.
6. Admin sign-in, existing Admin seed accounts, and their provisioning process remain unchanged.

## 3. Users and Roles

| User | Tasks | Permissions |
|---|---|---|
| Guest | Browse the Storefront, register, request password reset | Public registration and password-reset flows; no access to member or Admin data |
| MEMBER | Sign in, use existing member features, change password | Access only their own data and existing member APIs |
| ADMIN | Manage member accounts | Search and inspect `MEMBER` accounts and enable/disable them; this feature cannot manage `ADMIN` accounts |

## 4. Functional Requirements

### 4.1 Registration and Password Recovery

- Add a clearly visible **Register** entry on the Storefront homepage. Guests can also reach registration from the header or Member Login page.
- Provide `/member/register`.
- Registration fields: Display Name, Email, Password, and Confirm Password. Other member profile fields use system defaults or `NULL`.
- Validate email format, field lengths, password policy, password confirmation, and email uniqueness.
- On success, show a clear confirmation and direct the user to Member Login. The MVP does not automatically sign the new member in, avoiding coupling with the existing authentication flow.
- Add a **Forgot password?** link to the login page.
- Provide a password-reset request page and reset page using a one-time token, expiration, and SMTP email.
- Configure Gmail SMTP through environment variables. Credentials must never be committed to the repository.

### 4.2 Admin Member Management

- Add an Admin Member Management route and page.
- Provide a paginated list, email/name search, status filter, member details, and enable/disable actions.
- A disabled member cannot start a new login or refresh a session. Existing sessions must be revoked or rejected immediately during authorization, with consistent behavior.
- Newly registered members must be usable by existing audience rules. Initial tier is `STANDARD`; `orderCount` and `totalSpending` are zero.

## 5. Out of Scope

- Admin registration, Admin CRUD, or changes to the Admin sign-in flow.
- Email verification or double opt-in. Registration verification email is not required in this MVP and remains a future security/operations consideration.
- Social sign-in, OAuth, SSO, phone registration, or OTP.
- Member profile editing, birthday/gender collection, or order/spending data updates.
- Admin-set member passwords, plaintext password viewing, or arbitrary member email changes.
- Hard deletion of members. Disabling is the primary reversible account-management action.
- Membership tier rules, orders, shopping cart, or checkout.
- Multi-provider email UI or an SMTP administration console.

## 6. Key User Flows

### Registration

1. A guest opens the Storefront.
2. The guest selects **Register** and visits `/member/register`.
3. The guest submits a display name, email, and password confirmation.
4. The backend creates a `MEMBER` user and member profile with safe defaults.
5. The page confirms registration and links to Member Login.

### Password Reset

1. The member selects **Forgot password?** on Member Login.
2. The member submits their registered email address.
3. The backend returns a non-enumerating response and, for an eligible account, sends a one-time reset link.
4. The member opens the link and submits a compliant new password.
5. The token is consumed and relevant refresh sessions are revoked.

### Admin Member Management

1. An Admin opens **Member Management** from Admin navigation.
2. The Admin searches or filters the member list.
3. The Admin opens a member record or changes its status.
4. Disabling a member revokes refresh sessions and prevents subsequent authentication.

## 7. Security and Operational Requirements

- Hash passwords using the existing password encoder; never store or log plaintext passwords.
- Generate cryptographically secure, single-use reset tokens and store only token hashes.
- Enforce token expiry and one-time consumption atomically.
- Avoid account enumeration in password-reset responses.
- Apply rate limits to reset requests and confirmations.
- Keep SMTP credentials in environment variables and out of source control.
- Restrict member-management APIs to `ADMIN`; members may access only their own profile and reset flow.
- Preserve CSRF, HttpOnly cookie, refresh-session, and existing authentication semantics.

## 8. Acceptance Criteria

- A guest can register and the created account has role `MEMBER` and tier `STANDARD`.
- Duplicate email registration is rejected without creating duplicate users or profiles.
- A member can request and complete a valid password reset; expired, consumed, or invalid tokens are rejected.
- Password-reset responses do not disclose whether an email exists.
- Admin can search, filter, inspect, enable, and disable member accounts.
- A disabled member cannot sign in or refresh an existing session.
- New members appear in existing audience previews when the selected rules include their profile values.
- Existing Admin and Member authentication, campaign, coupon, and analytics workflows continue to work.
