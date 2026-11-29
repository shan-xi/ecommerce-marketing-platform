# ADR-MEMBER-001 — Self-service Member Registration & Password Reset

**Status:** Accepted by owner and implemented  
**Date:** 2026-11-29

## Context

Member identities are currently seeded. Product requests self-service email registration from Storefront, a simple forgot-password flow, and Admin-side member account management. Existing authentication uses Spring Security, JWT access/refresh cookies, CSRF, BCrypt, and PostgreSQL.

## Accepted decisions

1. Registration is public but creates only role `MEMBER`; ADMIN provisioning remains unchanged.
2. Registration fields are display name, email, password and client-side confirmation.
3. Create identity and profile atomically; profile defaults to STANDARD membership and zero order metrics.
4. No registration email verification in the approved MVP; retain the documented ownership-risk caveat.
5. Password reset uses one-time hashed tokens, 30-minute default expiry, email SMTP, generic request response, throttling and refresh-session revocation.
6. Gmail SMTP is the initial provider, configured only through environment variables using App Password.
7. Admin management is list/search/filter/detail and enable/disable only; no deletion, role change, email edit or password setting.
8. Disable revokes refresh sessions and blocks authentication; immediate access-token invalidation requires server-side status enforcement.

## Consequences

- Low-friction onboarding, but unverified email ownership remains a risk.
- SMTP setup and Gmail account prerequisites become deployment concerns.
- Auth code must consistently enforce status across login, refresh and authenticated request handling.
- New member profiles must have documented defaults for audience evaluation.

## Alternatives considered

- Require email verification: safer ownership proof but adds activation state and another email flow; deferred for simplification.
- Admin creates accounts: does not meet self-registration goal.
- Auto-login after registration: deferred to preserve existing authentication flow and keep registration outcome explicit.
