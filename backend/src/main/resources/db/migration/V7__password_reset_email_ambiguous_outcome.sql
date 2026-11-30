-- A password-reset SMTP submission may have succeeded even when the client did not receive
-- an acknowledgement. Such jobs must never be retried automatically after an ambiguous result
-- or a process restart while PROCESSING.
ALTER TABLE password_reset_email_jobs
    DROP CONSTRAINT IF EXISTS password_reset_email_jobs_status_check;

ALTER TABLE password_reset_email_jobs
    ADD CONSTRAINT password_reset_email_jobs_status_check
    CHECK (status IN ('PENDING', 'PROCESSING', 'SENT', 'FAILED', 'UNKNOWN'));
