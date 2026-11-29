# Database Contract — Member Registration & Management

Implemented with Flyway V3. Existing Flyway migrations V1/V2 remain immutable.

## 1. Existing tables reused

- `users`: email, password hash, role, status, created/updated timestamps, and the V3 `token_version`.
- `members`: one-to-one profile, display name, registration timestamp, membership tier, and optional audience attributes.
- `refresh_token_sessions`: used for revocation after password reset or account disable.

Registration writes `users` and `members` in one transaction. The server assigns role `MEMBER` and status `ACTIVE`; profile defaults are tier `STANDARD`, zero order count, zero spending, and null optional profile fields.

## 2. Password reset table (implemented)

`password_reset_tokens` is created by V3.

| Column | Type | Constraint / meaning |
|---|---|---|
| `id` | UUID | Primary key |
| `user_id` | UUID | NOT NULL FK to `users.id` |
| `token_hash` | VARCHAR(64) | NOT NULL UNIQUE; SHA-256 hash only |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `expires_at` | TIMESTAMPTZ | NOT NULL |
| `consumed_at` | TIMESTAMPTZ | Nullable; set after successful use |
| `revoked_at` | TIMESTAMPTZ | Nullable; set when invalidated |

Indexes: `(user_id, created_at DESC)` and `(expires_at)`. A new reset request revokes prior unconsumed tokens for the user. The raw reset token is never persisted.

## 3. Email uniqueness (implemented)

V3 adds a unique expression index on `lower(btrim(email))`, and registration stores trimmed lowercase email values. The index is authoritative under concurrent registration. V3 checks for existing normalized duplicates and aborts with a clear migration exception rather than silently merging accounts or changing IDs. Existing V1/V2 migrations are unchanged.

## 4. Account status and token version (implemented)

Use `users.status` (`ACTIVE`, `DISABLED`); no separate member status column is added. `users.token_version` increments on password reset and member status changes. Disabling a MEMBER also revokes that user's refresh sessions. Access-token authentication checks current account status and token version. Re-enabling a member does not restore previously revoked sessions.

## 5. Migration notes

- V3 adds `users.token_version`, the normalized-email unique expression index, and `password_reset_tokens`.
- Do not edit V1/V2 or delete seeded users/members.
- Registration creation is transactional and relies on the database unique index for race-safe normalized email uniqueness.
- Expired reset-token cleanup/retention is not automated by the current implementation and should be defined before production scale.
