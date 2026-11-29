-- Member self-registration and password reset. Existing identities are preserved.
ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM users GROUP BY lower(btrim(email)) HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Cannot enforce normalized email uniqueness: existing case/whitespace-equivalent user emails require manual review';
    END IF;
END $$;

CREATE UNIQUE INDEX uq_users_email_normalized ON users (lower(btrim(email)));
CREATE TABLE password_reset_tokens (
 id UUID PRIMARY KEY,
 user_id UUID NOT NULL REFERENCES users(id),
 token_hash VARCHAR(64) NOT NULL UNIQUE,
 created_at TIMESTAMPTZ NOT NULL,
 expires_at TIMESTAMPTZ NOT NULL,
 consumed_at TIMESTAMPTZ,
 revoked_at TIMESTAMPTZ
);
CREATE INDEX idx_password_reset_user_created ON password_reset_tokens(user_id, created_at DESC);
CREATE INDEX idx_password_reset_expires ON password_reset_tokens(expires_at);
