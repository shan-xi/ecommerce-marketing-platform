package com.example.marketingplatform.member;

import com.example.marketingplatform.AbstractPostgresIntegrationTest;
import com.example.marketingplatform.member.application.PasswordResetEmailOutboxService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Transactional
class PasswordResetEmailOutboxIntegrationTest extends AbstractPostgresIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordResetEmailOutboxService outbox;

    private UUID insertJob(String status) {
        UUID userId = jdbc.queryForObject("SELECT id FROM users WHERE role='MEMBER' ORDER BY created_at LIMIT 1", UUID.class);
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO password_reset_email_jobs(id,user_id,token_ciphertext,status,attempt_count,created_at,updated_at) VALUES(?,?,? ,?,1,now(),now())",
                id, userId, "encrypted-test-token", status);
        return id;
    }

    @Test
    void terminalSentStatusSetsCompletionTimestampAndClearsPayload() {
        UUID id = insertJob("PROCESSING");
        outbox.finish(id, "SENT", 0, null);

        var row = jdbc.queryForMap("SELECT status,completed_at,next_attempt_at,token_ciphertext,last_error_type FROM password_reset_email_jobs WHERE id=?", id);
        assertThat(row.get("status")).isEqualTo("SENT");
        assertThat(row.get("completed_at")).isInstanceOf(Timestamp.class);
        assertThat(((Timestamp) row.get("completed_at")).toInstant()).isBefore(Instant.now());
        assertThat(row.get("next_attempt_at")).isNull();
        assertThat(row.get("token_ciphertext")).isEqualTo("");
        assertThat(row.get("last_error_type")).isEqualTo("");
    }

    @Test
    void retryStatusKeepsCompletionNullAndSetsRetryTimestamp() {
        UUID id = insertJob("PROCESSING");
        Instant finishStartedAt = Instant.now();
        outbox.finish(id, "PENDING", 60, "MailException");

        var row = jdbc.queryForMap("SELECT status,completed_at,next_attempt_at,token_ciphertext,last_error_type FROM password_reset_email_jobs WHERE id=?", id);
        assertThat(row.get("status")).isEqualTo("PENDING");
        assertThat(row.get("completed_at")).isNull();
        assertThat(row.get("next_attempt_at")).isInstanceOf(Timestamp.class);
        Instant scheduledRetryAt = ((Timestamp) row.get("next_attempt_at")).toInstant();
        // Retry is scheduled 60 seconds in the future, not immediately before the assertion time.
        assertThat(scheduledRetryAt)
                .isAfter(finishStartedAt.plusSeconds(58))
                .isBefore(finishStartedAt.plusSeconds(62));
        assertThat(row.get("token_ciphertext")).isEqualTo("encrypted-test-token");
        assertThat(row.get("last_error_type")).isEqualTo("MailException");
    }

    @Test
    void terminalFailedStatusSetsCompletionTimestampAndClearsPayload() {
        UUID id = insertJob("PROCESSING");
        outbox.finish(id, "FAILED", 0, "MailException");

        var row = jdbc.queryForMap("SELECT status,completed_at,next_attempt_at,token_ciphertext,last_error_type FROM password_reset_email_jobs WHERE id=?", id);
        assertThat(row.get("status")).isEqualTo("FAILED");
        assertThat(row.get("completed_at")).isInstanceOf(Timestamp.class);
        assertThat(((Timestamp) row.get("completed_at")).toInstant()).isBefore(Instant.now());
        assertThat(row.get("next_attempt_at")).isNull();
        assertThat(row.get("token_ciphertext")).isEqualTo("");
        assertThat(row.get("last_error_type")).isEqualTo("MailException");
    }
}
