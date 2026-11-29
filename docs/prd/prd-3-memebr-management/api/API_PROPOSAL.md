# API Contract — Member Registration & Management

Implemented contract; aligned with `docs/api/openapi.yaml` and `docs/api/API_SPECIFICATION.md`.

## Public registration

`POST /api/v1/auth/register` (anonymous + CSRF)

Request:
```json
{
  "displayName": "Jane Doe",
  "email": "jane@example.com",
  "password": "ExamplePassword123"
}
```

Response: `201 Created`
```json
{
  "data": {
    "userId": "uuid",
    "memberId": "uuid",
    "email": "jane@example.com",
    "displayName": "Jane Doe",
    "role": "MEMBER",
    "status": "ACTIVE"
  }
}
```
No authentication cookies are issued by the implemented registration endpoint. Duplicate email returns `409 EMAIL_ALREADY_REGISTERED`; validation errors use existing error envelope.

## Password reset request

`POST /api/v1/auth/password-reset/request` (anonymous + CSRF)

Request:
```json
{ "email": "jane@example.com" }
```
Response: generic `202 Accepted` with same user-facing message regardless of account existence/status.

## Password reset completion

`POST /api/v1/auth/password-reset/confirm` (anonymous + CSRF)

Request:
```json
{ "token": "opaque-reset-token", "newPassword": "NewExample123" }
```
Response: `204 No Content` on success. Invalid, expired or consumed token uses stable generic error; never disclose token ownership.

## Admin member list

`GET /api/v1/admin/members?page=0&size=20&query=<email-or-name>&status=ACTIVE|DISABLED`

ADMIN only. Standard paginated envelope. Implemented list DTO fields: `memberId`, `userId`, `email`, `displayName`, `status`, `registeredAt`, `lastLoginAt`, `membershipTier`.

## Admin member detail

`GET /api/v1/admin/members/{memberId}`

ADMIN only. Safe profile DTO, returns `birthDate`, `gender`, `orderCount`, `totalSpending`, and `lastOrderAt` in addition to the common identity/profile fields. No password hash/token/session data.

## Status mutation

`PATCH /api/v1/admin/members/{memberId}/status`

Request:
```json
{ "status": "DISABLED" }
```
Only `ACTIVE`/`DISABLED` accepted; MEMBER target only. `ADMIN` status/role must not be mutable through this API. Disable revokes refresh sessions. Re-enable does not restore sessions.

## Error codes

- `EMAIL_ALREADY_REGISTERED` — 409
- `REGISTRATION_VALIDATION_FAILED` — 400 (or existing validation envelope)
- `PASSWORD_RESET_INVALID` — generic invalid/expired/used token
- `RATE_LIMITED` — 429 (registration and password-reset throttles)
- `MEMBER_NOT_FOUND` — 404
- `MEMBER_STATUS_INVALID` — 400

Use existing standard response/error envelope and CSRF contract. The paths are included in the current OpenAPI contract.
