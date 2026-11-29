CREATE TABLE security_rate_limit_buckets (
    bucket_key CHAR(64) PRIMARY KEY,
    window_start BIGINT NOT NULL,
    count INTEGER NOT NULL CHECK (count > 0),
    expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_security_rate_limit_expiry ON security_rate_limit_buckets(expires_at);

CREATE TABLE password_reset_email_jobs (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_ciphertext TEXT NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('PENDING','PROCESSING','SENT','FAILED')),
    attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    next_attempt_at TIMESTAMPTZ,
    last_error_type VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    completed_at TIMESTAMPTZ
);
CREATE INDEX idx_password_reset_email_jobs_pending ON password_reset_email_jobs(status,next_attempt_at,created_at);

ALTER TABLE campaign_email_deliveries ADD COLUMN consent_checkpoint_at TIMESTAMPTZ;
CREATE INDEX idx_campaign_email_consent_checkpoint ON campaign_email_deliveries(consent_checkpoint_at) WHERE consent_checkpoint_at IS NOT NULL;

-- The consent checkpoint serializes with preference withdrawal.
