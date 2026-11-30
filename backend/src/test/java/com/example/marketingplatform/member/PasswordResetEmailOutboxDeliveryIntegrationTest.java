package com.example.marketingplatform.member;

import com.example.marketingplatform.AbstractPostgresIntegrationTest;
import com.example.marketingplatform.member.application.PasswordResetEmailOutboxService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.http.MediaType;
import jakarta.servlet.http.Cookie;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.mockito.ArgumentCaptor;

import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
@SpringBootTest(properties = {
        "MAIL_FROM=no-reply@example.test",
        "APP_PUBLIC_BASE_URL=https://marketing.example.test",
        "app.password-reset-email.poll-delay-ms=3600000"
})
class PasswordResetEmailOutboxDeliveryIntegrationTest extends AbstractPostgresIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    @Autowired PasswordResetEmailOutboxService outbox;
    @MockitoBean JavaMailSender mail;

    @BeforeEach
    void cleanJobsAndResetMailMock() {
        jdbc.update("DELETE FROM password_reset_email_jobs");
        reset(mail);
    }


    @Test
    void resetRequestPersistsJobAndReturnsWithoutCallingSmtp() throws Exception {
        UUID userId = UUID.randomUUID();
        String email = "reset-request-" + userId + "@example.test";
        jdbc.update("INSERT INTO users(id,email,password_hash,role,status,created_at,updated_at) VALUES(?,?,?,'MEMBER','ACTIVE',now(),now())",
                userId, email, "test-password-hash");
        var csrfResponse = mvc.perform(get("/api/v1/auth/csrf")).andExpect(status().isOk()).andReturn();
        java.util.regex.Matcher matcher = java.util.regex.Pattern.compile("\\\"csrfToken\\\"\\s*:\\s*\\\"([^\\\"]+)\\\"")
                .matcher(csrfResponse.getResponse().getContentAsString());
        org.junit.jupiter.api.Assertions.assertTrue(matcher.find(), "CSRF token should be returned");
        Cookie csrfCookie = csrfResponse.getResponse().getCookie("XSRF-TOKEN");

        mvc.perform(post("/api/v1/auth/password-reset/request")
                        .cookie(csrfCookie).header("X-CSRF-TOKEN", matcher.group(1))
                        .with(request -> { request.setRemoteAddr("198.51.100." + (10 + Math.abs(userId.hashCode() % 200))); return request; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\"}"))
                .andExpect(status().isAccepted());

        assertThat(jdbc.queryForObject("SELECT count(*) FROM password_reset_email_jobs WHERE user_id=?", Integer.class, userId)).isEqualTo(1);
        verifyNoInteractions(mail);
    }


    @Test
    void newerResetRequestRevokesThePreviousTokenAndQueuesANewJob() throws Exception {
        UUID userId = UUID.randomUUID();
        String email = "reset-reissue-" + userId + "@example.test";
        jdbc.update("INSERT INTO users(id,email,password_hash,role,status,created_at,updated_at) VALUES(?,?,?,'MEMBER','ACTIVE',now(),now())",
                userId, email, "test-password-hash");
        var csrfResponse = mvc.perform(get("/api/v1/auth/csrf")).andExpect(status().isOk()).andReturn();
        java.util.regex.Matcher matcher = java.util.regex.Pattern.compile("\\\"csrfToken\\\"\\s*:\\s*\\\"([^\\\"]+)\\\"")
                .matcher(csrfResponse.getResponse().getContentAsString());
        org.junit.jupiter.api.Assertions.assertTrue(matcher.find(), "CSRF token should be returned");
        Cookie csrfCookie = csrfResponse.getResponse().getCookie("XSRF-TOKEN");

        for (int attempt = 0; attempt < 2; attempt++) {
            final int ipSuffix = 70 + attempt;
            mvc.perform(post("/api/v1/auth/password-reset/request")
                            .cookie(csrfCookie).header("X-CSRF-TOKEN", matcher.group(1))
                            .with(request -> { request.setRemoteAddr("198.51.100." + ipSuffix); return request; })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"" + email + "\"}"))
                    .andExpect(status().isAccepted());
            if (attempt == 0) Thread.sleep(10);
        }

        assertThat(jdbc.queryForObject("SELECT count(*) FROM password_reset_tokens WHERE user_id=? AND revoked_at IS NOT NULL", Integer.class, userId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM password_reset_tokens WHERE user_id=? AND revoked_at IS NULL AND consumed_at IS NULL", Integer.class, userId)).isEqualTo(1);
        List<UUID> jobIds = jdbc.queryForList("SELECT id FROM password_reset_email_jobs WHERE user_id=? ORDER BY created_at", UUID.class, userId);
        assertThat(jobIds).hasSize(2);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM password_reset_email_jobs WHERE user_id=? AND status='PENDING'", Integer.class, userId)).isEqualTo(2);

        outbox.tick();
        assertThat(jdbc.queryForObject("SELECT status FROM password_reset_email_jobs WHERE id=?", String.class, jobIds.get(0))).isEqualTo("FAILED");
        verifyNoInteractions(mail);
        outbox.tick();
        assertThat(jdbc.queryForObject("SELECT status FROM password_reset_email_jobs WHERE id=?", String.class, jobIds.get(1))).isEqualTo("SENT");
        verify(mail, times(1)).send(any(SimpleMailMessage.class));
    }

    @Test
    void successfulFakeSmtpDeliveryMarksSentAndClearsEncryptedPayload() throws Exception {
        String token = "reset-token-success-" + UUID.randomUUID();
        UUID jobId = enqueueEligibleJob(token, false);

        outbox.tick();

        var row = jdbc.queryForMap("SELECT status,token_ciphertext,completed_at,next_attempt_at FROM password_reset_email_jobs WHERE id=?", jobId);
        assertThat(row.get("status")).isEqualTo("SENT");
        assertThat(row.get("token_ciphertext")).isEqualTo("");
        assertThat(row.get("completed_at")).isInstanceOf(Timestamp.class);
        assertThat(row.get("next_attempt_at")).isNull();
        ArgumentCaptor<SimpleMailMessage> message = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail).send(message.capture());
        assertThat(message.getValue().getText()).contains("token=" + token);
        assertThat(message.getValue().getTo()[0]).contains("reset-outbox-");
        assertThat(jdbc.queryForObject("SELECT token_ciphertext FROM password_reset_email_jobs WHERE id=?", String.class, jobId))
                .doesNotContain(token);
    }

    @Test
    void knownConnectionFailureIsRetriedWithBoundedFutureSchedule() throws Exception {
        String token = "reset-token-transient-" + UUID.randomUUID();
        UUID jobId = enqueueEligibleJob(token, false);
        doThrow(new MailSendException("connection refused", new ConnectException("connection refused")))
                .when(mail).send(any(SimpleMailMessage.class));
        Instant before = Instant.now();

        outbox.tick();

        var row = jdbc.queryForMap("SELECT status,attempt_count,next_attempt_at,token_ciphertext,last_error_type FROM password_reset_email_jobs WHERE id=?", jobId);
        assertThat(row.get("status")).isEqualTo("PENDING");
        assertThat(row.get("attempt_count")).isEqualTo(1);
        assertThat(((Timestamp) row.get("next_attempt_at")).toInstant()).isAfter(before.plusSeconds(58));
        assertThat(((Timestamp) row.get("next_attempt_at")).toInstant()).isBefore(before.plusSeconds(62));
        assertThat((String) row.get("token_ciphertext")).isNotEqualTo("").doesNotContain(token);
        assertThat(row.get("last_error_type")).isEqualTo("MailSendException");
    }

    @Test
    void permanentAuthenticationFailureIsTerminalAndClearsPayload() throws Exception {
        String token = "reset-token-permanent-" + UUID.randomUUID();
        UUID jobId = enqueueEligibleJob(token, false);
        doThrow(new MailAuthenticationException("SMTP credentials rejected"))
                .when(mail).send(any(SimpleMailMessage.class));

        outbox.tick();

        assertTerminal(jobId, "FAILED");
        verify(mail, times(1)).send(any(SimpleMailMessage.class));
    }


    @Test
    void explicitSmtpFourHundredSeriesResponseIsRetried() throws Exception {
        String token = "reset-token-smtp-451-" + UUID.randomUUID();
        UUID jobId = enqueueEligibleJob(token, false);
        doThrow(new MailSendException("SMTP temporarily rejected message", new FakeSmtpResponseException(451)))
                .when(mail).send(any(SimpleMailMessage.class));

        outbox.tick();

        assertThat(jdbc.queryForObject("SELECT status FROM password_reset_email_jobs WHERE id=?", String.class, jobId)).isEqualTo("PENDING");
    }

    @Test
    void explicitSmtpFiveHundredSeriesResponseIsPermanent() throws Exception {
        String token = "reset-token-smtp-550-" + UUID.randomUUID();
        UUID jobId = enqueueEligibleJob(token, false);
        doThrow(new MailSendException("SMTP permanently rejected message", new FakeSmtpResponseException(550)))
                .when(mail).send(any(SimpleMailMessage.class));

        outbox.tick();

        assertTerminal(jobId, "FAILED");
    }

    @Test
    void ambiguousProviderTimeoutIsUnknownAndNeverAutomaticallyRetried() throws Exception {
        String token = "reset-token-ambiguous-" + UUID.randomUUID();
        UUID jobId = enqueueEligibleJob(token, false);
        doThrow(new MailSendException("SMTP response timed out", new SocketTimeoutException("read timed out")))
                .when(mail).send(any(SimpleMailMessage.class));

        outbox.tick();
        outbox.tick();

        assertTerminal(jobId, "UNKNOWN");
        verify(mail, times(1)).send(any(SimpleMailMessage.class));
    }

    @Test
    void fifthKnownTransientFailureBecomesTerminal() throws Exception {
        String token = "reset-token-exhausted-" + UUID.randomUUID();
        UUID jobId = enqueueEligibleJob(token, false);
        doThrow(new MailSendException("connection refused", new ConnectException("connection refused")))
                .when(mail).send(any(SimpleMailMessage.class));

        for (int attempt = 1; attempt <= 5; attempt++) {
            jdbc.update("UPDATE password_reset_email_jobs SET next_attempt_at=NULL WHERE id=?", jobId);
            outbox.tick();
        }

        var row = jdbc.queryForMap("SELECT status,attempt_count,token_ciphertext,completed_at FROM password_reset_email_jobs WHERE id=?", jobId);
        assertThat(row.get("status")).isEqualTo("FAILED");
        assertThat(row.get("attempt_count")).isEqualTo(5);
        assertThat(row.get("token_ciphertext")).isEqualTo("");
        assertThat(row.get("completed_at")).isInstanceOf(Timestamp.class);
        verify(mail, times(5)).send(any(SimpleMailMessage.class));
    }

    @Test
    void interruptedProcessingJobBecomesUnknownOnRecoveryAndIsNotRequeued() throws Exception {
        String token = "reset-token-recovery-" + UUID.randomUUID();
        UUID jobId = enqueueEligibleJob(token, false);
        jdbc.update("UPDATE password_reset_email_jobs SET status='PROCESSING',attempt_count=1 WHERE id=?", jobId);

        outbox.recover();
        outbox.tick();

        assertTerminal(jobId, "UNKNOWN");
        verifyNoInteractions(mail);
    }

    @Test
    void passwordResetTransactionalEmailIsNotBlockedByMarketingOptOut() throws Exception {
        String token = "reset-token-transactional-" + UUID.randomUUID();
        UUID jobId = enqueueEligibleJob(token, true);

        outbox.tick();

        assertThat(jdbc.queryForObject("SELECT status FROM password_reset_email_jobs WHERE id=?", String.class, jobId)).isEqualTo("SENT");
        verify(mail).send(any(SimpleMailMessage.class));
    }

    private UUID enqueueEligibleJob(String token, boolean optOut) {
        UUID userId = UUID.randomUUID();
        UUID memberId = UUID.randomUUID();
        String email = "reset-outbox-" + userId + "@example.test";
        jdbc.update("INSERT INTO users(id,email,password_hash,role,status,created_at,updated_at) VALUES(?,?,?,'MEMBER','ACTIVE',now(),now())",
                userId, email, "test-password-hash");
        jdbc.update("INSERT INTO members(id,user_id,display_name,registered_at,membership_tier,created_at,updated_at) VALUES(?,?,?,now(),'STANDARD',now(),now())",
                memberId, userId, "Reset Outbox Test");
        if (optOut) {
            jdbc.update("INSERT INTO member_marketing_email_preferences(member_id,subscribed,created_at,updated_at) VALUES(?,false,now(),now())", memberId);
        }
        jdbc.update("INSERT INTO password_reset_tokens(id,user_id,token_hash,created_at,expires_at) VALUES(?,?,?,?,now()+interval '10 minutes')",
                UUID.randomUUID(), userId, sha256(token), Timestamp.from(Instant.now()));
        outbox.enqueue(userId, token);
        return jdbc.queryForObject("SELECT id FROM password_reset_email_jobs WHERE user_id=?", UUID.class, userId);
    }

    private void assertTerminal(UUID jobId, String expectedStatus) {
        var row = jdbc.queryForMap("SELECT status,token_ciphertext,completed_at,next_attempt_at FROM password_reset_email_jobs WHERE id=?", jobId);
        assertThat(row.get("status")).isEqualTo(expectedStatus);
        assertThat(row.get("token_ciphertext")).isEqualTo("");
        assertThat(row.get("completed_at")).isInstanceOf(Timestamp.class);
        assertThat(row.get("next_attempt_at")).isNull();
    }

    private static String sha256(String value) {
        try {
            return java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }
}
