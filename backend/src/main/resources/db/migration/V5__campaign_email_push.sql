-- PRD-4 Campaign Email Push. Keep marketing consent separate from transactional email.
CREATE TABLE campaign_email_settings (
    id UUID PRIMARY KEY,
    campaign_id UUID NOT NULL UNIQUE REFERENCES campaigns(id),
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    updated_by_user_id UUID NOT NULL REFERENCES users(id),
    subject VARCHAR(160) NOT NULL DEFAULT '',
    preheader VARCHAR(200),
    headline VARCHAR(200) NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    cta_label VARCHAR(80),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE member_marketing_email_preferences (
    member_id UUID PRIMARY KEY REFERENCES members(id),
    subscribed BOOLEAN NOT NULL DEFAULT FALSE,
    policy_version VARCHAR(80),
    captured_at TIMESTAMPTZ,
    capture_source VARCHAR(120),
    withdrawn_at TIMESTAMPTZ,
    withdrawal_source VARCHAR(120),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE member_marketing_email_consent_events (
    id UUID PRIMARY KEY,
    member_id UUID NOT NULL REFERENCES members(id),
    channel VARCHAR(30) NOT NULL CHECK (channel='EMAIL'),
    purpose VARCHAR(40) NOT NULL CHECK (purpose='MARKETING'),
    action VARCHAR(20) NOT NULL CHECK (action IN ('OPT_IN','WITHDRAW','UNSUBSCRIBE')),
    policy_version VARCHAR(80),
    source VARCHAR(120) NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_marketing_consent_member_time ON member_marketing_email_consent_events(member_id, occurred_at DESC);

CREATE TABLE campaign_email_jobs (
    id UUID PRIMARY KEY,
    campaign_id UUID NOT NULL UNIQUE REFERENCES campaigns(id),
    status VARCHAR(30) NOT NULL CHECK (status IN ('PENDING','PROCESSING','COMPLETED','COMPLETED_WITH_ERRORS')),
    audience_count INTEGER NOT NULL DEFAULT 0 CHECK (audience_count >= 0),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    last_progress_at TIMESTAMPTZ,
    last_error VARCHAR(500)
);
CREATE TABLE campaign_email_deliveries (
    id UUID PRIMARY KEY,
    campaign_id UUID NOT NULL REFERENCES campaigns(id),
    member_id UUID NOT NULL REFERENCES members(id),
    status VARCHAR(20) NOT NULL CHECK (status IN ('PENDING','PROCESSING','ACCEPTED','SKIPPED','FAILED','UNKNOWN')),
    skip_reason VARCHAR(80),
    attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count BETWEEN 0 AND 5),
    retryable BOOLEAN NOT NULL DEFAULT FALSE,
    eligible BOOLEAN NOT NULL DEFAULT FALSE,
    next_attempt_at TIMESTAMPTZ,
    provider_accepted_at TIMESTAMPTZ,
    provider_message_id VARCHAR(255),
    sanitized_error VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_campaign_email_delivery UNIQUE(campaign_id,member_id),
    CONSTRAINT fk_campaign_email_delivery_snapshot FOREIGN KEY(campaign_id,member_id)
      REFERENCES campaign_audience_members(campaign_id,member_id)
);
CREATE INDEX idx_campaign_email_delivery_work ON campaign_email_deliveries(status,next_attempt_at,created_at);
CREATE INDEX idx_campaign_email_delivery_campaign_status ON campaign_email_deliveries(campaign_id,status);

CREATE TABLE member_marketing_unsubscribe_tokens (
    token_hash CHAR(64) PRIMARY KEY,
    member_id UUID NOT NULL REFERENCES members(id),
    created_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ
);
CREATE INDEX idx_marketing_unsubscribe_member ON member_marketing_unsubscribe_tokens(member_id);

CREATE TABLE campaign_email_admin_actions (
    id UUID PRIMARY KEY,
    campaign_id UUID NOT NULL REFERENCES campaigns(id),
    actor_user_id UUID NOT NULL REFERENCES users(id),
    action VARCHAR(40) NOT NULL CHECK (action IN ('RETRY_KNOWN_FAILURES','MARK_UNKNOWN_ACCEPTED','AUTHORIZE_UNKNOWN_RESEND')),
    details VARCHAR(500) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_campaign_email_admin_actions_campaign ON campaign_email_admin_actions(campaign_id,created_at DESC);
