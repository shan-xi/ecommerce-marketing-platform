# Security Design

**Status:** Current security contract — implemented authentication/member controls plus PRD-5 rate-limit and password-reset refinements. PRD-5 automated test gate passed and the initiative closed on 2026-11-30; see its [implementation report](../prd/prd-5-security-reliability-refinement/IMPLEMENTATION_REPORT.md) for evidence and verification boundaries.

## 1. Security objectives

- Separate administrator and member privileges.
- Prevent cross-member access to inboxes, claims, and profile data.
- Protect browser authentication against token theft and CSRF.
- Keep coupon eligibility and inventory decisions server-side.
- Avoid leaking credentials, tokens, or sensitive member data in logs.

## 2. Authentication model

Use Spring Security with:

- Short-lived JWT access token.
- Refresh token with rotation and server-side revocation state.
- Access and refresh tokens transported using `HttpOnly` cookies; never store tokens in `localStorage` or
  `sessionStorage`.
- `HttpOnly=true` for both access and refresh cookies; JavaScript must never read either token.
- `SameSite=Lax` is the MVP default. Use `SameSite=None; Secure` only if a genuinely cross-site deployment requires it
  and the CORS/CSRF configuration is explicitly reviewed.
- `Secure=true` in HTTPS environments; only the local development profile may disable it for plain HTTP localhost.
- Host-only cookies by default (omit `Domain`). Access cookie path is `/api/v1`; refresh cookie path is `/api/v1/auth`,
  covering both `/refresh` and `/logout`.
- Logout must remain possible when the access token is expired; the refresh cookie is optional for cookie clearing and
  used for family revocation when present.

The API specification assumes cookie transport. It does not require the browser to manually attach an
`Authorization: Bearer` header.

## 3. Token lifecycle

1. Login validates credentials and issues an access token and refresh token.
2. Backend stores only a SHA-256 hash of the complete serialized refresh JWT with user ID, token family ID, expiry,
   creation time, and rotation/revocation metadata; never store the raw refresh JWT.
3. Refresh endpoint validates the refresh token, revokes/consumes the presented token, issues a new access token and
   refresh token, and stores the new refresh-token hash.
4. Every refresh-token row represents one token generation. A stable `token_family_id` groups all generations created by
   one login session. Refresh atomically consumes the presented row (`consumed_at IS NULL`, `revoked_at IS NULL`, and
   not expired), inserts the next token row with the same family/user, and links it using `replaced_by_token_id` in one
   database transaction. A concurrent refresh can consume the row only once. The frontend API client must use a
   single-flight refresh operation so parallel expired-access requests share one refresh request rather than racing the
   same refresh cookie.
5. Reuse of a consumed or revoked token is rejected and revokes all still-active rows in that token family. An unknown
   token is rejected without disclosing whether a user/session exists.
6. Logout revokes all active tokens in the presented token family and clears access/refresh cookies. It relies on the
   refresh cookie, not a valid access token, so logout remains possible after access-token expiry.
7. MVP configuration defaults are access token TTL `15 minutes` and refresh token TTL `7 days`. Both are
   environment-configurable (`ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL`) and must be documented in deployment
   configuration; do not hard-code them in business logic.

JWT claims should be minimal: subject/user ID, role (s), issued-at, expiry, token ID, and issuer/audience as
appropriate. Do not place member profile, coupon, or sensitive audience attributes in tokens.

## 4. CSRF protection

Because cookies are automatically attached by browsers, CSRF protection is mandatory for state-changing requests.

- Enable Spring Security CSRF protection for cookie-authenticated browser routes.
- Use a documented token pattern, such as a CSRF cookie readable by the frontend and a matching custom request header
  (for example `X-CSRF-TOKEN`). The CSRF cookie itself must not be treated as an authentication credential.
- Require the CSRF token for all state-changing browser endpoints, including login, refresh, logout, and all
  POST/PUT/PATCH/DELETE operations. The API contract requires `X-CSRF-TOKEN` for these requests.
- Validate `Origin`/`Referer` as defense in depth where feasible.
- Allow only the configured frontend origin (s) with credentials; never combine credentialed CORS with wildcard
  `Access-Control-Allow-Origin`.
- Configure CORS narrowly; do not use wildcard origins with credentialed requests.

## 5. Authorization matrix

| Capability                                                                  | `ADMIN` | `MEMBER` | Anonymous |
|-----------------------------------------------------------------------------|--------:|---------:|----------:|
| Manage campaigns, segments, coupons, messages                               |     Yes |       No |        No |
| Publish/pause campaign                                                      |     Yes |       No |        No |
| View campaign analytics                                                     |     Yes |       No |        No |
| Register a MEMBER account                                                   |      No |       No |       Yes |
| Request/complete own password reset                                         |      No |      Yes |       Yes |
| List/search/view MEMBER accounts                                            |     Yes |       No |        No |
| Enable/disable MEMBER accounts                                              |     Yes |       No |        No |
| View own member profile                                                     |      No |      Yes |        No |
| View own inbox                                                              |      No |      Yes |        No |
| Claim coupon                                                                |      No |      Yes |        No |
| View own claims                                                             |      No |      Yes |        No |
| View public campaign landing-page content and non-personal coupon summaries |     Yes |      Yes |       Yes |

Public campaign content must not expose member-specific claim status or audience information. Public coupon summaries
may show general availability but not a visitor's claim state. Coupon claiming always requires an authenticated member;
an anonymous visitor is redirected to sign in and then returned to the intended campaign page.

## 6. Identity and tenant isolation

- Derive `userId` and role from the authenticated principal.
- Resolve `memberId` from the authenticated user on the server.
- Never trust a client-supplied member ID for member operations.
- Every member-owned query must include the authenticated member ID in its predicate.
- Admin-only endpoints must enforce role checks at both route and application-use-case boundaries for sensitive
  operations.

## 7. Passwords and secrets

- Hash passwords with Argon2id or BCrypt using an appropriate work factor; never encrypt or store plaintext passwords.
- Use environment variables or a secret manager for signing keys and database credentials.
- Do not commit real `.env` files, private keys, or credentials.
- Use separate keys/secrets per environment and document rotation.
- Do not log passwords, access tokens, refresh tokens, cookie values, or full authentication headers.

## 8. Input and abuse controls

- Validate request DTOs server-side, including bounds, enum values, string lengths, date ranges, and supported audience
  fields/operators.
- Build audience predicates from an allowlist of member attributes and operators; never concatenate user-provided SQL
  identifiers or expressions.
- Enforce database-backed rate limits for login, registration, password-reset request, and password-reset confirmation; fail closed if storage is unavailable.
- Apply request size limits and pagination limits.
- Return generic authentication failure messages that do not reveal whether a username exists.

## 9. Security test requirements

- Admin endpoints reject member and anonymous principals.
- Member endpoints reject anonymous principals.
- Member A cannot retrieve Member B's inbox, claims, or profile by changing IDs.
- Forged client-supplied member IDs are ignored/rejected.
- Missing/invalid CSRF token rejects state-changing cookie-authenticated requests.
- Expired access token is rejected; valid refresh token renews session.
- Exactly one of two concurrent refresh attempts can consume a token generation.
- Reuse of a consumed/revoked token revokes the entire token family; subsequent family tokens fail.
- Logout revokes the presented token family and clears cookies even when the access token is expired.
- Sensitive values do not appear in logs.

## 10. PRD-5 rate limiting and password-reset delivery

- Enforce database-backed rate limits for login, registration, password-reset request, and password-reset confirmation.
- Login: 30 attempts per client IP and 10 per normalized account per 15-minute window.
- Registration: 10 per IP and 5 per normalized email per hour.
- Password-reset request: 5 per IP and 3 per normalized email per hour.
- Password-reset confirmation: 10 per IP and 5 per token hash per hour.
- Bucket identifiers are hashed; expiry cleanup runs periodically. Rate-limit storage failure is fail-closed (503).
- Throttled requests return HTTP 429 and `Retry-After`.
- Trust `X-Forwarded-For` only when the immediate remote peer matches configured `TRUSTED_PROXY_CIDRS`; parse from the trusted side. Proxies must sanitize/append the client address. Direct requests ignore forwarded headers.
- Password-reset requests enqueue durable jobs and return a generic response. Reset token material is AES-GCM encrypted in the database and cleared on terminal job status. Production must configure `PASSWORD_RESET_EMAIL_ENCRYPTION_KEY` with a high-entropy 32+ character value.
- Password-reset email is asynchronous with up to five total provider attempts. Before sending, the worker confirms that the token remains active. The same token is reused only for known transient failures where the provider has explicitly rejected the submission (for example, a connection failure before SMTP submission or a 4xx SMTP response). Known permanent failures become `FAILED`. Timeouts and other ambiguous outcomes become `UNKNOWN` and are never automatically retried. A `PROCESSING` job found during restart recovery also becomes `UNKNOWN`, because the provider may already have accepted it. The encrypted payload is cleared for `SENT`, `FAILED`, and `UNKNOWN` jobs.
- The password-reset outbox does not yet persist worker ownership leases/heartbeats. Its current recovery policy is conservative, but multi-scheduler production operation requires lease-based claim ownership and stale-claim recovery; rate-limit multi-instance coverage does not establish that capability.
- Marketing consent checkpoint and unsubscribe serialize on the preference row. Withdrawal committed before checkpoint blocks delivery; withdrawal after checkpoint is considered in-flight. Provider submission runs outside the lock.
- Rate-limit decisions emit `security.rate_limit.decisions` with only the fixed endpoint scope and outcome labels. Password-reset outbox metrics expose pending/processing depth, oldest pending age, and bounded outcome counters; raw IP, account, email, token, and message-body values are never metric labels.


## 11. Local Docker proxy boundary

- In the integrated Compose runtime, Nginx is the only host-published application entry point and forwards `/api/` requests to the Backend over the private Compose network. Backend and PostgreSQL are not host-published by default.
- Nginx forwards the original host, scheme, client address, cookies, and request headers. Spring's forwarded-header strategy is enabled for this Docker service; the Backend must remain private to the Compose network.
- `TRUSTED_PROXY_CIDRS` must match the Docker bridge subnet so the rate limiter trusts `X-Forwarded-For` only from the Nginx peer. Adjust the documented local default if the Docker daemon uses another address range.
- The Docker local profile sets cookie `Secure=false` only for plain-HTTP localhost testing. Do not reuse that profile for HTTPS/shared deployments; configure secure cookies and a trusted HTTPS origin there.
- The same-origin frontend uses `/api` and does not require credentialed cross-origin requests in Docker mode. Existing CSRF enforcement and cookie paths are unchanged.
