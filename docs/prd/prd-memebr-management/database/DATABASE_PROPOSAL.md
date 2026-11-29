# Database Proposal — Member Management

Implemented with Flyway V3. Existing Flyway migrations V1/V2 remain immutable.

## 1. Existing tables reused

- `users`: email, password_hash, role, status, created_at, updated_at.
- `members`: one-to-one identity profile, display_name, registered_at, membership_tier and optional attributes.
- `refresh_token_sessions`: used for revocation when password is reset or account disabled.

Registration writes `users` and `members` transactionally. Defaults: MEMBER/ACTIVE, STANDARD tier, zero counters, optional profile fields null.

## 2. Password reset table proposal

`password_reset_tokens`

| Column | Type | Constraint / meaning |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | NOT NULL FK users.id |
| token_hash | VARCHAR(255) | NOT NULL UNIQUE; hash only |
| created_at | TIMESTAMPTZ | NOT NULL |
| expires_at | TIMESTAMPTZ | NOT NULL |
| consumed_at | TIMESTAMPTZ | NULL until consumed |
| revoked_at | TIMESTAMPTZ | NULL unless invalidated |

Indexes: `(user_id, created_at DESC)` and `expires_at`; cleanup policy for expired records to be defined. A new token request revokes previous active tokens for the same user.

## 3. Email uniqueness

Current `users.email` has a unique constraint but is case-sensitive under ordinary PostgreSQL text semantics. Proposed application normalization to lowercase/trim. Before introducing a normalized unique index, inspect existing data for case-fold duplicates. Migration strategy should be non-destructive; do not silently merge accounts or change IDs.

## 4. Status

Use existing `users.status` (`ACTIVE`, `DISABLED` semantics). Avoid adding a separate member status field unless an approved domain distinction is required. Member-management operations must be role constrained.

## 5. Migration notes

- Add only new migration(s), never edit V1/V2.
- Do not delete seeded users/members.
- Ensure foreign keys and transactionality.
- Verify reset token cleanup and indexes under realistic volume.
- Update living `docs/database/DATABASE_DESIGN.md` and `ERD.md` only after contract acceptance/implementation.
